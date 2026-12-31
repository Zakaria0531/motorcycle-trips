import { colorForFraction } from "./colorScale";
import type { RidePoint } from "./types";

export interface SpeedProfile {
  /** SVG path data in a 1000 x 100 box: the filled outline of the ride. */
  area: string;
  /** Gradient stops along the ride, coloured like the road and the map. */
  stops: Array<{ offset: number; color: string }>;
}

/** Condenses a ride into the silhouette drawn behind the scrub bar. Bins by
 * time, not by fix, so it lines up with the playhead even when fixes are
 * missing. */
export function buildSpeedProfile(
  points: RidePoint[],
  mode: "speed" | "lean",
  bins = 160
): SpeedProfile | null {
  if (points.length < 2) return null;
  const start = points[0].t;
  const span = points[points.length - 1].t - start;
  if (span <= 0) return null;

  const read = (p: RidePoint) => (mode === "speed" ? p.speedKmh : Math.abs(p.rollSmooth));
  let max = 1;
  for (const p of points) max = Math.max(max, read(p));

  // Interpolate at each bin edge, walking the fixes once.
  const values: number[] = [];
  let i = 0;
  for (let b = 0; b <= bins; b++) {
    const t = start + (span * b) / bins;
    while (i < points.length - 2 && points[i + 1].t < t) i++;
    const a = points[i];
    const c = points[i + 1];
    const f = c.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t))) : 0;
    values.push((read(a) + (read(c) - read(a)) * f) / max);
  }

  const line = values.map((v, b) => `L${((b / bins) * 1000).toFixed(1)},${(96 - v * 88).toFixed(1)}`).join("");
  const every = Math.max(1, Math.round(bins / 40));
  return {
    area: `M0,100${line}L1000,100Z`,
    stops: values
      .map((v, b) => ({ offset: b / bins, color: colorForFraction(v) }))
      .filter((_, b) => b % every === 0 || b === bins),
  };
}
