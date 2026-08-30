import { bearingDeg, haversineKm, toDeg } from "./geo";
import type {
  AccelerometerRow,
  CleanedRide,
  LocationRow,
  MetadataRow,
  OrientationRow,
  RawRideData,
  RideMetadata,
  RidePoint,
} from "./types";

const ORIENTATION_TOLERANCE_SEC = 0.5;
const ACCEL_HALF_WINDOW_SEC = 0.5;
const ROLL_MEDIAN_WINDOW = 50;
const MOVING_SPEED_THRESHOLD_KMH = 1.0;
const MAX_HORIZONTAL_ACCURACY_M = 15;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Centered rolling median. Window is clamped at the array edges. */
export function rollingMedian(values: number[], window: number): number[] {
  const n = values.length;
  const half = Math.floor(window / 2);
  const result = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - half);
    const end = Math.min(n, i + half + 1);
    const slice = values.slice(start, end).sort((a, b) => a - b);
    const mid = Math.floor(slice.length / 2);
    result[i] =
      slice.length % 2 === 0
        ? (slice[mid - 1] + slice[mid]) / 2
        : slice[mid];
  }
  return result;
}

/** Index of the entry in a sorted array closest to `target`. */
function nearestSortedIndex(sorted: number[], target: number): number {
  const n = sorted.length;
  if (n === 0) return -1;
  let lo = 0;
  let hi = n - 1;
  if (target <= sorted[0]) return 0;
  if (target >= sorted[hi]) return hi;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] === target) return mid;
    if (sorted[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const before = lo - 1;
  if (before < 0) return lo;
  return Math.abs(sorted[before] - target) <= Math.abs(sorted[lo] - target)
    ? before
    : lo;
}

/**
 * For each value in `queryTimes`, the max of `values` within +/- halfWindow
 * seconds, using a two-pointer sweep (both arrays must be sorted ascending).
 */
function slidingWindowMax(
  queryTimes: number[],
  sourceTimes: number[],
  values: number[],
  halfWindow: number
): number[] {
  const result = new Array<number>(queryTimes.length).fill(0);
  let start = 0;
  let end = 0;
  for (let i = 0; i < queryTimes.length; i++) {
    const lo = queryTimes[i] - halfWindow;
    const hi = queryTimes[i] + halfWindow;
    while (start < sourceTimes.length && sourceTimes[start] < lo) start++;
    if (end < start) end = start;
    while (end < sourceTimes.length && sourceTimes[end] <= hi) end++;
    let max = 0;
    for (let j = start; j < end; j++) {
      if (values[j] > max) max = values[j];
    }
    result[i] = max;
  }
  return result;
}

function byTimeAsc<T extends { seconds_elapsed: number }>(a: T, b: T) {
  return a.seconds_elapsed - b.seconds_elapsed;
}

function normalizeEpochToMs(value: number): number {
  if (value > 1e17) return value / 1e6; // nanoseconds -> ms
  if (value > 1e11) return value; // already milliseconds
  return value * 1000; // seconds -> ms
}

function findMetaValue(
  rows: MetadataRow[],
  patterns: RegExp[]
): string | number | null {
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (patterns.some((p) => p.test(key))) {
        const v = row[key];
        if (v !== undefined && v !== null && v !== "") return v;
      }
    }
  }
  return null;
}

function extractMetadata(rows: MetadataRow[]): RideMetadata {
  const deviceNameRaw = findMetaValue(rows, [/device.*name/i]);
  const epochRaw = findMetaValue(rows, [
    /recording.*epoch/i,
    /epoch.*time/i,
    /start.*time/i,
  ]);
  const tzRaw = findMetaValue(rows, [/timezone/i, /\btz\b/i]);

  const epochNum =
    typeof epochRaw === "number"
      ? epochRaw
      : typeof epochRaw === "string" && epochRaw.trim() !== ""
        ? Number(epochRaw)
        : null;

  return {
    deviceName: deviceNameRaw != null ? String(deviceNameRaw) : null,
    recordingEpochMs:
      epochNum != null && Number.isFinite(epochNum)
        ? normalizeEpochToMs(epochNum)
        : null,
    recordingTimezone: tzRaw != null ? String(tzRaw) : null,
  };
}

