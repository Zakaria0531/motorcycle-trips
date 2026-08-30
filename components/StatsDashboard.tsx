import StatTile from "./StatTile";
import { formatDuration } from "@/lib/stats";
import type { RideStats } from "@/lib/types";

interface StatsDashboardProps {
  stats: RideStats;
  sourceLabel: string;
  deviceName: string | null;
}

const LEAN_CAVEAT =
  "Approximate — assumes phone mounted rigidly and level. Left/right isn't verified against a real known-direction corner.";

export default function StatsDashboard({ stats, sourceLabel, deviceName }: StatsDashboardProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="shrink-0 font-display text-lg font-semibold tracking-wide text-neutral-200">
          {stats.rideDate ?? "Ride"}
        </h2>
        {/* min-w-0 lets this shrink below its content width inside the flex
            row (flex items default to a content-based min-width, which
            silently defeats truncate); text-right keeps the truncated tail
            anchored where the untruncated label used to sit via justify-between. */}
        <span
          className="min-w-0 flex-1 truncate text-right font-mono text-xs text-neutral-500"
          title={deviceName ? `Recorded on ${deviceName}` : undefined}
        >
          {sourceLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatTile label="Duration" value={formatDuration(stats.durationSec)} />
        <StatTile label="Distance" value={stats.distanceKm.toFixed(2)} unit="km" />
        <StatTile label="Max speed" value={stats.maxSpeedKmh.toFixed(0)} unit="km/h" />
        <StatTile
          label="Avg moving speed"
          value={stats.avgMovingSpeedKmh.toFixed(0)}
          unit="km/h"
        />
        <StatTile label="Time stopped" value={stats.pctTimeStopped.toFixed(0)} unit="%" />
        <StatTile
          label="Max lean left"
          value={stats.maxLeanLeftDeg.toFixed(0)}
          unit="deg"
          note={LEAN_CAVEAT}
        />
        <StatTile
          label="Max lean right"
          value={stats.maxLeanRightDeg.toFixed(0)}
          unit="deg"
          note={LEAN_CAVEAT}
        />
        <StatTile
          label="Max peak accel"
          value={stats.maxPeakAccel.toFixed(1)}
          unit="m/s²"
          note="Brief spikes may be road bumps, not sustained g-force"
        />
      </div>
    </div>
  );
}
