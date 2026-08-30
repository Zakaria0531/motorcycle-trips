import type { RideStats } from "@/lib/types";

interface StatsDashboardProps {
  stats: RideStats;
  sourceLabel: string;
  deviceName: string | null;
}

const LEAN_CAVEAT =
  "Approximate — assumes phone mounted rigidly and level. Left/right isn't verified against a real known-direction corner.";

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function StatTile({
  label,
  value,
  unit,
  note,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-border-subtle bg-surface p-4">
      <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-semibold text-neutral-100">{value}</span>
        {unit && <span className="text-sm text-neutral-500">{unit}</span>}
      </div>
      {note && <div className="mt-1 text-[11px] text-neutral-500">{note}</div>}
    </div>
  );
}

export default function StatsDashboard({ stats, sourceLabel, deviceName }: StatsDashboardProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 className="text-sm font-medium text-neutral-300">
          {stats.rideDate ?? "Ride"}
        </h2>
        <span
          className="text-xs text-neutral-500"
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
