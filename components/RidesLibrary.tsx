"use client";

import { useEffect, useRef, useState } from "react";
import { useRides } from "@/hooks/useRides";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";

interface RidesLibraryProps {
  onSelect: (entry: RideEntry) => void;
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
    <div className="mx-auto mt-6 max-w-xl">
      <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">Saved rides</div>
      <ul className="space-y-2">
        {rides.map((r) => {
          const label = getRideEntryLabel(r);
          const isEditing = editingId === r.id;
          return (
            <li
              key={r.id}
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface px-3 py-2"
            >
              {isEditing ? (
                <input
                  ref={inputRef}
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename();
                    else if (e.key === "Escape") cancelEditing();
                  }}
                  className="flex-1 truncate rounded border border-border-subtle bg-transparent px-1 text-sm text-neutral-200 outline-none focus:border-accent"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect(r)}
                  className="flex-1 truncate text-left text-sm text-neutral-200 transition hover:text-accent"
                >
                  {label}
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => startEditing(r)}
                  className="ml-3 shrink-0 text-xs text-neutral-500 transition hover:text-accent"
                  aria-label={`Rename ${label}`}
                >
                  Rename
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteRide(r.id)}
                className="ml-3 shrink-0 text-xs text-neutral-500 transition hover:text-red-400"
                aria-label={`Delete ${label}`}
              >
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
