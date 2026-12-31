"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AppLocale } from "@/i18n/request";
import {
  CHART_ACCENT,
  CHART_AXIS_COLOR,
  CHART_CURSOR,
  CHART_GRID_COLOR,
  CHART_TOOLTIP_BG,
} from "@/lib/chartTheme";
import type { RideOverTimePoint } from "@/lib/insights";
import { intlLocaleFor } from "@/lib/locale-format";

interface RidesOverTimeChartProps {
  points: RideOverTimePoint[];
}

function formatShortDate(epochMs: number, locale: string): string {
  return new Date(epochMs).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

export default function RidesOverTimeChart({ points }: RidesOverTimeChartProps) {
  const router = useRouter();
  const t = useTranslations("insights");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const data = points.map((p) => ({ ...p, dateLabel: formatShortDate(p.epochMs, intlLocale) }));

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="dateLabel"
            tick={{ fill: CHART_AXIS_COLOR, fontSize: 13 }}
            axisLine={false}
            tickLine={false}
            minTickGap={30}
          />
          <YAxis
            tick={{ fill: CHART_AXIS_COLOR, fontSize: 13 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: CHART_GRID_COLOR, opacity: 0.3 }}
            contentStyle={{
              background: CHART_TOOLTIP_BG,
              border: "none",
              borderRadius: 10,
              fontSize: 14,
            }}
            labelStyle={{ color: "#c6d5db" }}
            itemStyle={{ color: CHART_ACCENT }}
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.label ?? _label}
            formatter={(value) => [`${Number(value).toFixed(1)} km`, t("distance")]}
          />
          <Bar
            dataKey="distanceKm"
            fill={CHART_ACCENT}
            activeBar={{ fill: CHART_CURSOR }}
            radius={[5, 5, 0, 0]}
            maxBarSize={44}
            className="cursor-pointer"
            onClick={(bar) => router.push(`/ride/${(bar.payload as RideOverTimePoint).slug}`)}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
