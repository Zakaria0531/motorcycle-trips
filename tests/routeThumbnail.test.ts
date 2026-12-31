import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRouteThumbnail } from "../lib/routeThumbnail";
import type { RidePoint } from "../lib/types";

const at = (lat: number, lon: number) => ({ lat, lon }) as RidePoint;

function bounds(points: RidePoint[]) {
  const route = buildRouteThumbnail(points, 200, 20);
  assert.ok(route);
  const xy = route.polyline.split(" ").map((p) => p.split(",").map(Number));
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

test("a wide route is centred and stays inside the padding", () => {
  assert.deepEqual(bounds([at(0, 0), at(0.25, 0.5), at(0, 1)]), [20, 180, 80, 120]);
});

test("a tall route is centred and stays inside the padding", () => {
  const [minX, maxX, minY, maxY] = bounds([at(-0.5, 0), at(0, 0.25), at(0.5, 0)]);
  assert.deepEqual([minX, maxX, minY, maxY], [80, 120, 20, 180]);
});
