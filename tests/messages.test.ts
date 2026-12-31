import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../messages/en.json";
import nl from "../messages/nl.json";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

test("English and Dutch have exactly the same messages", () => {
  assert.deepEqual(keys(nl).sort(), keys(en).sort());
});
