"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRides } from "@/hooks/useRides";
import { useRideWeather } from "@/hooks/useRideWeather";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { computeRideStats } from "@/lib/stats";
import type { RideEntry } from "@/lib/types";
import { DEFAULT_WEATHER_ICON, WEATHER_ICONS } from "@/lib/weatherIcons";
import RouteThumbnail from "./RouteThumbnail";

// Staggers each row's *first* weather request by this many ms so a list
// full of rides with no cached weather yet (e.g. right after upgrading
// to a version that caches weather at all) doesn't fire a burst of
// simultaneous requests — one more request joins roughly every 200ms
// instead. Rides that already have cached weather skip the request
// entirely regardless of this delay.
const WEATHER_FETCH_STAGGER_MS = 200;

interface RideRowProps {
  entry: RideEntry;
  index: number;
  isEditing: boolean;
  draftName: string;
  onStartEditing: (entry: RideEntry) => void;
  onDraftNameChange: (value: string) => void;
  onCommitRename: () => void;
  onCancelEditing: () => void;
  onDelete: (id: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function RideRow({
  entry,
  index,
  isEditing,
  draftName,
  onStartEditing,
  onDraftNameChange,
  onCommitRename,
  onCancelEditing,
  onDelete,
  inputRef,
}: RideRowProps) {
  const label = getRideEntryLabel(entry);
  const stats = useMemo(() => computeRideStats(entry.ride), [entry.ride]);
  const weatherState = useRideWeather(
    entry.id,
    entry.ride,
    entry.weather,
    index * WEATHER_FETCH_STAGGER_MS
  );
  const weather = weatherState.status === "ready" ? weatherState.weather : null;
  const WeatherIcon =
    (weather?.weatherCode != null && WEATHER_ICONS[weather.weatherCode]) || DEFAULT_WEATHER_ICON;

  const statsLine = (
    <span className="mt-0.5 flex w-full items-center gap-1.5">
      <span className="min-w-0 truncate font-mono text-xs text-neutral-500">
        {stats.distanceKm.toFixed(1)} km · {stats.maxSpeedKmh.toFixed(0)} km/h max
      </span>
      {/* Only shown once fetched — omitted (not a placeholder or error
          note) while loading, errored, or unavailable, so a dense list
          row never shows a broken/empty weather state. */}
      {weather && (
        <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-neutral-500">
          <span>·</span>
          <WeatherIcon size={12} strokeWidth={2} />
          <span>{weather.temperature != null ? Math.round(weather.temperature) : "—"}°C</span>
        </span>
      )}
    </span>
  );

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-2.5 transition hover:border-accent/40 sm:flex-row sm:items-center sm:gap-3">
      {isEditing ? (
        // A plain (non-link) container while editing — an <input> is
        // interactive content and isn't valid nested inside an <a>, and
        // clicking to edit a name shouldn't also trigger navigation.
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <RouteThumbnail points={entry.ride.points} size={48} />
          <input
            ref={inputRef}
            type="text"
            value={draftName}
            onChange={(e) => onDraftNameChange(e.target.value)}
            onBlur={onCommitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRename();
              else if (e.key === "Escape") onCancelEditing();
            }}
            className="min-w-0 flex-1 truncate rounded border border-border-subtle bg-transparent px-1.5 py-1 text-sm text-neutral-200"
          />
        </div>
      ) : (
        // The whole card (thumbnail included) is one link to the ride —
        // Rename/Delete below are siblings of this <a>, not descendants,
        // so nothing interactive ends up nested inside it.
        <Link
          href={`/ride/${entry.slug}`}
          className="group flex min-w-0 flex-1 items-center gap-3"
        >
          <RouteThumbnail points={entry.ride.points} size={48} />
          {/* items-start on this flex-col wrapper makes children
              shrink-to-fit by default, which silently defeats truncate —
              w-full forces the label to actually take the wrapper's
              (already width-constrained) box so overflow-hidden/ellipsis
              has something to clip against. */}
          <div className="flex min-w-0 flex-1 flex-col items-start text-left">
            <span className="block w-full truncate text-sm font-medium text-neutral-200 transition group-hover:text-accent">
              {label}
            </span>
            {statsLine}
          </div>
        </Link>
      )}

      <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
        {!isEditing && (
          <button
            type="button"
            onClick={() => onStartEditing(entry)}
            className="shrink-0 rounded px-1.5 py-1 text-xs text-neutral-500 transition hover:text-accent"
            aria-label={`Rename ${label}`}
          >
            Rename
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(entry.id)}
          className="shrink-0 rounded px-1.5 py-1 text-xs text-neutral-500 transition hover:text-redline"
          aria-label={`Delete ${label}`}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

export default function RidesLibrary() {
  const { rides, ridesLoading, deleteRide, renameRide } = useRides();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  const startEditing = (r: RideEntry) => {
    setEditingId(r.id);
    setDraftName(getRideEntryLabel(r));
  };

  const commitRename = () => {
    if (editingId) renameRide(editingId, draftName);
    setEditingId(null);
  };

  const cancelEditing = () => setEditingId(null);

  if (ridesLoading || rides.length === 0) return null;

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between border-b border-border-subtle pb-2">
        <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
          Ride log
        </h2>
        <span className="font-mono text-xs text-neutral-500">
          {rides.length} saved
        </span>
      </div>
      <ul className="space-y-2">
        {rides.map((r, index) => (
          <RideRow
            key={r.id}
            entry={r}
            index={index}
            isEditing={editingId === r.id}
            draftName={draftName}
            onStartEditing={startEditing}
            onDraftNameChange={setDraftName}
            onCommitRename={commitRename}
            onCancelEditing={cancelEditing}
            onDelete={deleteRide}
            inputRef={inputRef}
          />
        ))}
      </ul>
    </div>
  );
}
