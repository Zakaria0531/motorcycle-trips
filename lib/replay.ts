import { lerp, lerpAngleDeg } from "./geo";
import type { RidePoint } from "./types";

export interface InterpolatedState {
  lat: number;
  lon: number;
  bearing: number;
  speedKmh: number;
  rollSmooth: number;
  t: number;
}

/**
 * Index i such that points[i].t <= t <= points[i+1].t, clamped to a valid
 * segment start index. Binary search over the (ascending) point times.
 */
export function findSegmentIndex(points: RidePoint[], t: number): number {
  const n = points.length;
  if (n < 2) return 0;
  if (t <= points[0].t) return 0;
  if (t >= points[n - 1].t) return n - 2;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (points[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * Interpolated position/heading/readouts at absolute ride time `t`
 * (seconds_elapsed domain). Handles stopped segments (identical/near-
 * identical endpoints, or zero dt) without dividing by zero.
 */
export function interpolateAt(
  points: RidePoint[],
  t: number
): InterpolatedState | null {
  if (points.length === 0) return null;
  if (points.length === 1) {
    const p = points[0];
    return {
      lat: p.lat,
      lon: p.lon,
      bearing: p.bearing,
      speedKmh: p.speedKmh,
      rollSmooth: p.rollSmooth,
      t: p.t,
    };
  }

  const i = findSegmentIndex(points, t);
  const a = points[i];
  const b = points[i + 1];
  const dt = b.t - a.t;
  const clamped = Math.min(Math.max(t, points[0].t), points[points.length - 1].t);
  const frac = dt > 0 ? Math.min(1, Math.max(0, (clamped - a.t) / dt)) : 0;

  return {
    lat: lerp(a.lat, b.lat, frac),
    lon: lerp(a.lon, b.lon, frac),
    bearing: lerpAngleDeg(a.bearing, b.bearing, frac),
    speedKmh: lerp(a.speedKmh, b.speedKmh, frac),
    rollSmooth: lerp(a.rollSmooth, b.rollSmooth, frac),
    t: clamped,
  };
}
