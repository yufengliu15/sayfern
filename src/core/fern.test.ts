import assert from "node:assert/strict";
import { test } from "node:test";
import { FROND_LEAVES, PLANT_LEAVES, fernShape } from "../shared/fern";

test("fern shape: one leaf per pattern, a bud for the next, full plants counted", () => {
  const empty = fernShape(0);
  assert.equal(empty.leaves.length, 0);
  assert.equal(empty.stems.length, 1, "a sprout");
  assert.ok(empty.bud);

  const some = fernShape(FROND_LEAVES + 3, 2);
  assert.equal(some.leaves.length, FROND_LEAVES + 3);
  assert.equal(some.stems.length, 2);
  assert.equal(some.leaves.filter((l) => l.fresh).length, 2, "the newest leaves are marked");
  assert.ok(some.leaves[some.leaves.length - 1].fresh);

  const full = fernShape(PLANT_LEAVES);
  assert.equal(full.leaves.length, PLANT_LEAVES, "a plant that is exactly full is shown full");
  assert.equal(full.fullPlants, 0);
  assert.equal(full.bud, undefined);

  const next = fernShape(PLANT_LEAVES + 1);
  assert.equal(next.fullPlants, 1);
  assert.equal(next.leaves.length, 1);
  for (const l of next.leaves) assert.doesNotMatch(l.d, /NaN/);
});
