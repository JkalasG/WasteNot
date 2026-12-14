import assert from "node:assert/strict";
import { test } from "node:test";
import { currentPrice } from "../src/lib/pricing";
import { validateSchedule, type ScheduleInput } from "../src/lib/schedule-rules";

const now = new Date("2026-05-01T10:00:00Z");
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const lot = { referencePrice: 100, price: 40, pickupEnd: at(180) };
const promo = (startsAt: Date, endsAt: Date | null, price = 30): ScheduleInput => ({ kind: "PROMO", price, startsAt, endsAt });
const booked = [{ kind: "PROMO" as const, startsAt: at(30), endsAt: at(60) }];

test("a promotion lowers the price only while it runs, and never raises it", () => {
  const params = {
    mode: "MANUAL" as const,
    basePrice: 40,
    minPrice: null,
    publishedAt: at(-60),
    pickupEnd: at(180),
    currency: "BOB",
    promo: { price: 34, endsAt: at(30) },
  };
  assert.equal(currentPrice(params, now), 34);
  assert.equal(currentPrice(params, at(30)), 40);
  assert.equal(currentPrice({ ...params, basePrice: 20 }, now), 20);
});

test("a valid promotion and a valid change pass", () => {
  assert.deepEqual(validateSchedule(promo(at(60), at(90)), lot, booked, now), {});
  assert.deepEqual(validateSchedule({ kind: "CHANGE", price: 55, startsAt: at(10), endsAt: null }, lot, booked, now), {});
});

test("times must be in the future, in order and inside the pick-up window", () => {
  assert.equal(validateSchedule(promo(at(-10), at(20)), lot, [], now).startsAt, "timeInPast");
  assert.equal(validateSchedule(promo(at(200), at(220)), lot, [], now).startsAt, "timeAfterPickup");
  assert.equal(validateSchedule(promo(at(20), at(20)), lot, [], now).endsAt, "endBeforeStart");
  assert.equal(validateSchedule(promo(at(20), at(181)), lot, [], now).endsAt, "timeAfterPickup");
  assert.equal(validateSchedule(promo(at(20), null), lot, [], now).endsAt, "invalidTime");
});

test("promotions cannot overlap, but may touch", () => {
  assert.equal(validateSchedule(promo(at(45), at(75)), lot, booked, now).form, "promoOverlap");
  assert.equal(validateSchedule(promo(at(0), at(31)), lot, booked, now).form, "promoOverlap");
  assert.deepEqual(validateSchedule(promo(at(60), at(75)), lot, booked, now), {});
});

test("the price stays below the reference, and a promotion below today's price", () => {
  assert.equal(validateSchedule(promo(at(10), at(20), 40), lot, [], now).price, "promoNotLower");
  assert.equal(validateSchedule({ kind: "CHANGE", price: 100, startsAt: at(10), endsAt: null }, lot, [], now).price, "priceNotBelowReference");
  assert.equal(validateSchedule(promo(at(10), at(20), 0), lot, [], now).price, "invalidPrice");
});
