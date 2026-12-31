import assert from "node:assert/strict";
import { test } from "node:test";
import { coarseCoordinate } from "../lib/coarseLocation";

test("a start point is rounded to about a kilometre", () => {
  assert.equal(coarseCoordinate(52.370216), 52.37);
  assert.equal(coarseCoordinate(4.895168), 4.9);
  assert.equal(coarseCoordinate(-33.856784), -33.86);
  assert.equal(coarseCoordinate(0), 0);
});
