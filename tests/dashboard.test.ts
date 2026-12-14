import assert from "node:assert/strict";
import { test } from "node:test";
import { rescueRate, totalsOf } from "../src/lib/dashboard";
import { mealsFrom } from "../src/lib/impact";
import { monthRange, toCsv } from "../src/lib/impact-export";

const group = { exchanges: 1, co2Kg: 1, sellerRecovered: 10, buyerSaved: 5, donated: false, currency: "BOB" };

test("sold and donated food add up, money stays in its own currency", () => {
  const totals = totalsOf([
    { ...group, kg: 0.1 },
    { ...group, kg: 0.2, donated: true, sellerRecovered: 0 },
    { ...group, kg: 1, currency: "USD", sellerRecovered: 3 },
  ]);
  assert.equal(totals.soldKg, 1.1);
  assert.equal(totals.donatedKg, 0.2);
  assert.equal(totals.rescuedKg, 1.3);
  assert.equal(totals.exchanges, 3);
  assert.equal(totals.meals, 3);
  assert.deepEqual(totals.money, [
    { currency: "BOB", sellerRecovered: 10, buyerSaved: 10 },
    { currency: "USD", sellerRecovered: 3, buyerSaved: 5 },
  ]);
});

test("a meal is 420 g", () => {
  assert.equal(mealsFrom(0.419), 0);
  assert.equal(mealsFrom(0.42), 1);
  assert.equal(mealsFrom(4.2), 10);
});

test("the rescue rate needs something to have closed", () => {
  assert.equal(rescueRate(0, 0), null);
  assert.equal(rescueRate(3, 1), 0.75);
});

test("a month is the one of the business, across the year too", () => {
  const december = monthRange("2026-12", "America/La_Paz")!;
  assert.equal(december.from.toISOString(), "2026-12-01T04:00:00.000Z");
  assert.equal(december.to.toISOString(), "2027-01-01T04:00:00.000Z");
  assert.equal(monthRange("2026-13", "UTC"), null);
  assert.equal(monthRange("diciembre", "UTC"), null);
});

test("the spreadsheet follows the language and runs no formulas", () => {
  const table = { headers: ["Lote", "kg"], rows: [["=HYPERLINK(\"x\")", 1.5]] };
  assert.equal(toCsv(table, "es"), '﻿"Lote";"kg"\r\n"\'=HYPERLINK(""x"")";1,5\r\n');
  assert.match(toCsv(table, "en"), /",1\.5\r\n$/);
});
