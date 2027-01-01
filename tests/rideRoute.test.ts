import assert from "node:assert/strict";
import { test } from "node:test";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { GeoJSONVT } from "@maplibre/geojson-vt";
import { rideMapStyle } from "../lib/mapStyle";
import { followShare, rideLines, ROUTE_TOLERANCE, routeBounds, routeSegments } from "../lib/rideRoute";
import type { RideEntry, RidePoint } from "../lib/types";

const point = (lat: number, lon: number, speedKmh: number, rollSmooth: number) =>
  ({ lat, lon, speedKmh, rollSmooth }) as RidePoint;

const RIDE = [point(52, 4, 0, -40), point(52.1, 4.2, 100, 0), point(51.9, 4.1, 50, 0)];

test("each pair of points becomes one segment, in lon/lat order", () => {
  const { features } = routeSegments(RIDE, "speed");
  assert.equal(features.length, 2);
  assert.deepEqual(features[0].geometry.coordinates, [[4, 52], [4.2, 52.1]]);
  assert.deepEqual(features.map((f) => f.properties.index), [0, 1]);
});

test("speed and lean colour the same ride differently", () => {
  const speed = routeSegments(RIDE, "speed").features.map((f) => f.properties.color);
  const lean = routeSegments(RIDE, "lean").features.map((f) => f.properties.color);
  // Standing still while leaning left the most.
  assert.notEqual(speed[0], lean[0]);
  assert.equal(speed[1], lean[0]);
});

test("rides without a line don't break the map", () => {
  assert.deepEqual(routeSegments([], "speed").features, []);
  assert.deepEqual(routeSegments([RIDE[0]], "lean").features, []);
  assert.equal(routeBounds([]), null);
});

test("the map with all rides skips rides without a line", () => {
  const entry = (id: string, points: RidePoint[]) => ({ id, slug: `s-${id}`, ride: { points } }) as RideEntry;
  const { features } = rideLines([entry("a", RIDE), entry("b", [RIDE[0]])], (r) => `Ride ${r.id}`);
  assert.equal(features.length, 1);
  assert.deepEqual(features[0].geometry.coordinates[1], [4.2, 52.1]);
  assert.equal(features[0].properties.slug, "s-a");
  assert.equal(features[0].properties.label, "Ride a");
});

test("bounds hold every point", () => {
  assert.deepEqual(routeBounds(RIDE), [4, 51.9, 4.2, 52.1]);
});

test("a slow ride has no gaps when zoomed far out", () => {
  // 50 km/h with a fix every second, heading north.
  const slow = Array.from({ length: 200 }, (_, i) => point(52 + i * 0.000125, 4.9, 50, 0));
  const scale = 8192 / 512;
  const index = new GeoJSONVT(routeSegments(slow, "speed"), {
    maxZoom: 18,
    extent: 8192,
    buffer: 128 * scale,
    tolerance: ROUTE_TOLERANCE * scale,
  });
  const z = 9;
  const n = 2 ** z;
  const lat = (52 * Math.PI) / 180;
  const x = Math.floor(((4.9 + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * n);
  const shown = new Set<unknown>();
  for (const dy of [-1, 0]) {
    for (const f of index.getTile(z, x, y + dy)?.features ?? []) shown.add(f.id);
  }
  assert.equal(shown.size, slow.length - 1);
});

test("following covers the same distance at any frame rate", () => {
  let left = 1;
  for (let i = 0; i < 10; i++) left *= 1 - followShare(10);
  assert.ok(Math.abs(left - (1 - followShare(100))) < 1e-9);
  assert.equal(followShare(-5), 0);
});

test("the map style is valid", () => {
  for (const locale of ["nl", "en"]) assert.deepEqual(validateStyleMin(rideMapStyle(locale)), []);
});
