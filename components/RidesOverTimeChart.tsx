"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CHART_ACCENT,
  CHART_AXIS_COLOR,
  CHART_GRID_COLOR,
  CHART_TOOLTIP_BG,
} from "@/lib/chartTheme";
import type { RideOverTimePoint } from "@/lib/insights";

interface RidesOverTimeChartProps {
  points: RideOverTimePoint[];
}

function formatShortDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function RidesOverTimeChart({ points }: RidesOverTimeChartProps) {
  const data = points.map((p) => ({ ...p, dateLabel: formatShortDate(p.epochMs) }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 12, left: 16, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID_COLOR} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="dateLabel"
            tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
            axisLine={{ stroke: CHART_GRID_COLOR }}
            tickLine={false}
            minTickGap={30}
          />
          <YAxis
            tick={{ fill: CHART_AXIS_COLOR, fontSize: 11 }}
            axisLine={{ stroke: CHART_GRID_COLOR }}
            tickLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: CHART_GRID_COLOR, opacity: 0.3 }}
            contentStyle={{
              background: CHART_TOOLTIP_BG,
              border: `1px solid ${CHART_GRID_COLOR}`,
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: "#dfe1e6" }}
            itemStyle={{ color: CHART_ACCENT }}
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.label ?? _label}
            formatter={(value) => [`${Number(value).toFixed(1)} km`, "Distance"]}
          />
          <Bar dataKey="distanceKm" fill={CHART_ACCENT} radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
