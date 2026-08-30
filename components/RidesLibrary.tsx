"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteStoredRide,
  getStoredRideLabel,
  loadStoredRides,
  renameStoredRide,
  type StoredRide,
} from "@/lib/storage";

interface RidesLibraryProps {
  onSelect: (stored: StoredRide) => void;
}

// Note: parent should remount this component (e.g. via a `key` prop bump)
// after saving a new ride, so the initial load below picks it up.
export default function RidesLibrary({ onSelect }: RidesLibraryProps) {
  const [rides, setRides] = useState<StoredRide[]>([]);
  const [mounted, setMounted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // localStorage doesn't exist during SSR, so the list is only read after
  // mount (client-only) — otherwise the server's empty render and the
  // client's first render would produce different HTML and React would
  // throw a hydration mismatch. There's no render-time alternative here:
  // an effect is the only way to detect "we're on the client now".
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRides(loadStoredRides());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  const startEditing = (r: StoredRide) => {
    setEditingId(r.id);
    setDraftName(getStoredRideLabel(r));
  };

  const commitRename = () => {
    if (editingId) setRides(renameStoredRide(editingId, draftName));
    setEditingId(null);
  };

  const cancelEditing = () => setEditingId(null);

  if (!mounted || rides.length === 0) return null;

  return (
    <div className="mx-auto mt-6 max-w-xl">
      <div className="mb-2 text-xs uppercase tracking-wide text-neutral-500">Saved rides</div>
      <ul className="space-y-2">
        {rides.map((r) => {
          const label = getStoredRideLabel(r);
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
              <button
                type="button"
                onClick={() => startEditing(r)}
                className="ml-3 shrink-0 text-xs text-neutral-500 transition hover:text-accent"
                aria-label={`Rename ${label}`}
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => setRides(deleteStoredRide(r.id))}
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
