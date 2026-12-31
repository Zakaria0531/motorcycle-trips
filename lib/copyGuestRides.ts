import { assignSlug, type StoredRide } from "./storage";
import type { RideEntry } from "./types";

/** The name to keep for a copied ride. Rides from before file names were
 * stored only have a ready-made label, which would otherwise get lost. */
export function nameForCopy(guest: StoredRide): string | null {
  return guest.customName ?? (guest.fileName ? null : guest.name || null);
}

function isSameRide(guest: StoredRide, cloud: RideEntry): boolean {
  return (
    cloud.slug === guest.slug &&
    cloud.ride.metadata.recordingEpochMs === guest.ride.metadata.recordingEpochMs
  );
}

/** Whether a ride is still what it was when it was read. Points only change
 * on a re-upload, which also changes savedAt. */
function isUnchanged(a: StoredRide, b: StoredRide): boolean {
  const key = (r: StoredRide) => JSON.stringify([r.savedAt, r.customName, r.weather ?? null]);
  return key(a) === key(b);
}

export interface CopySteps {
  /** The ride as it is in the browser right now, or null once it's gone. */
  read: (id: string) => StoredRide | null;
  /** Looks a ride up in the account itself, not in a list loaded earlier:
   * another device may have deleted it since. */
  find: (slug: string) => Promise<RideEntry | null>;
  /** Resolves only when the account has the ride. */
  save: (guest: StoredRide, slug: string) => Promise<void>;
  /** Deletes the original. Runs only once the account has the ride. */
  release: (id: string) => void;
}

/** Copies guest rides to the account one by one, then deletes each original.
 * A failed save stops the run and leaves the rest untouched.
 *
 * Rides are read again right before and after saving, because another window
 * can rename or delete them in the meantime.
 *
 * Slugs are kept when possible, so existing /ride/[slug] links still work.
 * A ride whose copy already arrived (say, the connection dropped before the
 * answer came back) is not stored twice. If both have a name, the one in the
 * account stays: there is no telling which is newer. */
export async function copyGuestRides(
  ids: string[],
  { read, find, save, release }: CopySteps
): Promise<void> {
  for (const id of ids) {
    let guest = read(id);
    if (!guest) continue;

    let slug = guest.slug;
    let copy = await find(slug);
    if (copy && !isSameRide(guest, copy)) {
      copy = null;
      do {
        slug = assignSlug(guest.fileName || guest.name || "ride", new Set([slug])).slug;
      } while (await find(slug));
    }
    // Looking it up took a moment, so read the ride once more.
    guest = read(id);
    if (!guest) continue;
    if (copy && (copy.customName || !guest.customName)) {
      release(id);
      continue;
    }

    while (guest) {
      await save(guest, slug);
      const now = read(id);
      if (!now || isUnchanged(guest, now)) break;
      guest = now;
    }
    release(id);
  }
}
