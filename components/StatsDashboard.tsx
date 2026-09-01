import { useTranslations } from "next-intl";
import StatTile from "./StatTile";
import { formatDuration } from "@/lib/stats";
import type { RideStats } from "@/lib/types";

interface StatsDashboardProps {
  stats: RideStats;
  sourceLabel: string;
  deviceName: string | null;
}

export default function StatsDashboard({ stats, sourceLabel, deviceName }: StatsDashboardProps) {
  const t = useTranslations("statsDashboard");
  const tUnits = useTranslations("units");
  const leanCaveat = t("leanCaveat");

  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="shrink-0 font-display text-lg font-semibold tracking-wide text-neutral-200">
          {stats.rideDate ?? t("rideFallback")}
        </h2>
        {/* min-w-0 lets this shrink below its content width inside the flex
            row (flex items default to a content-based min-width, which
            silently defeats truncate); text-right keeps the truncated tail
            anchored where the untruncated label used to sit via justify-between. */}
        <span
          className="min-w-0 flex-1 truncate text-right font-mono text-xs text-neutral-500"
          title={deviceName ? t("recordedOn", { deviceName }) : undefined}
        >
          {sourceLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatTile label={t("duration")} value={formatDuration(stats.durationSec)} />
        <StatTile label={t("distance")} value={stats.distanceKm.toFixed(2)} unit="km" />
        <StatTile label={t("maxSpeed")} value={stats.maxSpeedKmh.toFixed(0)} unit={tUnits("kmh")} />
        <StatTile
          label={t("avgMovingSpeed")}
          value={stats.avgMovingSpeedKmh.toFixed(0)}
          unit={tUnits("kmh")}
        />
        <StatTile label={t("timeStopped")} value={stats.pctTimeStopped.toFixed(0)} unit="%" />
        <StatTile
          label={t("maxLeanLeft")}
          value={stats.maxLeanLeftDeg.toFixed(0)}
          unit="deg"
          note={leanCaveat}
        />
        <StatTile
          label={t("maxLeanRight")}
          value={stats.maxLeanRightDeg.toFixed(0)}
          unit="deg"
          note={leanCaveat}
        />
        <StatTile
          label={t("maxPeakAccel")}
          value={stats.maxPeakAccel.toFixed(1)}
          unit="m/s²"
          note={t("peakAccelNote")}
        />
      </div>
    </div>
  );
}
