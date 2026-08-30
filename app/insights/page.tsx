"use client";

import Link from "next/link";
import { useMemo } from "react";
import RideCalendarHeatmap from "@/components/RideCalendarHeatmap";
import RidesOverTimeChart from "@/components/RidesOverTimeChart";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import { buildRideCalendar, computeInsights, type RideRecord } from "@/lib/insights";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { formatDuration } from "@/lib/stats";

function RecordTile({
  label,
  record,
  format,
  unit,
}: {
  label: string;
  record: RideRecord | null;
  format: (value: number) => string;
  unit?: string;
}) {
  if (!record) return <StatTile label={label} value="—" />;

  return (
    <Link
      href={`/ride/${record.entry.slug}`}
      className="group block min-w-0 rounded-lg border border-border-subtle bg-surface p-4 transition hover:border-accent/40"
    >
      <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="font-mono text-2xl font-medium tabular-nums text-neutral-100 transition group-hover:text-accent">
          {format(record.value)}
        </span>
        {unit && <span className="font-mono text-sm text-neutral-500">{unit}</span>}
      </div>
      <div className="mt-1 truncate text-[11px] text-neutral-500 transition group-hover:text-neutral-400">
        {getRideEntryLabel(record.entry)}
      </div>
    </Link>
  );
}

export default function InsightsPage() {
  const { rides, ridesLoading } = useRides();

  const { totals, records, overTime } = useMemo(() => computeInsights(rides), [rides]);
  const calendarDays = useMemo(() => buildRideCalendar(rides, 12), [rides]);

  if (ridesLoading) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-5xl py-24 text-center font-mono text-sm text-neutral-500">
          Loading insights…
        </div>
      </main>
    );
  }

  if (rides.length === 0) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-100">
            No rides yet
          </h1>
          <p className="mt-2 text-sm text-neutral-500">
            Upload a ride to start building your lifetime totals, records, and history.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white"
          >
            &larr; Upload a ride
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
          Insights
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-400">
          Lifetime totals, personal records, and ride history across every saved ride.
        </p>

        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            Lifetime totals
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label="Rides logged" value={String(totals.rideCount)} />
            <StatTile label="Distance" value={totals.totalDistanceKm.toFixed(1)} unit="km" />
            <StatTile label="Time ridden" value={formatDuration(totals.totalDurationSec)} />
          </div>
        </section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            Personal records
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RecordTile
              label="Fastest speed"
              record={records.fastestSpeed}
              format={(v) => v.toFixed(0)}
              unit="km/h"
            />
            <RecordTile
              label="Deepest lean left"
              record={records.deepestLeanLeft}
              format={(v) => v.toFixed(0)}
              unit="deg"
            />
            <RecordTile
              label="Deepest lean right"
              record={records.deepestLeanRight}
              format={(v) => v.toFixed(0)}
              unit="deg"
            />
            <RecordTile
              label="Longest ride (distance)"
              record={records.longestByDistance}
              format={(v) => v.toFixed(1)}
              unit="km"
            />
            <RecordTile
              label="Longest ride (duration)"
              record={records.longestByDuration}
              format={(v) => formatDuration(v)}
            />
          </div>
        </section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            Ride frequency
          </h2>
          <p className="mt-1 text-xs text-neutral-500">Last 12 months, shaded by distance ridden that day.</p>
          <div className="mt-4 rounded-lg border border-border-subtle bg-surface p-4">
            <RideCalendarHeatmap days={calendarDays} />
          </div>
        </section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            Rides over time
          </h2>
          <div className="mt-4 rounded-lg border border-border-subtle bg-surface p-4">
            {overTime.length > 0 ? (
              <RidesOverTimeChart points={overTime} />
            ) : (
              <p className="py-12 text-center text-sm text-neutral-500">
                No dated rides to chart yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
