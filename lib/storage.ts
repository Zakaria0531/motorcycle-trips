import { formatRideLabel } from "./stats";
import type { CleanedRide } from "./types";

const STORAGE_KEY = "moto-ride-replay:rides:v1";
const MAX_STORED_RIDES = 10;

/** Strips a trailing ".zip" (case-insensitive) for display purposes. */
export function stripZipExtension(fileName: string): string {
  return fileName.replace(/\.zip$/i, "");
}

export interface StoredRide {
  id: string;
  /** Legacy fallback label, already fully formatted as "<date> — <device>"
   * (or just "<date>") from before fileName existed. Used verbatim — as-is,
   * not re-combined with the date again — when fileName is absent. */
  name: string;
  /** Original uploaded ZIP filename, extension stripped. Null for rides saved
   * before this field existed. */
  fileName: string | null;
  /** User-chosen display name set via rename, shown verbatim in place of the
   * derived label. Null when the ride hasn't been renamed. */
  customName: string | null;
  savedAt: number;
  ride: CleanedRide;
}

/** The label to show for a saved ride: the user's custom name if they've
 * renamed it, else "<date>, <time> — <filename>" when a filename was
 * captured, falling back to the legacy pre-formatted date+device label for
 * rides saved before that field existed, falling back to a generic
 * placeholder if even that's missing. */
export function getStoredRideLabel(stored: StoredRide): string {
  if (stored.customName) return stored.customName;
  if (stored.fileName) {
    return formatRideLabel(
      stored.ride.metadata.recordingEpochMs,
      stored.ride.metadata.recordingTimezone,
      stored.fileName
    );
  }
  return stored.name || "Untitled ride";
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadStoredRides(): StoredRide[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredRides(rides: StoredRide[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rides));
  } catch {
    // Likely quota exceeded — drop the oldest ride and retry once.
    if (rides.length > 1) {
      const trimmed = rides.slice(0, rides.length - 1);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Give up silently; persistence is a nice-to-have for this tool.
      }
    }
  }
}

export function saveStoredRide(
  ride: CleanedRide,
  fileName: string | null,
  fallbackName: string
): StoredRide {
  const entry: StoredRide = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: fallbackName,
    fileName,
    customName: null,
    savedAt: Date.now(),
    ride,
  };
  const existing = loadStoredRides();
  const next = [entry, ...existing].slice(0, MAX_STORED_RIDES);
  writeStoredRides(next);
  return entry;
}

export function deleteStoredRide(id: string): StoredRide[] {
  const next = loadStoredRides().filter((r) => r.id !== id);
  writeStoredRides(next);
  return next;
}

/** Sets (or clears, when `customName` is blank) the user-chosen display name
 * for a saved ride. */
export function renameStoredRide(id: string, customName: string): StoredRide[] {
  const trimmed = customName.trim();
  const next = loadStoredRides().map((r) =>
    r.id === id ? { ...r, customName: trimmed || null } : r
  );
  writeStoredRides(next);
  return next;
}
