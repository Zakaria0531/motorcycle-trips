import { haversineKm } from "./geo";
import type { RideEntry, RidePoint } from "./types";

/** The best of every ride, for the achievements that look at how, when and
 * where someone rode. Zero when there's nothing yet. */
export interface RideFeats {
  longestRideKm: number;
  longestNonStopMin: number;
  mostCorners: number;
  /** The lean reached to both sides in one ride: the smaller of the two. */
  bothSidesDeg: number;
  /** Same, but with the two sides within a few seconds of each other. */
  flipFlopDeg: number;
  farthestFromStartKm: number;
  longestLoopKm: number;
  earlyRide: boolean;
  nightRide: boolean;
  /** Days ridden in the best weekend: 0, 1 or 2. */
  weekendDays: number;
  weeksInARow: number;
  seasons: number;
  hottestC: number;
  strongestWindKmh: number;
}

/** Shorter than this is GPS noise, not a stop. */
const STOP_SEC = 3;
/** With a longer hole in the recording, nobody knows if the bike stopped. */
const GAP_SEC = 60;
const WALKING_KMH = 6;
const CORNER_IN_DEG = 15;
const CORNER_OUT_DEG = 8;
const FLIP_FLOP_SEC = 3;
const LOOP_END_KM = 0.5;

function longestNonStopSec(points: RidePoint[]): number {
  let longest = 0;
  let start = 0;
  let last: RidePoint | null = null;
  for (const p of points) {
    if (!p.moving) {
      if (last && p.t - last.t > STOP_SEC) last = null;
      continue;
    }
    if (!last || stoppedBetween(last, p)) start = p.t;
    last = p;
    longest = Math.max(longest, p.t - start);
  }
  return longest;
}

/** Between two moving points: a phone may record nothing during a stop, so a
 * hole counts as one when the bike hardly got any further. */
function stoppedBetween(a: RidePoint, b: RidePoint): boolean {
  const sec = b.t - a.t;
  if (sec <= STOP_SEC) return false;
  return sec > GAP_SEC || (haversineKm(a.lat, a.lon, b.lat, b.lon) / sec) * 3600 < WALKING_KMH;
}

/** A corner starts at a clear lean and ends when the bike is nearly upright
 * again, or leans the other way. */
function countCorners(points: RidePoint[]): number {
  let corners = 0;
  let side = 0;
  for (const { rollSmooth: roll, moving } of points) {
    if (!moving) continue;
    if (roll * side < CORNER_OUT_DEG) side = 0;
    if (side === 0 && Math.abs(roll) >= CORNER_IN_DEG) {
      side = Math.sign(roll);
      corners++;
    }
  }
  return corners;
}

function bothSides(points: RidePoint[]): number {
  let left = 0;
  let right = 0;
  for (const { rollSmooth: roll, moving } of points) {
    if (!moving) continue;
    left = Math.max(left, -roll);
    right = Math.max(right, roll);
  }
  return Math.min(left, right);
}

function quickestFlip(points: RidePoint[]): number {
  const moving = points.filter((p) => p.moving);
  let best = 0;
  moving.forEach((p, i) => {
    for (let j = i - 1; j >= 0 && p.t - moving[j].t <= FLIP_FLOP_SEC; j--) {
      const other = moving[j].rollSmooth;
      if (p.rollSmooth * other < 0) best = Math.max(best, Math.min(Math.abs(p.rollSmooth), Math.abs(other)));
    }
  });
  return best;
}

/** When the ride started, by the clock and calendar of the place it was in.
 * `day` counts from 1 January 1970. */
function localStart(epochMs: number, timeZone: string | null) {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
  };
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en", { ...options, timeZone: timeZone ?? undefined });
  } catch {
    format = new Intl.DateTimeFormat("en", options);
  }
  const part = Object.fromEntries(format.formatToParts(epochMs).map((p) => [p.type, Number(p.value)]));
  return {
    hour: part.hour,
    month: part.month,
    day: Date.UTC(part.year, part.month - 1, part.day) / 86_400_000,
  };
}

export function computeRideFeats(rides: RideEntry[]): RideFeats {
  const feats: RideFeats = {
    longestRideKm: 0,
    longestNonStopMin: 0,
    mostCorners: 0,
    bothSidesDeg: 0,
    flipFlopDeg: 0,
    farthestFromStartKm: 0,
    longestLoopKm: 0,
    earlyRide: false,
    nightRide: false,
    weekendDays: 0,
    weeksInARow: 0,
    seasons: 0,
    hottestC: 0,
    strongestWindKmh: 0,
  };
  const raise = (
    key: { [K in keyof RideFeats]: RideFeats[K] extends number ? K : never }[keyof RideFeats],
    value: number
  ) => {
    feats[key] = Math.max(feats[key], value);
  };

  const days = new Set<number>();
  const seasons = new Set<number>();

  for (const { ride, weather } of rides) {
    const { points, totalDistanceKm, metadata } = ride;
    raise("longestRideKm", totalDistanceKm);
    raise("longestNonStopMin", longestNonStopSec(points) / 60);
    raise("mostCorners", countCorners(points));
    raise("bothSidesDeg", bothSides(points));
    raise("flipFlopDeg", quickestFlip(points));

    const start = points[0];
    const end = points.at(-1);
    if (start && end) {
      for (const p of points) raise("farthestFromStartKm", haversineKm(start.lat, start.lon, p.lat, p.lon));
      if (haversineKm(start.lat, start.lon, end.lat, end.lon) <= LOOP_END_KM) raise("longestLoopKm", totalDistanceKm);
    }

    raise("hottestC", weather?.temperature ?? 0);
    raise("strongestWindKmh", weather?.windSpeed ?? 0);

    if (metadata.recordingEpochMs !== null) {
      const { hour, month, day } = localStart(metadata.recordingEpochMs, metadata.recordingTimezone);
      if (hour >= 4 && hour < 7) feats.earlyRide = true;
      if (hour >= 22 || hour < 4) feats.nightRide = true;
      days.add(day);
      // December, January and February are one season, and so on.
      seasons.add(Math.floor((month % 12) / 3));
    }
  }

  feats.seasons = seasons.size;

  // Day 0 was a Thursday, so this makes weeks start on Monday.
  const weeks = new Set([...days].map((day) => Math.floor((day + 3) / 7)));
  for (const week of weeks) {
    const saturday = week * 7 + 2;
    raise("weekendDays", Number(days.has(saturday)) + Number(days.has(saturday + 1)));
    if (weeks.has(week - 1)) continue;
    let streak = 1;
    while (weeks.has(week + streak)) streak++;
    raise("weeksInARow", streak);
  }

  return feats;
}
