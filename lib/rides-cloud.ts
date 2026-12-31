import { copyGuestRides, nameForCopy } from "./copyGuestRides";
import { assignSlug, deleteStoredRide, loadStoredRides, type StoredRide } from "./storage";
import { createClient } from "./supabase/client";
import type { CleanedRide, RideEntry, RideWeather } from "./types";

/** Every function below is only ever called once a Supabase user session
 * exists, which itself requires a configured client — so a null client
 * here means a caller bypassed that check. */
function requireClient() {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

interface RideRow {
  id: string;
  slug: string;
  filename: string | null;
  display_name: string | null;
  weather: RideWeather | null;
  data: CleanedRide;
  created_at: string;
}

const RIDE_ROW_COLUMNS = "id, slug, filename, display_name, weather, data, created_at";

function rowToEntry(row: RideRow): RideEntry {
  return {
    id: row.id,
    slug: row.slug,
    fileName: row.filename,
    customName: row.display_name,
    legacyName: null,
    savedAt: new Date(row.created_at).getTime(),
    ride: row.data,
    weather: row.weather ?? null,
  };
}

function recordedAtOf(ride: CleanedRide): string | null {
  return ride.metadata.recordingEpochMs
    ? new Date(ride.metadata.recordingEpochMs).toISOString()
    : null;
}

export async function loadCloudRides(): Promise<RideEntry[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("rides")
    .select(RIDE_ROW_COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToEntry);
}

/** Looks up a saved ride by its /ride/[slug] URL slug. RLS already scopes
 * this to the signed-in user's own rows. */
export async function findCloudRideBySlug(slug: string): Promise<RideEntry | null> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("rides")
    .select(RIDE_ROW_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data ? rowToEntry(data) : null;
}

/** Saves a newly uploaded ride to the cloud. Re-uploading the same ZIP
 * (same filename + same recording timestamp) overwrites the matching row
 * in place, keeping its slug — mirrors the localStorage dedup logic.
 * `existingRides` should be the caller's already-loaded ride list, used to
 * detect that duplicate and to pick a slug that doesn't collide. */
export async function saveCloudRide(
  userId: string,
  ride: CleanedRide,
  fileName: string | null,
  fallbackName: string,
  existingRides: RideEntry[]
): Promise<RideEntry> {
  const duplicate = fileName
    ? existingRides.find(
        (r) =>
          r.fileName === fileName &&
          r.ride.metadata.recordingEpochMs === ride.metadata.recordingEpochMs
      )
    : undefined;

  const takenSlugs = new Set(existingRides.map((r) => r.slug));
  const slug = duplicate?.slug ?? assignSlug(fileName || fallbackName, takenSlugs).slug;

  const supabase = requireClient();
  const { data, error } = await supabase
    .from("rides")
    .upsert(
      {
        user_id: userId,
        slug,
        filename: fileName,
        device_name: ride.metadata.deviceName,
        recorded_at: recordedAtOf(ride),
        data: ride,
      },
      { onConflict: "user_id,slug" }
    )
    .select(RIDE_ROW_COLUMNS)
    .single();
  if (error) throw error;
  return rowToEntry(data);
}

export async function deleteCloudRide(id: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from("rides").delete().eq("id", id);
  if (error) throw error;
}

/** Caches the fetched weather for a cloud-saved ride, so it's never
 * re-fetched on a later visit — the cloud equivalent of
 * lib/storage.ts's setStoredRideWeather. */
export async function setCloudRideWeather(id: string, weather: RideWeather): Promise<RideEntry> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("rides")
    .update({ weather })
    .eq("id", id)
    .select(RIDE_ROW_COLUMNS)
    .single();
  if (error) throw error;
  return rowToEntry(data);
}

/** Sets (or clears, when `displayName` is blank) the user-chosen display
 * name for a cloud-saved ride — the cloud equivalent of
 * lib/storage.ts's renameStoredRide. */
export async function renameCloudRide(id: string, displayName: string): Promise<RideEntry> {
  const supabase = requireClient();
  const trimmed = displayName.trim();
  const { data, error } = await supabase
    .from("rides")
    .update({ display_name: trimmed || null })
    .eq("id", id)
    .select(RIDE_ROW_COLUMNS)
    .single();
  if (error) throw error;
  return rowToEntry(data);
}

/** Moves guest (localStorage) rides to the account. Each original is deleted
 * once the database has returned the saved row. */
export async function migrateGuestRidesToCloud(
  userId: string,
  guestIds: string[],
  existingCloudRides: RideEntry[]
): Promise<void> {
  const supabase = requireClient();
  const save = async (guest: StoredRide, slug: string) => {
    const { error } = await supabase
      .from("rides")
      .upsert(
        {
          user_id: userId,
          slug,
          filename: guest.fileName,
          display_name: nameForCopy(guest),
          device_name: guest.ride.metadata.deviceName,
          recorded_at: recordedAtOf(guest.ride),
          // Keeps the ride log in the same order.
          created_at: guest.savedAt ? new Date(guest.savedAt).toISOString() : undefined,
          data: guest.ride,
          // Carries over any already-fetched weather so it isn't re-fetched
          // right after migrating to the cloud.
          weather: guest.weather ?? null,
        },
        { onConflict: "user_id,slug" }
      )
      .select("id")
      .single();
    if (error) throw error;
  };
  await copyGuestRides(guestIds, existingCloudRides, {
    read: (id) => loadStoredRides().find((r) => r.id === id) ?? null,
    save,
    release: deleteStoredRide,
  });
}
