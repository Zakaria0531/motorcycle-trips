import type { RidePoint } from "./types";

const MAX_THUMBNAIL_POINTS = 48;

function downsample(points: RidePoint[], maxPoints: number): RidePoint[] {
  if (points.length <= maxPoints) return points;
  const step = points.length / maxPoints;
  const out: RidePoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(points[Math.floor(i * step)]);
  }
  const last = points[points.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

export interface RouteThumbnail {
  /** SVG `points` attribute value for a <polyline>, normalized to fit
   * [padding, size - padding] on both axes. */
  polyline: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
}

/** Reduces a ride's GPS points to a tiny normalized route shape, for a
 * sparkline-style thumbnail. Uses an equirectangular approximation
 * (longitude scaled by cos(latitude)) — accurate enough at thumbnail
 * scale, not meant for real navigation. */
export function buildRouteThumbnail(
  points: RidePoint[],
  size: number,
  padding: number,
  maxPoints = MAX_THUMBNAIL_POINTS
): RouteThumbnail | null {
  if (points.length < 2) return null;
  const sampled = downsample(points, maxPoints);

  const avgLat = sampled.reduce((sum, p) => sum + p.lat, 0) / sampled.length;
  const lonScale = Math.cos((avgLat * Math.PI) / 180);
  const projected = sampled.map((p) => ({ x: p.lon * lonScale, y: p.lat }));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of projected) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const span = Math.max(spanX, spanY);
  const usable = size - padding * 2;

  // Center whichever axis is shorter than the square bounding box so the
  // route shape doesn't stretch to fill a non-square aspect.
  const offsetX = padding + (usable - (spanX / span) * usable) / 2;
  const offsetY = padding + (usable - (spanY / span) * usable) / 2;

  const toSvg = (p: { x: number; y: number }) => ({
    x: offsetX + ((p.x - minX) / span) * usable,
    // Flip Y: latitude increases northward, SVG y increases downward.
    y: offsetY + ((maxY - p.y) / span) * usable,
  });

  const svgPoints = projected.map(toSvg);

  return {
    polyline: svgPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    start: svgPoints[0],
    end: svgPoints[svgPoints.length - 1],
  };
}
