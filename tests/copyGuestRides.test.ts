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

const cloudCopy = (of: StoredRide, epoch: number) =>
  ({ slug: of.slug, ride: { points: [], metadata: { recordingEpochMs: epoch } } }) as unknown as RideEntry;

test("a ride is only released after it has been saved", async () => {
  const log: string[] = [];
  await copyGuestRides(
    [guest("1"), guest("2")],
    [],
    async (g) => {
      await Promise.resolve();
      log.push(`saved ${g.id}`);
    },
    (g) => log.push(`released ${g.id}`)
  );
  assert.deepEqual(log, ["saved 1", "released 1", "saved 2", "released 2"]);
});

test("a failed save keeps that ride and everything after it", async () => {
  const released: string[] = [];
  await assert.rejects(
    copyGuestRides(
      [guest("1"), guest("2"), guest("3")],
      [],
      async (g) => {
        if (g.id === "2") throw new Error("offline");
      },
      (g) => released.push(g.id)
    ),
    /offline/
  );
  assert.deepEqual(released, ["1"]);
});

test("a copy that already arrived is reused, another ride's slug is not", async () => {
  const ride = guest("1");
  const slugs: string[] = [];
  const save = async (_: StoredRide, slug: string) => void slugs.push(slug);
  await copyGuestRides([ride], [cloudCopy(ride, 1)], save, () => {});
  await copyGuestRides([ride], [cloudCopy(ride, 999)], save, () => {});
  assert.equal(slugs[0], ride.slug);
  assert.notEqual(slugs[1], ride.slug);
});

test("the name someone gave a ride goes along", () => {
  assert.equal(nameForCopy(guest("1", { customName: "Sunday loop" })), "Sunday loop");
  assert.equal(nameForCopy(guest("1")), null);
  assert.equal(nameForCopy(guest("1", { fileName: null, name: "1 May — iPhone" })), "1 May — iPhone");
});
