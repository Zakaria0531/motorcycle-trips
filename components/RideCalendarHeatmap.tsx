"use client";

import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import type { CalendarDay } from "@/lib/insights";

// Cells grow with the page; below this size the grid scrolls sideways.
const MIN_CELL_SIZE = 13;
const MONTH_KEYS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

// Quiet days are dark; the further you rode, the brighter the lamp.
const LEVELS = ["bg-surface", "bg-headlight/25", "bg-headlight/45", "bg-headlight/70", "bg-headlight"];

function levelFor(distanceKm: number, maxDistanceKm: number): string {
  if (distanceKm <= 0) return LEVELS[0];
  return LEVELS[Math.min(4, Math.floor((distanceKm / maxDistanceKm) * 4) + 1)];
}

interface RideCalendarHeatmapProps {
  days: CalendarDay[];
}

export default function RideCalendarHeatmap({ days }: RideCalendarHeatmapProps) {
  const t = useTranslations("calendarHeatmap");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);

  function formatDayTitle(day: CalendarDay): string {
    const date = new Date(`${day.date}T00:00:00`);
    const label = date.toLocaleDateString(intlLocale, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    if (day.rideCount === 0) return t("dayTitleNoRides", { date: label });
    return t("dayTitleWithRides", {
      date: label,
      count: day.rideCount,
      distance: day.distanceKm.toFixed(1),
    });
  }

  const weekCount = Math.ceil(days.length / 7);
  const maxDistanceKm = days.reduce((max, d) => Math.max(max, d.distanceKm), 0);
  const columnsStyle = {
    gridTemplateColumns: `repeat(${weekCount}, minmax(${MIN_CELL_SIZE}px, 1fr))`,
    gap: 4,
  };

  // A label needs ~2 columns of room to avoid overlapping the previous
  // one — normally guaranteed by real months being ~4 weeks apart, except
  // right at the start of the range, where the first column can happen to
  // land on the last day or two of a month, immediately followed by a
  // second column whose month has also "changed" one week later.
  const MIN_COLUMNS_BETWEEN_LABELS = 2;
  const weekLabels: string[] = [];
  let lastLabeledWeek: number | null = null;
  for (let w = 0; w < weekCount; w++) {
    const firstDay = days[w * 7];
    if (!firstDay) {
      weekLabels.push("");
      continue;
    }
    const month = new Date(`${firstDay.date}T00:00:00`).getMonth();
    const prevFirstDay = w > 0 ? days[(w - 1) * 7] : null;
    const prevMonth = prevFirstDay
      ? new Date(`${prevFirstDay.date}T00:00:00`).getMonth()
      : null;
    const monthChanged = month !== prevMonth;
    const hasRoom = lastLabeledWeek === null || w - lastLabeledWeek >= MIN_COLUMNS_BETWEEN_LABELS;
    if (monthChanged && hasRoom) {
      weekLabels.push(t(`months.${MONTH_KEYS[month]}`));
      lastLabeledWeek = w;
    } else {
      weekLabels.push("");
    }
  }

  // On a phone, start at the recent end instead of a year ago.
  const scrollToEnd = (el: HTMLDivElement | null) => {
    if (el) el.scrollLeft = el.scrollWidth;
  };

  return (
    <div>
      <div ref={scrollToEnd} className="overflow-x-auto pb-2">
        <div className="min-w-max">
          <div className="grid" style={columnsStyle}>
            {weekLabels.map((label, i) => (
              <div key={i} className="w-0 whitespace-nowrap pb-1 text-sm text-neutral-400">
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-flow-col grid-rows-7" style={columnsStyle}>
            {days.map((day) => (
              <div
                key={day.date}
                title={formatDayTitle(day)}
                className={`aspect-square rounded-[3px] transition-transform duration-300 hover:scale-125 ${levelFor(day.distanceKm, maxDistanceKm)}`}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-sm text-neutral-400">
        <span className="mr-1">{t("less")}</span>
        {LEVELS.map((level) => (
          <span key={level} className={`h-3.5 w-3.5 rounded-[3px] ${level}`} />
        ))}
        <span className="ml-1">{t("more")}</span>
      </div>
    </div>
  );
}
