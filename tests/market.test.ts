import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceKm } from "../src/lib/distance";
import { parseLiveEvent } from "../src/lib/events";
import { filterLots, groupBySeller, type MarketFilters, type MarketLot } from "../src/lib/market-filters";

const now = new Date("2026-12-14T15:00:00Z");
const seller = { id: "s1", name: "La Espiga", country: "BO", latitude: -16.51, longitude: -68.129 };

function lot(id: string, changes: Partial<MarketLot> = {}, endsInHours = 2): MarketLot {
  return {
    id,
    title: id,
    category: "DAIRY",
    photoPath: "",
    referencePrice: 100,
    pricing: {
      mode: "AUTO",
      basePrice: 60,
      minPrice: 20,
      publishedAt: now.getTime() - 3_600_000,
      pickupEnd: now.getTime() + endsInHours * 3_600_000,
      currency: "BOB",
    },
    hold: null, donation: false,
    delivers: false,
    distanceKm: 1,
    seller,
    ...changes,
  };
}

const all: MarketFilters = { category: null, radiusKm: 5, maxPrice: null, deliveryOnly: false };
const ids = (lots: MarketLot[], filters = all) => filterLots(lots, filters, now).map((l) => l.id);

test("filters combine, and a closed pickup window hides the lot", () => {
  const lots = [
    lot("near"),
    lot("far", { distanceKm: 4 }),
    lot("bread", { category: "BAKERY", delivers: true }),
    lot("over", {}, 0),
  ];
  assert.deepEqual(ids(lots), ["near", "far", "bread"]);
  assert.deepEqual(ids(lots, { ...all, radiusKm: 3 }), ["near", "bread"]);
  assert.deepEqual(ids(lots, { ...all, category: "BAKERY" }), ["bread"]);
  assert.deepEqual(ids(lots, { ...all, deliveryOnly: true }), ["bread"]);
});

test("the price filter uses the price at this moment", () => {
  // One hour of three elapsed: still the starting price. Near the end, the minimum.
  const lots = [lot("fresh"), lot("ending", {}, 0.1)];
  assert.deepEqual(ids(lots, { ...all, maxPrice: 30 }), ["ending"]);
});

test("a marker shows the most urgent of its lots", () => {
  const [group] = groupBySeller(filterLots([lot("fresh"), lot("ending", {}, 0.1)], all, now));
  assert.equal(group!.count, 2);
  assert.equal(group!.level, "LAST_HOUR");
});

test("distance between two points of the demo", () => {
  const km = distanceKm(seller, { latitude: -16.503, longitude: -68.1352 });
  assert.ok(km > 0.9 && km < 1.2, String(km));
});

test("unknown live messages are ignored", () => {
  assert.equal(parseLiveEvent("nope"), null);
  assert.equal(parseLiveEvent('{"type":"OTHER","lotId":"x"}'), null);
  assert.equal(parseLiveEvent('{"type":"LOT_CREATED","lotId":"x"}')!.lotId, "x");
});
