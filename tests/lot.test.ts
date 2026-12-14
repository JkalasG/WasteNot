import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../messages/en.json";
import { effectiveStatus } from "../src/lib/lot-rules";
import { parseLot, type LotContext } from "../src/lib/lot-schema";
import { fromZonedInput, toZonedInput } from "../src/lib/time";

// 10:00 in La Paz.
const context: LotContext = {
  now: new Date("2026-12-14T14:00:00Z"),
  timeZone: "America/La_Paz",
  imperial: false,
  sellerDelivers: true,
};

const valid: Record<string, string> = {
  title: "Yogur natural",
  category: "DAIRY",
  unit: "LITER",
  quantity: "8",
  weight: "8,4",
  referencePrice: "100",
  price: "45,50",
  itemState: "FACTORY_SEALED",
  storage: "REFRIGERATED",
  temperature: "4",
  preparedAgo: "1",
  pickupStart: "2026-12-14T10:00",
  pickupEnd: "2026-12-14T12:00",
  limitHours: "8",
  allergens: "MILK",
};

function parse(changes: Record<string, string | undefined> = {}, overrides: Partial<LotContext> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...valid, ...changes })) {
    if (value !== undefined) form.set(key, value);
  }
  return parseLot(form, { ...context, ...overrides });
}

test("a complete lot is converted to storage units and UTC", () => {
  const { data, errors } = parse();
  assert.equal(errors, null);
  assert.equal(data!.quantityKg, 8.4);
  assert.equal(data!.price, 45.5);
  assert.equal(data!.pickupEnd.toISOString(), "2026-12-14T16:00:00.000Z");
  assert.equal(data!.preparedAt.toISOString(), "2026-12-14T13:00:00.000Z");
  assert.equal(data!.expiresAt.toISOString(), "2026-12-14T22:00:00.000Z");
});

test("pounds and Fahrenheit are stored as kg and Celsius", () => {
  const { data } = parse({ unit: "KG", quantity: "22", temperature: "39" }, { imperial: true });
  assert.equal(data!.quantity, 9.979);
  assert.equal(data!.quantityKg, 9.979);
  assert.equal(data!.storageTempC, 3.9);
});

test("temperature must match the storage", () => {
  assert.equal(parse({ temperature: "9" }).errors?.temperature, "tempRefrigerated");
  assert.equal(parse({ storage: "FROZEN", temperature: "-10" }).errors?.temperature, "tempFrozen");
  assert.equal(parse({ storage: "FROZEN", temperature: "0" }, { imperial: true }).errors, null);
});

test("dairy and proteins stay cold unless factory sealed", () => {
  const room = { storage: "AMBIENT", temperature: "20" };
  assert.equal(parse({ ...room, itemState: "RAW" }).errors?.storage, "perishableAmbient");
  assert.equal(parse(room).errors, null);
});

test("the price stays below the reference price", () => {
  assert.equal(parse({ price: "100" }).errors?.price, "priceNotBelowReference");
  assert.equal(parse({ price: "0" }).errors?.price, "invalidPrice");
  assert.equal(parse({ price: "1.200,50" }).errors?.price, "invalidPrice");
});

test("automatic mode needs a minimum at or below the price", () => {
  assert.equal(parse().data!.priceMode, "MANUAL");
  assert.equal(parse({ priceMode: "AUTO" }).errors?.minPrice, "invalidMinPrice");
  assert.equal(parse({ priceMode: "AUTO", minPrice: "46" }).errors?.minPrice, "minAbovePrice");
  assert.equal(parse({ priceMode: "AUTO", minPrice: "30" }).data!.minPrice, 30);
  assert.equal(parse({ minPrice: "30" }).data!.minPrice, null);
});

test("the pickup window must be coherent and soon", () => {
  assert.equal(parse({ pickupEnd: "2026-12-14T10:05" }).errors?.pickupEnd, "invalidPickupWindow");
  assert.equal(parse({ pickupStart: "2026-12-14T07:00", pickupEnd: "2026-12-14T09:00" }).errors?.pickupEnd, "pickupInPast");
  assert.equal(parse({ pickupEnd: "2026-12-17T10:00" }).errors?.pickupEnd, "pickupTooFar");
  assert.equal(parse({ limitHours: "custom", expiresAt: "2026-12-14T11:00" }).errors?.expiresAt, "limitBeforePickup");
});

test("allergens and preparation time are declared on purpose", () => {
  assert.equal(parse({ allergens: undefined }).errors?.allergens, "allergensRequired");
  assert.equal(parse({ noAllergens: "on" }).errors?.allergens, "allergensConflict");
  assert.equal(parse({ preparedAgo: undefined }).errors?.preparedAgo, "invalidPreparedAt");
  assert.equal(parse({ preparedAgo: "custom", preparedAt: "2026-12-14T11:00" }).errors?.preparedAt, "invalidPreparedAt");
});

test("delivery only if the seller offers it", () => {
  assert.equal(parse({ offersDelivery: "on" }, { sellerDelivers: false }).errors?.offersDelivery, "deliveryNotOffered");
});

test("an empty form reports every field with a translated text", () => {
  const { errors } = parseLot(new FormData(), context);
  assert.ok(Object.keys(errors!).length >= 12);
  for (const key of Object.values(errors!)) assert.ok(key! in en.errors, `missing errors.${key}`);
});

test("wall clock times respect the zone, including daylight saving", () => {
  assert.equal(fromZonedInput("2026-07-01T10:00", "America/Chicago")!.toISOString(), "2026-07-01T15:00:00.000Z");
  assert.equal(fromZonedInput("2026-12-01T10:00", "America/Chicago")!.toISOString(), "2026-12-01T16:00:00.000Z");
  assert.equal(toZonedInput(new Date("2026-12-14T14:00:00Z"), "America/La_Paz"), "2026-12-14T10:00");
  assert.equal(fromZonedInput("2026-02-31T10:00", "America/La_Paz"), null);
});

test("an unsold lot past its pickup window shows as expired", () => {
  const past = new Date("2026-12-14T13:00:00Z");
  assert.equal(effectiveStatus({ status: "AVAILABLE", pickupEnd: past }, context.now), "EXPIRED");
  assert.equal(effectiveStatus({ status: "RESERVED", pickupEnd: past }, context.now), "RESERVED");
});
