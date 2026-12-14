import { z } from "zod";
import { Allergen, ItemState, LotCategory, PriceMode, QuantityUnit, StorageType } from "@/generated/prisma/enums";
import {
  limitHourChoices,
  maxPickupHoursAhead,
  maxPreparedDaysAgo,
  minPickupWindowMinutes,
  perishableCategories,
  preparedAgoChoices,
  temperatureRanges,
} from "./lot-rules";
import type { FieldErrors } from "./profile-schema";
import { fromZonedInput } from "./time";
import { fahrenheitToCelsius, poundsToKg } from "./units";

export type LotContext = {
  now: Date;
  timeZone: string;
  imperial: boolean;
  sellerDelivers: boolean;
};

const hour = 3_600_000;

/** Accepts "12,5" and "12.5"; rejects empty and thousands separators. */
const decimal = z
  .string()
  .trim()
  .regex(/^-?\d+([.,]\d+)?$/)
  .transform((value) => Number(value.replace(",", ".")));
const positive = (max: number) => decimal.pipe(z.number().gt(0).max(max));

/** Messages are keys of `errors.*`. All fields are checked so every error shows at once. */
export function parseLot(form: FormData, context: LotContext) {
  const { now, timeZone, imperial, sellerDelivers } = context;
  const errors: FieldErrors = {};

  const fail = (field: string, key: string) => {
    errors[field] ??= key;
    return undefined;
  };
  const read = <T>(field: string, schema: z.ZodType<T>, key: string) => {
    const result = schema.safeParse(form.get(field) ?? "");
    return result.success ? result.data : fail(field, key);
  };
  const time = (field: string, key: string) =>
    fromZonedInput(String(form.get(field) ?? ""), timeZone) ?? fail(field, key);

  const title = read("title", z.string().trim().min(2).max(80), "invalidTitle");
  const category = read("category", z.enum(LotCategory), "invalidCategory");
  const unit = read("unit", z.enum(QuantityUnit), "invalidQuantity");
  const itemState = read("itemState", z.enum(ItemState), "required");
  const storage = read("storage", z.enum(StorageType), "required");

  // Quantity: kilograms (typed as pounds when imperial), liters or units.
  const typed = read("quantity", positive(100_000), "invalidQuantity");
  let quantity = typed;
  let quantityKg: number | undefined;
  if (unit === "KG" && typed !== undefined) {
    quantity = quantityKg = imperial ? poundsToKg(typed) : typed;
  } else if (unit) {
    const weight = read("weight", positive(100_000), "invalidWeight");
    if (weight !== undefined) quantityKg = imperial ? poundsToKg(weight) : weight;
  }

  const referencePrice = read("referencePrice", positive(1_000_000), "invalidPrice");
  const price = read("price", positive(1_000_000), "invalidPrice");
  if (price !== undefined && referencePrice !== undefined && price >= referencePrice) {
    fail("price", "priceNotBelowReference");
  }

  // In automatic mode the price steps down to a minimum chosen by the seller.
  const priceMode = z.enum(PriceMode).safeParse(form.get("priceMode") ?? "MANUAL").data ?? "MANUAL";
  const minPrice = priceMode === "AUTO" ? read("minPrice", positive(1_000_000), "invalidMinPrice") : undefined;
  if (price !== undefined && minPrice !== undefined && minPrice > price) fail("minPrice", "minAbovePrice");

  const degrees = read("temperature", decimal, "invalidTemperature");
  const storageTempC = degrees === undefined || !imperial ? degrees : fahrenheitToCelsius(degrees);
  if (storage && storageTempC !== undefined) {
    const { min, max } = temperatureRanges[storage];
    const key = { REFRIGERATED: "tempRefrigerated", FROZEN: "tempFrozen", AMBIENT: "tempAmbient" }[storage];
    if (storageTempC < min || storageTempC > max) fail("temperature", key);
  }
  if (storage === "AMBIENT" && category && perishableCategories.includes(category) && itemState !== "FACTORY_SEALED") {
    fail("storage", "perishableAmbient");
  }

  // Preparation time is safety data: it is always an explicit choice.
  const ago = read("preparedAgo", z.enum([...preparedAgoChoices, "custom"]), "invalidPreparedAt");
  const preparedAt =
    ago === "custom" ? time("preparedAt", "invalidPreparedAt") : ago && new Date(now.getTime() - Number(ago) * hour);
  if (preparedAt && (preparedAt > now || now.getTime() - preparedAt.getTime() > maxPreparedDaysAgo * 24 * hour)) {
    fail("preparedAt", "invalidPreparedAt");
  }

  const pickupStart = time("pickupStart", "invalidPickupWindow");
  const pickupEnd = time("pickupEnd", "invalidPickupWindow");
  if (pickupStart && pickupEnd) {
    if (pickupEnd.getTime() - pickupStart.getTime() < minPickupWindowMinutes * 60_000) {
      fail("pickupEnd", "invalidPickupWindow");
    } else if (pickupEnd <= now) {
      fail("pickupEnd", "pickupInPast");
    } else if (pickupEnd.getTime() - now.getTime() > maxPickupHoursAhead * hour) {
      fail("pickupEnd", "pickupTooFar");
    }
  }

  const limit = read("limitHours", z.enum([...limitHourChoices, "custom"]), "invalidLimit");
  const expiresAt =
    limit === "custom" ? time("expiresAt", "invalidLimit") : limit && new Date(now.getTime() + Number(limit) * hour);
  if (expiresAt && pickupEnd && expiresAt < pickupEnd) fail("expiresAt", "limitBeforePickup");

  // Allergens must be declared: either a list or an explicit "none".
  const allergens = z.array(z.enum(Allergen)).safeParse(form.getAll("allergens"));
  const none = form.get("noAllergens") === "on";
  if (!allergens.success || (allergens.data.length === 0 && !none)) fail("allergens", "allergensRequired");
  else if (allergens.data.length > 0 && none) fail("allergens", "allergensConflict");

  const offersDelivery = form.get("offersDelivery") === "on";
  if (offersDelivery && !sellerDelivers) fail("offersDelivery", "deliveryNotOffered");

  if (Object.keys(errors).length > 0) return { data: null, errors };

  return {
    errors: null,
    data: {
      title: title!,
      category: category!,
      unit: unit!,
      quantity: quantity!,
      quantityKg: quantityKg!,
      referencePrice: referencePrice!,
      price: price!,
      priceMode,
      minPrice: minPrice ?? null,
      itemState: itemState!,
      storage: storage!,
      storageTempC: storageTempC!,
      allergens: allergens.data!,
      preparedAt: preparedAt!,
      pickupStart: pickupStart!,
      pickupEnd: pickupEnd!,
      expiresAt: expiresAt!,
      offersDelivery,
      donationAllowed: form.get("donationAllowed") === "on",
    },
  };
}
