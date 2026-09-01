import type { CleanedRide, RideStats } from "./types";

// Which physical lean direction a positive `rollSmooth` value corresponds
// to. This depends entirely on how the phone was mounted (orientation of
// its axes relative to the bike) and has NOT been verified against a real
// ride through a known-direction corner — flip this if left/right come out
// backwards for your mount.
const POSITIVE_ROLL_IS: "left" | "right" = "right";

export function formatRideDate(
  epochMs: number | null,
  timezone: string | null,
  locale: string
): string | null {
  if (epochMs == null) return null;
  const date = new Date(epochMs);
  const options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  };
  if (timezone) {
    try {
      return new Intl.DateTimeFormat(locale, {
        ...options,
        timeZone: timezone,
      }).format(date);
    } catch {
      // Invalid/unrecognized IANA timezone string, fall back below.
    }
  }
  return new Intl.DateTimeFormat(locale, options).format(date);
}

/** "<date>, <time> — <name>" — the combined label format used for the ride
 * detail header and the saved-rides list. Falls back to just `name` when
 * there's no recording timestamp to prefix, so we never emit a dangling
 * "— " separator. */
export function formatRideLabel(
  epochMs: number | null,
  timezone: string | null,
  name: string,
  locale: string
): string {
  const date = formatRideDate(epochMs, timezone, locale);
  return date ? `${date} — ${name}` : name;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function computeRideStats(ride: CleanedRide, locale: string): RideStats {
  const { points, totalDistanceKm, metadata } = ride;

  if (points.length === 0) {
    return {
      durationSec: 0,
      distanceKm: 0,
      maxSpeedKmh: 0,
      avgMovingSpeedKmh: 0,
      pctTimeStopped: 0,
      maxLeanLeftDeg: 0,
      maxLeanRightDeg: 0,
      maxPeakAccel: 0,
      rideDate: formatRideDate(
        metadata.recordingEpochMs,
        metadata.recordingTimezone,
        locale
      ),
    };
  }

  const durationSec = points[points.length - 1].t - points[0].t;

  let maxSpeedKmh = 0;
  let maxPositiveRoll = 0; // largest magnitude among positive roll_smooth values
  let maxNegativeRoll = 0; // largest magnitude among negative roll_smooth values
  let maxPeakAccel = 0;
  let movingSpeedSum = 0;
  let movingSpeedCount = 0;
  let stoppedDurationSec = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.speedKmh > maxSpeedKmh) maxSpeedKmh = p.speedKmh;
    if (p.rollSmooth > maxPositiveRoll) maxPositiveRoll = p.rollSmooth;
    if (-p.rollSmooth > maxNegativeRoll) maxNegativeRoll = -p.rollSmooth;
    if (p.peakAccel > maxPeakAccel) maxPeakAccel = p.peakAccel;
    if (p.moving) {
      movingSpeedSum += p.speedKmh;
      movingSpeedCount++;
    }
    if (i < points.length - 1) {
      const dt = points[i + 1].t - p.t;
      if (!p.moving && dt > 0) stoppedDurationSec += dt;
    }
  }

  const maxLeanRightDeg = POSITIVE_ROLL_IS === "right" ? maxPositiveRoll : maxNegativeRoll;
  const maxLeanLeftDeg = POSITIVE_ROLL_IS === "right" ? maxNegativeRoll : maxPositiveRoll;

  return {
    durationSec,
    distanceKm: totalDistanceKm,
    maxSpeedKmh,
    avgMovingSpeedKmh: movingSpeedCount > 0 ? movingSpeedSum / movingSpeedCount : 0,
    pctTimeStopped: durationSec > 0 ? (stoppedDurationSec / durationSec) * 100 : 0,
    maxLeanLeftDeg,
    maxLeanRightDeg,
    maxPeakAccel,
    rideDate: formatRideDate(
      metadata.recordingEpochMs,
      metadata.recordingTimezone,
      locale
    ),
  };
}
