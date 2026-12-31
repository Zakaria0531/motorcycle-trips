import assert from "node:assert/strict";
import { test } from "node:test";
import { colorForFraction } from "../lib/colorScale";
import { formatPlate } from "../lib/plate";
import { buildSpeedProfile } from "../lib/speedProfile";
import type { RidePoint } from "../lib/types";

test("Dutch plates get their dashes", () => {
  assert.equal(formatPlate("mb1234"), "MB-12-34");
  assert.equal(formatPlate("12-ab-cd"), "12-AB-CD");
  assert.equal(formatPlate("12ABC3"), "12-ABC-3");
  assert.equal(formatPlate("1abc23"), "1-ABC-23");
  assert.equal(formatPlate("AB123C"), "AB-123-C");
  assert.equal(formatPlate(formatPlate("MB1234")), "MB-12-34");
});

test("a plate of unknown length is only cleaned up", () => {
  assert.equal(formatPlate(" b-mw 12345 "), "BMW12345");
  assert.equal(formatPlate(""), "");
});

test("the colour ramp runs from slow blue to tail-light red and clamps", () => {
  assert.equal(colorForFraction(0), "rgb(79, 163, 189)");
  assert.equal(colorForFraction(1), "rgb(255, 84, 54)");
  assert.equal(colorForFraction(-3), colorForFraction(0));
  assert.equal(colorForFraction(9), colorForFraction(1));
});

const ride = (speeds: Array<[number, number]>): RidePoint[] =>
  speeds.map(([t, speedKmh]) => ({
    lat: 0,
    lon: 0,
    t,
    speedKmh,
    rollSmooth: -speedKmh,
    pitchDeg: 0,
    peakAccel: 0,
    moving: true,
    bearing: 0,
  }));

const heights = (area: string) => [...area.matchAll(/L([\d.]+),([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

test("the speed profile is spaced by time, not by fix", () => {
  // Ten quick fixes in the first second, then one at t = 10: the peak at
  // t = 5 would drift left if bins followed the fixes.
  const points = ride([[0, 0], [0.2, 0], [0.4, 0], [0.6, 0], [0.8, 0], [5, 100], [10, 0]]);
  const profile = buildSpeedProfile(points, "speed", 10);
  assert.ok(profile);
  const peak = heights(profile.area).reduce((a, b) => (b[1] < a[1] ? b : a));
  assert.equal(peak[0], 500);
});

test("lean counts the same to both sides, and an empty span has no profile", () => {
  const points = ride([[0, 10], [10, 50]]);
  assert.equal(buildSpeedProfile(points, "lean", 4)?.area, buildSpeedProfile(points, "speed", 4)?.area);
  assert.equal(buildSpeedProfile(ride([[3, 1], [3, 2]]), "speed"), null);
  assert.equal(buildSpeedProfile([], "speed"), null);
});
