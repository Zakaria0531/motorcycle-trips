import type { CleanedRide, RideEntry, RideWeather } from "./types";

const STORAGE_KEY = "moto-ride-replay:rides:v1";
const MAX_STORED_RIDES = 10;

/** Strips a trailing ".zip" (case-insensitive) for display purposes. */
export function stripZipExtension(fileName: string): string {
  return fileName.replace(/\.zip$/i, "");
}

/** Lowercase, hyphen-separated, URL-safe. Falls back to "ride" if nothing
 * alphanumeric survives (e.g. an all-emoji filename). */
function slugify(input: string): string {
  const s = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "ride";
}

/** 6 alphanumeric characters — short enough to keep the URL readable, long
 * enough (36^6 ≈ 2.2 billion combinations) that two rides landing on the
 * same one is a non-concern for a personal, ≤10-ride list. */
function randomId(): string {
  return Math.random().toString(36).slice(2, 8);
}

function slugWithId(base: string, uniqueId: string): string {
  return `${slugify(base)}-${uniqueId}`;
}

/** Builds a slug that always ends in a fresh random id — filename-derived
 * slugs alone can collide (two rides named the same thing), and appending
 * the id only "on detected collision" is exactly the bug this replaced:
 * every ride gets one, unconditionally. The while-loop below is just cheap
 * insurance against the near-impossible case of two random ids matching
 * within the same small list, not the actual disambiguation mechanism. */
export function assignSlug(base: string, takenSlugs: Set<string>): { uniqueId: string; slug: string } {
  let uniqueId = randomId();
  let slug = slugWithId(base, uniqueId);
  while (takenSlugs.has(slug)) {
    uniqueId = randomId();
    slug = slugWithId(base, uniqueId);
  }
  return { uniqueId, slug };
}

export interface StoredRide {
  id: string;
  /** Short random id (e.g. "x7k2p9") always appended to this ride's slug so
   * two rides with the same filename-derived base never collide. Generated
   * once at save time and kept stable — the /ride/[slug] route depends on
   * it never changing. */
  uniqueId: string;
  /** URL slug for /ride/[slug]: "<filename-derived-base>-<uniqueId>".
   * Stable once assigned — a re-upload of the same ride (see
   * saveStoredRide's dedup) keeps it. */
  slug: string;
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
  /** Weather at the ride's start, fetched once and cached here. Undefined
   * (not just null) for rides saved before this field existed — toRideEntry
   * normalizes that to null. */
  weather?: RideWeather | null;
  savedAt: number;
  ride: CleanedRide;
}

/** Converts a guest-mode localStorage record into the UI-facing RideEntry
 * shape shared with cloud-backed rides. */
export function toRideEntry(stored: StoredRide): RideEntry {
  return {
    id: stored.id,
    slug: stored.slug,
    fileName: stored.fileName,
    customName: stored.customName,
    legacyName: stored.name || null,
    savedAt: stored.savedAt,
    ride: stored.ride,
    weather: stored.weather ?? null,
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/** Assigns a fresh, random-id-suffixed slug to any entry that predates this
 * field — either saved before /ride/[slug] existed at all (no `slug`), or
 * saved under the old "only disambiguate on detected collision" scheme (has
 * a `slug` but no `uniqueId`, which may collide with a sibling ride that
 * has the exact same filename-derived base). Rebuilding from the ride's own
 * filename/name rather than patching the old slug means it can't inherit a
 * collision from before. Runs on every load; only writes back if something
 * was actually missing. */
function migrateSlugs(rides: StoredRide[]): { rides: StoredRide[]; changed: boolean } {
  const takenSlugs = new Set(
    rides.filter((r) => r.uniqueId && r.slug).map((r) => r.slug)
  );
  let changed = false;
  const migrated = rides.map((r) => {
    if (r.uniqueId && r.slug) return r;
    changed = true;
    const { uniqueId, slug } = assignSlug(r.fileName || r.name || "ride", takenSlugs);
    takenSlugs.add(slug);
    return { ...r, uniqueId, slug };
  });
  return { rides: migrated, changed };
}

export function loadStoredRides(): StoredRide[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const { rides, changed } = migrateSlugs(parsed);
    if (changed) writeStoredRides(rides);
    return rides;
  } catch {
    return [];
  }
}

/** Looks up a saved ride by its /ride/[slug] URL slug, or null if none
 * matches (e.g. a stale link, or a ride saved in a different browser —
 * this storage is per-browser). */
export function findStoredRideBySlug(slug: string): StoredRide | null {
  return loadStoredRides().find((r) => r.slug === slug) ?? null;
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
  const existing = loadStoredRides();

  // Re-uploading the same ZIP (same filename + same recording timestamp)
  // shouldn't create a second entry — overwrite the existing one in place
  // instead, keeping its id and any custom rename.
  const duplicateIndex = fileName
    ? existing.findIndex(
        (r) =>
          r.fileName === fileName &&
          r.ride.metadata.recordingEpochMs === ride.metadata.recordingEpochMs
      )
    : -1;

  if (duplicateIndex !== -1) {
    const updated: StoredRide = { ...existing[duplicateIndex], ride, savedAt: Date.now() };
    const rest = existing.filter((_, i) => i !== duplicateIndex);
    const next = [updated, ...rest].slice(0, MAX_STORED_RIDES);
    writeStoredRides(next);
    return updated;
  }

  const takenSlugs = new Set(existing.map((r) => r.slug));
  const { uniqueId, slug } = assignSlug(fileName || fallbackName, takenSlugs);

  const entry: StoredRide = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    uniqueId,
    slug,
    name: fallbackName,
    fileName,
    customName: null,
    weather: null,
    savedAt: Date.now(),
    ride,
  };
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

/** Caches the fetched weather for a saved ride, so it's never re-fetched
 * on a later visit. */
export function setStoredRideWeather(id: string, weather: RideWeather): StoredRide[] {
  const next = loadStoredRides().map((r) => (r.id === id ? { ...r, weather } : r));
  writeStoredRides(next);
  return next;
}
