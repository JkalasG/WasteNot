import assert from "node:assert/strict";
import { test } from "node:test";
import { currentPrice, isOutsideSuggestedRange, median, priceLevel, recommendPrice, type PricingParams } from "../src/lib/pricing";

const published = new Date("2026-12-14T10:00:00Z");
const end = new Date("2026-12-14T20:00:00Z");
const at = (hour: number, minute = 0) => new Date(Date.UTC(2026, 11, 14, hour, minute));

const auto: PricingParams = { mode: "AUTO", basePrice: 50, minPrice: 30, publishedAt: published, pickupEnd: end, currency: "BOB" };

test("the level changes at half and at a fifth of the window", () => {
  assert.equal(priceLevel(published, end, at(14, 59)), "NORMAL");
  assert.equal(priceLevel(published, end, at(15)), "FLASH");
  assert.equal(priceLevel(published, end, at(18)), "FLASH");
  assert.equal(priceLevel(published, end, at(18, 1)), "LAST_HOUR");
  assert.equal(priceLevel(published, end, at(23)), "LAST_HOUR");
});

test("automatic mode steps down from the starting price to the minimum", () => {
  assert.equal(currentPrice(auto, at(11)), 50);
  assert.equal(currentPrice(auto, at(16)), 40);
  assert.equal(currentPrice(auto, at(19)), 30);
});

test("manual mode never changes on its own", () => {
  assert.equal(currentPrice({ ...auto, mode: "MANUAL" }, at(19, 59)), 50);
});

test("currencies without cents are rounded", () => {
  assert.equal(currentPrice({ ...auto, currency: "PYG", basePrice: 10001, minPrice: 5000 }, at(16)), 7501);
});

const base = { referencePrice: 100, currency: "BOB", now: at(10) } as const;

test("the suggestion follows the time left, plus 5 points for perishables", () => {
  const bakery = (pickupEnd: Date) => recommendPrice({ ...base, category: "BAKERY", pickupEnd }).price;
  assert.equal(bakery(at(15)), 60);
  assert.equal(bakery(at(14)), 45);
  assert.equal(bakery(at(12)), 45);
  assert.equal(bakery(at(11, 59)), 30);
  assert.equal(recommendPrice({ ...base, category: "DAIRY", pickupEnd: at(12) }).price, 40);
});

test("with five sales the suggestion uses their median", () => {
  const input = { ...base, category: "DAIRY" as const, pickupEnd: at(12) };
  assert.equal(recommendPrice({ ...input, history: { DAIRY: { ratio: 0.52, count: 4 } } }).price, 40);
  const learned = recommendPrice({ ...input, history: { DAIRY: { ratio: 0.52, count: 5 } } });
  assert.equal(learned.price, 52);
  assert.equal(learned.salesCount, 5);
  assert.equal(median([0.9, 0.3, 0.5, 0.4]), 0.45);
});

test("a discount outside 40–75 % is only flagged", () => {
  assert.equal(isOutsideSuggestedRange(60, 100), false);
  assert.equal(isOutsideSuggestedRange(25, 100), false);
  assert.equal(isOutsideSuggestedRange(61, 100), true);
  assert.equal(isOutsideSuggestedRange(24, 100), true);
});
