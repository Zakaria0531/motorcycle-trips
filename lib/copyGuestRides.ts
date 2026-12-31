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

/** Copies guest rides to the account one by one. `onSaved` runs for a ride
 * only after `save` has confirmed it, so it's safe to delete the original
 * there. A failed save stops the run and leaves the rest untouched.
 *
 * Slugs are kept when possible, so existing /ride/[slug] links still work.
 * A ride whose copy already arrived (say, the connection dropped before the
 * answer came back) is saved over that copy instead of twice. */
export async function copyGuestRides(
  guestRides: StoredRide[],
  cloudRides: RideEntry[],
  save: (guest: StoredRide, slug: string) => Promise<void>,
  onSaved: (guest: StoredRide) => void
): Promise<void> {
  const takenSlugs = new Set(cloudRides.map((r) => r.slug));
  for (const guest of guestRides) {
    const free = !takenSlugs.has(guest.slug) || cloudRides.some((r) => isSameRide(guest, r));
    const slug = free
      ? guest.slug
      : assignSlug(guest.fileName || guest.name || "ride", takenSlugs).slug;
    takenSlugs.add(slug);
    await save(guest, slug);
    onSaved(guest);
  }
}
