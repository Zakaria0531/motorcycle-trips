import demoRideData from "./demo-ride.json";
import type { CleanedRide } from "./types";

// The homepage hero's route illustration is intentionally decoupled from
// any visitor's own data — it must render identically for every visitor,
// signed in or not, regardless of how many rides (if any) they have
// saved. This is a single fixed demo ride bundled as a static asset
// (generated once, not fetched from Supabase/localStorage at runtime;
// see lib/demo-ride.json), imported directly like any other repo asset.
export const DEMO_RIDE = demoRideData as CleanedRide;

// The hero SVG's own coordinate space (matches the viewBox both
// RouteHero and HeroRouteBackground already render at).
const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 260;
const PADDING = 24;

export interface ProjectedRoutePoint {
  x: number;
  y: number;
  speedKmh: number;
}

/** Projects the ride's lat/lon points into the hero SVG's viewBox,
 * preserving the route's actual shape (uniform scale, no stretching) and
 * orientation (north stays up). Longitude is corrected by cos(latitude)
 * so the projection isn't skewed east-west — negligible over a route
 * this short, but free to do correctly. */
function projectToViewBox(points: CleanedRide["points"]): ProjectedRoutePoint[] {
  const lat0 = points[0].lat;
  const lon0 = points[0].lon;
  const cosLat0 = Math.cos((lat0 * Math.PI) / 180);

  const local = points.map((p) => ({
    // SVG y grows downward; negating keeps north (higher lat) at the top.
    x: (p.lon - lon0) * cosLat0,
    y: -(p.lat - lat0),
    speedKmh: p.speedKmh,
  }));

  const xs = local.map((p) => p.x);
  const ys = local.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const bboxWidth = maxX - minX || 1;
  const bboxHeight = maxY - minY || 1;

  const usableWidth = VIEW_WIDTH - PADDING * 2;
  const usableHeight = VIEW_HEIGHT - PADDING * 2;
  const scale = Math.min(usableWidth / bboxWidth, usableHeight / bboxHeight);

  const offsetX = PADDING + (usableWidth - bboxWidth * scale) / 2;
  const offsetY = PADDING + (usableHeight - bboxHeight * scale) / 2;

  return local.map((p) => ({
    x: offsetX + (p.x - minX) * scale,
    y: offsetY + (p.y - minY) * scale,
    speedKmh: p.speedKmh,
  }));
}

export const DEMO_ROUTE_POINTS = projectToViewBox(DEMO_RIDE.points);

// Straight segments between consecutive projected points — with 200+
// points sampled from a smoothly-curving route, this reads as a smooth
// line at illustration scale without needing spline fitting.
export const DEMO_ROUTE_PATH = DEMO_ROUTE_POINTS.map(
  (p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`
).join(" ");

export const DEMO_ROUTE_START = DEMO_ROUTE_POINTS[0];
export const DEMO_ROUTE_END = DEMO_ROUTE_POINTS[DEMO_ROUTE_POINTS.length - 1];

// Exact length of the path above (straight segments, so a Euclidean sum
// is exact, not an approximation) — drives the draw-in animation's
// stroke-dasharray/dashoffset, replacing the old hand-tuned constant
// that was only ever calibrated for the previous hardcoded path.
export const DEMO_ROUTE_LENGTH = DEMO_ROUTE_POINTS.reduce((sum, p, i) => {
  if (i === 0) return sum;
  const prev = DEMO_ROUTE_POINTS[i - 1];
  return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
}, 0);
