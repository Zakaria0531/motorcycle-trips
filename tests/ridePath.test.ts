import assert from "node:assert/strict";
import { test } from "node:test";
import { METRES_PER_UNIT, buildRidePath } from "../lib/scene/ridePath";
import type { RidePoint } from "../lib/types";

const METRE = 1 / 111_195; // degrees of latitude

function fix(t: number, northMetres: number, extra: Partial<RidePoint> = {}): RidePoint {
  return {
    lat: 52 + northMetres * METRE,
    lon: 4,
    t,
    speedKmh: 36,
    rollSmooth: 0,
    pitchDeg: 0,
    peakAccel: 9.8,
    moving: true,
    bearing: 0,
    ...extra,
  };
}

const close = (actual: number, expected: number, tolerance = 0.05) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);

test("needs two distinct positions", () => {
  assert.equal(buildRidePath([]), null);
  assert.equal(buildRidePath([fix(0, 0)]), null);
  assert.equal(buildRidePath([fix(0, 0), fix(1, 0), fix(2, 0)]), null);
});

test("a straight ride north has the right length and direction", () => {
  const path = buildRidePath([fix(0, 0), fix(10, 100), fix(20, 200)]);
  assert.ok(path);
  close(path.length, 200 / METRES_PER_UNIT);
  close(path.radius, 100 / METRES_PER_UNIT);
  const state = path.atTime(5);
  close(state.s, 50 / METRES_PER_UNIT);
  close(state.dirX, 0);
  close(state.dirZ, -1);
});

test("standing still keeps the bike in place while time passes", () => {
  const path = buildRidePath([fix(0, 0), fix(10, 100), fix(40, 100, { speedKmh: 0 }), fix(50, 200)]);
  assert.ok(path);
  const before = path.atTime(11);
  const after = path.atTime(39);
  close(before.s, after.s, 1e-6);
  close(before.z, after.z, 1e-6);
  close(after.speedKmh, 0, 2);
});

test("time is clamped to the ride", () => {
  const path = buildRidePath([fix(5, 0), fix(15, 100)]);
  assert.ok(path);
  assert.equal(path.atTime(-100).s, 0);
  assert.equal(path.atTime(-100).t, 5);
  close(path.atTime(1000).s, path.length, 1e-6);
});

test("distance and time agree with each other", () => {
  const path = buildRidePath([fix(0, 0), fix(4, 60), fix(20, 100), fix(26, 220)]);
  assert.ok(path);
  for (const s of [0, 5, 20, 40, path.length]) {
    close(path.atTime(path.atDistance(s).t).s, s, 0.01);
  }
});

test("speed and lean are interpolated and their maxima kept", () => {
  const path = buildRidePath([
    fix(0, 0, { speedKmh: 20, rollSmooth: -30 }),
    fix(10, 100, { speedKmh: 60, rollSmooth: 10 }),
  ]);
  assert.ok(path);
  close(path.atTime(5).speedKmh, 40);
  close(path.atTime(5).lean, -10);
  assert.equal(path.maxSpeed, 60);
  assert.equal(path.maxLean, 30);
});

test("every number stays finite with duplicate timestamps", () => {
  const path = buildRidePath([fix(0, 0), fix(3, 50), fix(3, 60), fix(9, 120)]);
  assert.ok(path);
  for (let t = -1; t < 11; t += 0.25) {
    for (const value of Object.values(path.atTime(t))) assert.ok(Number.isFinite(value));
  }
});

test("a long GPS gap doesn't make the road double back", () => {
  // 14 m/s, with a minute missing in the middle, as in a tunnel.
  const times = [...Array(20).keys(), ...Array.from({ length: 20 }, (_, i) => 79 + i)];
  const path = buildRidePath(times.map((t) => fix(t, t * 14)));
  assert.ok(path);
  close(path.length, (98 * 14) / METRES_PER_UNIT, 0.1);
  for (let i = 1; i < path.count; i++) {
    assert.ok(path.z[i] <= path.z[i - 1] + 1e-3, `the road turns back at sample ${i}`);
  }
});
