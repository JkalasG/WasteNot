import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDateTime, formatDistance, formatMoney, formatWeight } from "../src/lib/format";

test("money keeps the seller currency in both languages", () => {
  assert.match(formatMoney(20, "BOB", "es", "BO"), /Bs/);
  assert.match(formatMoney(20, "BOB", "en", "BO"), /BOB|Bs/);
  assert.equal(formatMoney(20, "USD", "en", "US"), "$20.00");
});

test("dates are shown in the business time zone", () => {
  const date = new Date("2026-12-14T02:00:00Z");
  assert.match(formatDateTime(date, "America/La_Paz", "en"), /Dec 13, 2026.*10:00/);
  assert.match(formatDateTime(date, "Europe/Madrid", "en"), /Dec 14, 2026.*3:00/);
});

test("weight and distance convert to the preferred units", () => {
  assert.equal(formatWeight(10, "METRIC", "en"), "10 kg");
  assert.equal(formatWeight(10, "IMPERIAL", "en"), "22 lb");
  assert.equal(formatDistance(5, "IMPERIAL", "en"), "3.1 mi");
});
