"use client";

import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import type { CalendarDay } from "@/lib/insights";

const CELL_SIZE = 11;
const CELL_GAP = 3;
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

function intensityClass(distanceKm: number, maxDistanceKm: number): string {
  if (distanceKm <= 0) return "bg-surface";
  if (maxDistanceKm <= 0) return "bg-accent";
  const ratio = distanceKm / maxDistanceKm;
  if (ratio > 0.75) return "bg-accent";
  if (ratio > 0.5) return "bg-accent/70";
  if (ratio > 0.25) return "bg-accent/45";
  return "bg-accent/25";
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
    gridTemplateColumns: `repeat(${weekCount}, ${CELL_SIZE}px)`,
    gap: CELL_GAP,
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

  return (
    <div className="overflow-x-auto pb-1">
      <div className="inline-flex flex-col gap-1">
        <div className="grid" style={columnsStyle}>
          {weekLabels.map((label, i) => (
            <div key={i} className="font-mono text-[10px] text-neutral-500">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-flow-col" style={{ ...columnsStyle, gridTemplateRows: `repeat(7, ${CELL_SIZE}px)` }}>
          {days.map((day) => (
            <div
              key={day.date}
              title={formatDayTitle(day)}
              className={`rounded-[2px] ${intensityClass(day.distanceKm, maxDistanceKm)}`}
              style={{ width: CELL_SIZE, height: CELL_SIZE }}
            />
          ))}
        </div>
        <div className="mt-1 flex items-center justify-end gap-1.5 font-mono text-[10px] text-neutral-500">
          <span>{t("less")}</span>
          <div className="h-[11px] w-[11px] rounded-[2px] bg-surface" />
          <div className="h-[11px] w-[11px] rounded-[2px] bg-accent/25" />
          <div className="h-[11px] w-[11px] rounded-[2px] bg-accent/45" />
          <div className="h-[11px] w-[11px] rounded-[2px] bg-accent/70" />
          <div className="h-[11px] w-[11px] rounded-[2px] bg-accent" />
          <span>{t("more")}</span>
        </div>
      </div>
    </div>
  );
}