/**
 * Ports the Python cleaning pipeline: filter bad GPS fixes, smooth
 * orientation, nearest-timestamp merge orientation onto location, attach
 * peak accelerometer magnitude in a window around each fix, and compute
 * cumulative distance + per-segment bearing.
 */
export function cleanAndMergeRide(raw: RawRideData): CleanedRide {
  const location = raw.location
    .filter(
      (r): r is LocationRow =>
        isFiniteNumber(r?.speed) &&
        r.speed >= 0 &&
        isFiniteNumber(r?.horizontalAccuracy) &&
        r.horizontalAccuracy <= MAX_HORIZONTAL_ACCURACY_M &&
        isFiniteNumber(r?.latitude) &&
        isFiniteNumber(r?.longitude) &&
        isFiniteNumber(r?.seconds_elapsed) &&
        r.seconds_elapsed >= 0
    )
    .sort(byTimeAsc);

  const orientation = raw.orientation
    .filter(
      (r): r is OrientationRow =>
        isFiniteNumber(r?.roll) &&
        isFiniteNumber(r?.pitch) &&
        isFiniteNumber(r?.seconds_elapsed)
    )
    .sort(byTimeAsc);

  const accelerometer = raw.accelerometer
    .filter(
      (r): r is AccelerometerRow =>
        isFiniteNumber(r?.x) &&
        isFiniteNumber(r?.y) &&
        isFiniteNumber(r?.z) &&
        isFiniteNumber(r?.seconds_elapsed)
    )
    .sort(byTimeAsc);

  const orientationTimes = orientation.map((r) => r.seconds_elapsed);
  const rollDeg = orientation.map((r) => toDeg(r.roll));
  const pitchDeg = orientation.map((r) => toDeg(r.pitch));
  const rollSmooth = rollingMedian(rollDeg, ROLL_MEDIAN_WINDOW);

  const accelTimes = accelerometer.map((r) => r.seconds_elapsed);
  const accelMag = accelerometer.map((r) =>
    Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z)
  );

  const locationTimes = location.map((r) => r.seconds_elapsed);
  const peakAccel = slidingWindowMax(
    locationTimes,
    accelTimes,
    accelMag,
    ACCEL_HALF_WINDOW_SEC
  );

  let lastRoll = 0;
  let lastPitch = 0;
  let totalDistanceKm = 0;

  const points: RidePoint[] = location.map((loc, i) => {
    const idx = nearestSortedIndex(orientationTimes, loc.seconds_elapsed);
    let rs = lastRoll;
    let pd = lastPitch;
    if (
      idx !== -1 &&
      Math.abs(orientationTimes[idx] - loc.seconds_elapsed) <=
        ORIENTATION_TOLERANCE_SEC
    ) {
      rs = rollSmooth[idx];
      pd = pitchDeg[idx];
    }
    lastRoll = rs;
    lastPitch = pd;

    if (i > 0) {
      totalDistanceKm += haversineKm(
        location[i - 1].latitude,
        location[i - 1].longitude,
        loc.latitude,
        loc.longitude
      );
    }

    const speedKmh = loc.speed * 3.6;

    return {
      lat: loc.latitude,
      lon: loc.longitude,
      t: loc.seconds_elapsed,
      speedKmh,
      rollSmooth: rs,
      pitchDeg: pd,
      peakAccel: peakAccel[i],
      moving: speedKmh > MOVING_SPEED_THRESHOLD_KMH,
      bearing: 0, // filled in below
    };
  });

  for (let i = 0; i < points.length; i++) {
    if (i < points.length - 1) {
      points[i].bearing = bearingDeg(
        points[i].lat,
        points[i].lon,
        points[i + 1].lat,
        points[i + 1].lon
      );
    } else {
      points[i].bearing = points.length > 1 ? points[i - 1].bearing : 0;
    }
  }

  return {
    points,
    totalDistanceKm,
    metadata: extractMetadata(raw.metadata),
  };
}
