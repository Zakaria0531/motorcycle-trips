import { formatRideLabel } from "./stats";
import type { RideEntry } from "./types";

/** The label to show for a saved ride, guest or signed-in: the user's
 * custom name if they've renamed it (guest mode's customName or cloud
 * mode's display_name — same field on RideEntry either way), else
 * "<date>, <time> — <filename>" when a filename was captured, falling
 * back to the legacy pre-formatted date+device label for guest rides
 * saved before that field existed, falling back to a generic placeholder
 * if even that's missing. */
export function getRideEntryLabel(
  entry: RideEntry,
  locale: string,
  untitledFallback: string
): string {
  if (entry.customName) return entry.customName;
  if (entry.fileName) {
    return formatRideLabel(
      entry.ride.metadata.recordingEpochMs,
      entry.ride.metadata.recordingTimezone,
      entry.fileName,
      locale
    );
  }
  return entry.legacyName || untitledFallback;
}
