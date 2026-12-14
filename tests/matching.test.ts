import assert from "node:assert/strict";
import { test } from "node:test";
import { matchScore, matchThreshold, maxMatchKm } from "../src/lib/matching";

const stranger = { distanceKm: 3, purchases: 0, purchasesOfCategory: 0, boughtFromSeller: false, msLeft: 10 * 3_600_000 };

test("closeness alone is enough only when very close", () => {
  assert.ok(matchScore({ ...stranger, distanceKm: 0.8 }).score >= matchThreshold);
  assert.ok(matchScore(stranger).score < matchThreshold);
});

test("what it usually buys and urgency lift a farther buyer", () => {
  const regular = matchScore({ ...stranger, purchases: 4, purchasesOfCategory: 3, msLeft: 3_600_000 });
  assert.ok(regular.score >= matchThreshold);
  assert.deepEqual(regular.reasons, ["often", "urgent"]);
});

test("too far is never a match", () => {
  const far = matchScore({ distanceKm: maxMatchKm + 1, purchases: 5, purchasesOfCategory: 5, boughtFromSeller: true, msLeft: 0 });
  assert.deepEqual(far, { score: 0, reasons: [] });
});

test("its kind of kitchen counts before any purchase, inside the chosen radius", () => {
  const suited = matchScore({ ...stranger, suitsType: true });
  assert.ok(suited.score >= matchThreshold);
  assert.deepEqual(suited.reasons, ["kind"]);
  assert.equal(matchScore({ ...stranger, suitsType: true, radiusKm: 1 }).score, 0);
});
