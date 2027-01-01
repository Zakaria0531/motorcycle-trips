import type { Feature, FeatureCollection, LineString } from "geojson";
import { colorForFraction, routeColorForId } from "./colorScale";
import type { RideEntry, RidePoint } from "./types";

export type ColorMode = "speed" | "lean";

/** What the replay can do with either version of the ride map. */
export interface RideMapHandle {
  setMarker: (lat: number, lon: number, bearingDeg: number, leanDeg: number) => void;
  /** Called every frame while the map follows the bike. */
  panTo: (lat: number, lon: number) => void;
}

export interface RouteSegment {
  /** Index of the ride point the segment starts at. */
  index: number;
  color: string;
}

/** The ride as one short line per pair of points, each in its own colour. */
export function routeSegments(
  points: RidePoint[],
  colorMode: ColorMode
): FeatureCollection<LineString, RouteSegment> {
  const valueOf = (p: RidePoint) => (colorMode === "speed" ? p.speedKmh : Math.abs(p.rollSmooth));
  let max = 1;
  for (const p of points) max = Math.max(max, valueOf(p));

  const features = points.slice(0, -1).map((p, index): Feature<LineString, RouteSegment> => {
    const next = points[index + 1];
    return {
      type: "Feature",
      id: index,
      properties: { index, color: colorForFraction(valueOf(p) / max) },
      geometry: {
        type: "LineString",
        coordinates: [
          [p.lon, p.lat],
          [next.lon, next.lat],
        ],
      },
    };
  });
  return { type: "FeatureCollection", features };
}

export interface RideLine {
  id: string;
  slug: string;
  color: string;
  label: string;
}

/** Every ride as one line in its own colour, for the map with all rides. */
export function rideLines(
  rides: RideEntry[],
  labelOf: (ride: RideEntry) => string
): FeatureCollection<LineString, RideLine> {
  const features = rides
    .filter((r) => r.ride.points.length >= 2)
    .map((r): Feature<LineString, RideLine> => ({
      type: "Feature",
      properties: { id: r.id, slug: r.slug, color: routeColorForId(r.id), label: labelOf(r) },
      geometry: { type: "LineString", coordinates: r.ride.points.map((p) => [p.lon, p.lat]) },
    }));
  return { type: "FeatureCollection", features };
}

/** MapLibre leaves out lines shorter than its tolerance. Seen from afar that's
 * every segment of a slow stretch, so the ride would show gaps. */
export const ROUTE_TOLERANCE = 0;

/** [west, south, east, north], or null without points. */
export function routeBounds(points: RidePoint[]): [number, number, number, number] | null {
  if (points.length === 0) return null;
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { lat, lon } of points) {
    box[0] = Math.min(box[0], lon);
    box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lon);
    box[3] = Math.max(box[3], lat);
  }
  return box;
}

const FOLLOW_TIME_CONSTANT_MS = 180;

/** Which part of the distance to the bike the camera covers in one frame. The
 * same after one long frame as after several short ones, so the map moves
 * equally fast on every screen. */
export function followShare(elapsedMs: number): number {
  return 1 - Math.exp(-Math.max(0, elapsedMs) / FOLLOW_TIME_CONSTANT_MS);
}
