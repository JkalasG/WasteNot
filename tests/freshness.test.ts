import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { decideFreshness, defaultFreshnessSettings, toProbabilities, type FreshnessSettings } from "../src/lib/freshness";
import { classifyPhoto } from "../src/lib/freshness-model";
import { parseFreshnessForm } from "../src/lib/freshness-settings";
import { matchScore } from "../src/lib/matching";
import { currentPrice, priceLevel } from "../src/lib/pricing";

const on: FreshnessSettings = { blockSpoiled: true, blockThreshold: 0.9, urgency: true };
const scores = (FRESH: number, AGING: number, SPOILED: number) => ({ FRESH, AGING, SPOILED });

test("everything is off until the administrator turns it on", () => {
  const verdict = decideFreshness(scores(0, 0, 1), defaultFreshnessSettings);
  assert.deepEqual(verdict, { freshness: "SPOILED", score: 1, block: false, urgencyBoost: 0 });
});

test("spoiled food is blocked only when the model is sure enough", () => {
  assert.equal(decideFreshness(scores(0.05, 0.03, 0.92), on).block, true);
  assert.equal(decideFreshness(scores(0.1, 0.05, 0.85), on).block, false);
  assert.equal(decideFreshness(scores(0.05, 0.03, 0.92), { ...on, blockSpoiled: false }).block, false);
});

test("urgency grows with the damage, and a blocked lot has none to give", () => {
  assert.equal(decideFreshness(scores(0.9, 0.05, 0.05), on).urgencyBoost, 0);
  assert.equal(decideFreshness(scores(0.2, 0.7, 0.1), on).urgencyBoost, 1);
  assert.equal(decideFreshness(scores(0.1, 0.1, 0.8), on).urgencyBoost, 2);
  assert.equal(decideFreshness(scores(0.2, 0.7, 0.1), { ...on, urgency: false }).urgencyBoost, 0);
  assert.equal(decideFreshness(scores(0, 0.02, 0.98), on).urgencyBoost, 0);
});

test("raw outputs become probabilities, and probabilities stay as they are", () => {
  assert.deepEqual(toProbabilities([0.2, 0.3, 0.5]), [0.2, 0.3, 0.5]);
  const [a, b, c] = toProbabilities([2, 1, -3]);
  assert.ok(a! > b! && b! > c!);
  assert.ok(Math.abs(a! + b! + c! - 1) < 1e-9);
});

test("the administrator's form is read as a percentage between the limits", () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  assert.deepEqual(parseFreshnessForm(form({ blockSpoiled: "on", blockThreshold: "85" })), {
    blockSpoiled: true,
    blockThreshold: 0.85,
    urgency: false,
  });
  assert.equal(parseFreshnessForm(form({ blockThreshold: "20" })), null);
  assert.equal(parseFreshnessForm(form({ blockThreshold: "100" })), null);
  assert.equal(parseFreshnessForm(form({ blockThreshold: "abc" })), null);
});

test("an ageing lot is as urgent as one with less time left", () => {
  const published = new Date("2026-01-01T08:00:00Z");
  const end = new Date("2026-01-01T18:00:00Z");
  const early = new Date("2026-01-01T09:00:00Z");
  assert.equal(priceLevel(published, end, early), "NORMAL");
  assert.equal(priceLevel(published, end, early, 1), "FLASH");
  assert.equal(priceLevel(published, end, early, 2), "LAST_HOUR");
  assert.equal(priceLevel(published, end, early, 9), "LAST_HOUR");

  const auto = { mode: "AUTO" as const, basePrice: 10, minPrice: 4, publishedAt: published, pickupEnd: end, currency: "USD" };
  assert.equal(currentPrice(auto, early), 10);
  assert.equal(currentPrice({ ...auto, urgencyBoost: 1 }, early), 7);
  assert.equal(currentPrice({ ...auto, urgencyBoost: 2 }, early), 4);
});

test("a ripe lot is worth telling buyers about, with its own reason", () => {
  const input = { distanceKm: 2, purchases: 0, purchasesOfCategory: 0, boughtFromSeller: false, msLeft: 9 * 3_600_000 };
  const calm = matchScore(input);
  const ripe = matchScore({ ...input, ripe: true });
  assert.ok(ripe.score > calm.score);
  assert.ok(ripe.reasons.includes("ripe") && !calm.reasons.includes("ripe"));
});

test("the test model runs end to end: a bright photo reads fresher than a dark one", async () => {
  const photo = (grey: number) =>
    sharp({ create: { width: 300, height: 200, channels: 3, background: { r: grey, g: grey, b: grey } } }).jpeg().toBuffer();

  const bright = await classifyPhoto(await photo(240));
  const dark = await classifyPhoto(await photo(15));
  assert.ok(bright.scores.FRESH > dark.scores.FRESH);
  assert.ok(dark.scores.SPOILED > bright.scores.SPOILED);
  assert.ok(Math.abs(Object.values(bright.scores).reduce((a, b) => a + b, 0) - 1) < 1e-5);
});

test("something that is not a picture is an error, not a reading", async () => {
  await assert.rejects(classifyPhoto(new TextEncoder().encode("not an image")));
});
