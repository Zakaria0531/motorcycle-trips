"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRides } from "@/hooks/useRides";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { computeRideStats } from "@/lib/stats";
import type { RideEntry } from "@/lib/types";
import RouteThumbnail from "./RouteThumbnail";

interface RidesLibraryProps {
  onSelect: (entry: RideEntry) => void;
}

interface RideRowProps {
  entry: RideEntry;
  isEditing: boolean;
  draftName: string;
  canRename: boolean;
  onSelect: (entry: RideEntry) => void;
  onStartEditing: (entry: RideEntry) => void;
  onDraftNameChange: (value: string) => void;
  onCommitRename: () => void;
  onCancelEditing: () => void;
  onDelete: (id: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function RideRow({
  entry,
  isEditing,
  draftName,
  canRename,
  onSelect,
  onStartEditing,
  onDraftNameChange,
  onCommitRename,
  onCancelEditing,
  onDelete,
  inputRef,
}: RideRowProps) {
  const label = getRideEntryLabel(entry);
  const stats = useMemo(() => computeRideStats(entry.ride), [entry.ride]);

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-2.5 transition hover:border-accent/40 sm:flex-row sm:items-center sm:gap-3">
      <div className="group flex min-w-0 flex-1 items-center gap-3">
        <RouteThumbnail points={entry.ride.points} size={48} />

        {isEditing ? (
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
        ) : (
          <button
            type="button"
            onClick={() => onSelect(entry)}
            className="flex min-w-0 flex-1 flex-col items-start text-left"
          >
            {/* items-start on this flex-col button makes children shrink-to-fit
                by default, which silently defeats truncate — w-full forces the
                label to actually take the button's (already width-constrained)
                box so overflow-hidden/ellipsis has something to clip against. */}
            <span className="block w-full truncate text-sm font-medium text-neutral-200 transition group-hover:text-accent">
              {label}
            </span>
            <span className="mt-0.5 block w-full truncate font-mono text-xs text-neutral-500">
              {stats.distanceKm.toFixed(1)} km · {stats.maxSpeedKmh.toFixed(0)} km/h max
            </span>
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
        {canRename && !isEditing && (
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

export default function RidesLibrary({ onSelect }: RidesLibraryProps) {
  const { user, rides, ridesLoading, deleteRide, renameRide } = useRides();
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
        {rides.map((r) => (
          <RideRow
            key={r.id}
            entry={r}
            isEditing={editingId === r.id}
            draftName={draftName}
            canRename={!user}
            onSelect={onSelect}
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
