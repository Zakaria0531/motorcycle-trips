import assert from "node:assert/strict";
import { test } from "node:test";
import { copyGuestRides, nameForCopy } from "../lib/copyGuestRides";
import type { StoredRide } from "../lib/storage";
import type { RideEntry } from "../lib/types";

function guest(id: string, extra: Partial<StoredRide> = {}): StoredRide {
  return {
    id,
    uniqueId: id,
    slug: `ride-${id}`,
    name: "",
    fileName: "ride",
    customName: null,
    savedAt: 0,
    ride: { points: [], metadata: { recordingEpochMs: Number(id) } } as unknown as StoredRide["ride"],
    ...extra,
  };
}

const cloudCopy = (of: StoredRide, epoch: number, customName: string | null = null) =>
  ({
    slug: of.slug,
    customName,
    ride: { points: [], metadata: { recordingEpochMs: epoch } },
  }) as unknown as RideEntry;

/** A browser holding `rides`, and an account that records what it's sent. */
function setup(rides: StoredRide[], onSave: (g: StoredRide) => void = () => {}) {
  const browser = new Map(rides.map((r) => [r.id, r]));
  const saved: { id: string; slug: string; name: string | null }[] = [];
  return {
    browser,
    saved,
    ids: rides.map((r) => r.id),
    steps: {
      read: (id: string) => browser.get(id) ?? null,
      save: async (g: StoredRide, slug: string) => {
        await Promise.resolve();
        assert.ok(browser.has(g.id), "deleted before it was saved");
        onSave(g);
        saved.push({ id: g.id, slug, name: g.customName });
      },
      release: (id: string) => void browser.delete(id),
    },
  };
}

test("every ride is saved first and then deleted from the browser", async () => {
  const s = setup([guest("1"), guest("2")]);
  await copyGuestRides(s.ids, [], s.steps);
  assert.deepEqual(s.saved.map((r) => r.slug), ["ride-1", "ride-2"]);
  assert.equal(s.browser.size, 0);
});

test("a failed save keeps that ride and everything after it", async () => {
  const s = setup([guest("1"), guest("2"), guest("3")], (g) => {
    if (g.id === "2") throw new Error("offline");
  });
  await assert.rejects(copyGuestRides(s.ids, [], s.steps), /offline/);
  assert.deepEqual([...s.browser.keys()], ["2", "3"]);
});

test("a ride renamed during the save keeps its new name", async () => {
  const s = setup([guest("1")], (g) => {
    if (!g.customName) s.browser.set("1", { ...g, customName: "New name" });
  });
  await copyGuestRides(s.ids, [], s.steps);
  assert.equal(s.saved.at(-1)?.name, "New name");
  assert.equal(s.browser.size, 0);
});

test("a ride deleted in another window is not brought back", async () => {
  const s = setup([guest("1"), guest("2")]);
  s.browser.delete("1");
  await copyGuestRides(s.ids, [], s.steps);
  assert.deepEqual(s.saved.map((r) => r.id), ["2"]);
});

test("a copy that already arrived is left alone, unless only the original has a name", async () => {
  const known = setup([guest("1")]);
  await copyGuestRides(known.ids, [cloudCopy(guest("1"), 1, "Renamed online")], known.steps);
  assert.deepEqual(known.saved, []);
  assert.equal(known.browser.size, 0);

  const named = setup([guest("1", { customName: "Mine" })]);
  await copyGuestRides(named.ids, [cloudCopy(guest("1"), 1)], named.steps);
  assert.deepEqual(named.saved, [{ id: "1", slug: "ride-1", name: "Mine" }]);
});

test("another ride's slug is not reused", async () => {
  const s = setup([guest("1")]);
  await copyGuestRides(s.ids, [cloudCopy(guest("1"), 999)], s.steps);
  assert.notEqual(s.saved[0].slug, "ride-1");
});

test("the name someone gave a ride goes along", () => {
  assert.equal(nameForCopy(guest("1", { customName: "Sunday loop" })), "Sunday loop");
  assert.equal(nameForCopy(guest("1")), null);
  assert.equal(nameForCopy(guest("1", { fileName: null, name: "1 May — iPhone" })), "1 May — iPhone");
});
