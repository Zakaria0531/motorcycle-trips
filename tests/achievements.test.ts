import assert from "node:assert/strict";
import { test } from "node:test";
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from "@/lib/achievements";
import { computeRideFeats } from "@/lib/rideFeats";
import type { RideEntry, RidePoint, RideWeather } from "@/lib/types";
import en from "@/messages/en.json";

const point = (t: number, rollSmooth = 0, more: Partial<RidePoint> = {}): RidePoint => ({
  lat: 52, lon: 4, t, speedKmh: 60, rollSmooth, pitchDeg: 0, peakAccel: 9.8, moving: true, bearing: 0, ...more,
});
const ride = (
  points: RidePoint[],
  { at = null, km = 0, zone = "Europe/Amsterdam", weather = null }: { at?: string | null; km?: number; zone?: string; weather?: Partial<RideWeather> | null } = {}
) =>
  ({
    ride: {
      points,
      totalDistanceKm: km,
      metadata: { deviceName: null, recordingEpochMs: at ? Date.parse(at) : null, recordingTimezone: zone },
    },
    weather,
  }) as RideEntry;
const started = (...times: string[]) => computeRideFeats(times.map((at) => ride([], { at })));

test("without rides nothing is reached", () => {
  for (const value of Object.values(computeRideFeats([]))) assert.equal(Number(value), 0);
});

test("a stop ends a non-stop stretch, a blip doesn't", () => {
  const stretch = (stopped: (t: number) => boolean) =>
    computeRideFeats([ride(Array.from({ length: 1201 }, (_, t) => point(t, 0, { moving: !stopped(t) })))]).longestNonStopMin;
  assert.equal(stretch((t) => t === 600), 20);
  assert.equal(stretch((t) => t >= 600 && t < 660), 599 / 60);
  // A hole in the recording: too long to tell, standing still, or a tunnel.
  const hole = (sec: number, lat: number) =>
    computeRideFeats([ride([point(0), point(3), point(3 + sec, 0, { lat }), point(6 + sec, 0, { lat })])]).longestNonStopMin * 60;
  assert.equal(hole(600, 52.1), 3);
  assert.equal(hole(45, 52.0001), 3);
  assert.equal(hole(45, 52.009), 51);
  // A recorded stop counts, even if the bike rolled on a little.
  const rolled = [point(0), point(3), point(7, 0, { moving: false }), point(8, 0, { lat: 52.0002 }), point(10, 0, { lat: 52.0004 })];
  assert.equal(computeRideFeats([ride(rolled)]).longestNonStopMin * 60, 3);
});

test("corners need a clear lean and end when upright or on the other side", () => {
  const corners = (...rolls: number[]) => computeRideFeats([ride(rolls.map((r, t) => point(t, r)))]).mostCorners;
  assert.equal(corners(0, 14, 0, -14, 0), 0);
  assert.equal(corners(0, 20, 12, 20, 0), 1);
  assert.equal(corners(0, 20, 5, 20, 0), 2);
  assert.equal(corners(0, 20, -20, 20, 0), 3);
});

test("both sides count within one ride, a flip-flop only within 3 seconds", () => {
  const both = computeRideFeats([ride([point(0, 40), point(10, -32)])]);
  assert.equal(both.bothSidesDeg, 32);
  assert.equal(both.flipFlopDeg, 0);
  assert.equal(computeRideFeats([ride([point(0, 40), point(3, -27)])]).flipFlopDeg, 27);
  assert.equal(computeRideFeats([ride([point(0, 40)]), ride([point(0, -40)])]).bothSidesDeg, 0);
  // Putting the bike on its stand isn't leaning.
  assert.equal(computeRideFeats([ride([point(0, 40), point(1, -40, { moving: false })])]).bothSidesDeg, 0);
});

test("the clock of the ride's own time zone counts", () => {
  // 04:30 UTC is 06:30 in Amsterdam in summer, and 13:30 in Tokyo.
  assert.equal(started("2026-07-01T04:30:00Z").earlyRide, true);
  assert.equal(computeRideFeats([ride([], { at: "2026-07-01T04:30:00Z", zone: "Asia/Tokyo" })]).earlyRide, false);
  assert.equal(started("2026-07-01T05:00:00Z").earlyRide, false);
  const night = started("2026-07-01T23:30:00Z");
  assert.deepEqual([night.nightRide, night.earlyRide], [true, false]);
});

test("weekends, weeks in a row and seasons", () => {
  // 4 and 5 July 2026 are a Saturday and a Sunday.
  assert.equal(started("2026-07-04T10:00:00Z", "2026-07-05T10:00:00Z").weekendDays, 2);
  assert.equal(started("2026-07-05T10:00:00Z", "2026-07-11T10:00:00Z").weekendDays, 1);
  // Sunday and Monday are in different weeks; the year change doesn't matter.
  assert.equal(started("2026-12-27T10:00:00Z", "2026-12-28T10:00:00Z", "2027-01-08T10:00:00Z").weeksInARow, 3);
  assert.equal(started("2026-07-01T10:00:00Z", "2026-07-15T10:00:00Z").weeksInARow, 1);
  assert.equal(started("2026-12-01T10:00:00Z", "2027-02-01T10:00:00Z", "2026-03-01T10:00:00Z").seasons, 2);
});

test("distance from the start and round trips", () => {
  const away = [point(0), point(1, 0, { lat: 53 }), point(2)];
  const loop = computeRideFeats([ride(away, { km: 222 })]);
  assert.ok(Math.abs(loop.farthestFromStartKm - 111) < 1);
  assert.equal(loop.longestLoopKm, 222);
  assert.equal(computeRideFeats([ride(away.slice(0, 2), { km: 111 })]).longestLoopKm, 0);
});

test("weather may be missing", () => {
  const feats = computeRideFeats([ride([]), ride([], { weather: { temperature: 31, windSpeed: null } })]);
  assert.deepEqual([feats.hottestC, feats.strongestWindKmh], [31, 0]);
});

test("every achievement has its own text and a visible category", () => {
  const { items, progress, categories } = en.insights.achievements;
  assert.deepEqual(ACHIEVEMENTS.map((a) => a.id).sort(), Object.keys(items).sort());
  for (const a of ACHIEVEMENTS) assert.ok((a.progress ?? a.category) in progress, a.id);
  assert.deepEqual([...ACHIEVEMENT_CATEGORIES].sort(), Object.keys(categories).sort());
  assert.deepEqual([...new Set(ACHIEVEMENTS.map((a) => a.category))].sort(), [...ACHIEVEMENT_CATEGORIES].sort());
});
