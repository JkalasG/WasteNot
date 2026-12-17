import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  decideFreshness,
  decideKind,
  defaultFreshnessSettings,
  suggestFields,
  toProbabilities,
  type FreshnessSettings,
  type GateScores,
} from "../src/lib/freshness";
import { classifyPhoto, inspectPhoto, readPhoto } from "../src/lib/freshness-model";
import { parseFreshnessForm } from "../src/lib/freshness-settings";
import { matchScore } from "../src/lib/matching";
import { currentPrice, priceLevel } from "../src/lib/pricing";

const on: FreshnessSettings = { blockSpoiled: true, blockThreshold: 0.9, urgency: true, blockNotFood: true };
// These tests must not depend on whether a first model has been copied into models/.
process.env.GATEKEEPER_MODEL = "models/absent.onnx";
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
    blockNotFood: false,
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

// What a flat grey square "looks like" means nothing to a real model: only the contract is checked.
test("the freshness model runs end to end and returns a probability per label", async () => {
  const photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#888888" } }).jpeg().toBuffer();

  const { scores } = await classifyPhoto(photo);
  assert.deepEqual(Object.keys(scores), ["FRESH", "AGING", "SPOILED"]);
  assert.ok(Math.abs(Object.values(scores).reduce((a, b) => a + b, 0) - 1) < 1e-5);
});

test("something that is not a picture is an error, not a reading", async () => {
  await assert.rejects(classifyPhoto(new TextEncoder().encode("not an image")));
});

test("only open food is judged by eye", () => {
  const gate = (over: Partial<GateScores>) => ({ PRODUCE: 0, PROTEIN: 0, BAKERY: 0, PACKAGED: 0, NOT_FOOD: 0, ...over });
  assert.equal(decideKind(gate({ PRODUCE: 1 }), false), "OPEN_FOOD");
  assert.equal(decideKind(gate({ NOT_FOOD: 0.9, PRODUCE: 0.1 }), false), "NOT_FOOD");
  assert.equal(decideKind(gate({ NOT_FOOD: 0.9, PRODUCE: 0.1 }), true), "NOT_FOOD");
  assert.equal(decideKind(gate({ NOT_FOOD: 0.6, PRODUCE: 0.4 }), false), "OPEN_FOOD");
  assert.equal(decideKind(gate({ PACKAGED: 0.75, PRODUCE: 0.25 }), false), "PACKAGED");
  assert.equal(decideKind(gate({ PRODUCE: 1 }), true), "PACKAGED");
  assert.equal(decideKind(null, false), "OPEN_FOOD");
  assert.equal(decideKind(null, true), "PACKAGED");
});

test("without a first model, open food is still read and a sealed package is not", async () => {
  const photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#888888" } }).jpeg().toBuffer();

  const open = await readPhoto(photo, { sealed: false, settings: defaultFreshnessSettings });
  assert.equal(open.rejection, null);
  assert.ok(open.reading);
  assert.deepEqual(await readPhoto(photo, { sealed: true, settings: on }), { rejection: null, reading: null });
});

test("the form is filled only when the first model is sure", () => {
  const gate = (values: Partial<GateScores>): GateScores => ({
    PRODUCE: 0,
    PROTEIN: 0,
    BAKERY: 0,
    PACKAGED: 0,
    NOT_FOOD: 0,
    ...values,
  });
  assert.deepEqual(suggestFields(gate({ PRODUCE: 0.9 })), { category: "VEGETABLES", itemState: "RAW" });
  assert.deepEqual(suggestFields(gate({ PROTEIN: 0.6 })), { category: "PROTEINS", itemState: "RAW" });
  assert.deepEqual(suggestFields(gate({ BAKERY: 0.8 })), { category: "BAKERY", itemState: "PRE_PREPARED" });
  assert.deepEqual(suggestFields(gate({ PACKAGED: 0.75 })), { category: null, itemState: "FACTORY_SEALED" });
  assert.deepEqual(suggestFields(gate({ BAKERY: 0.42, NOT_FOOD: 0.4 })), { category: null, itemState: null });
  assert.deepEqual(suggestFields(null), { category: null, itemState: null });
});

test("the on-screen report says the same as publishing", async () => {
  const photo = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#7a4a20" } }).jpeg().toBuffer();
  const bytes = new Uint8Array(photo);
  const report = await inspectPhoto(bytes, on);
  const published = await readPhoto(bytes, { sealed: false, settings: on });
  assert.equal(report.gate, null);
  assert.equal(report.kind, "OPEN_FOOD");
  assert.equal(report.rejection, published.rejection);
  assert.equal(report.freshness![published.reading!.freshness], published.reading!.score);
});
