import { z } from "zod";
import { countries, currencies, isTimeZone } from "./regions";

/** Messages are keys of `errors.*` in the translation files. */
const text = (max: number) => z.string().trim().max(max, "tooLong");

// An empty field must not turn into 0, which Number("") would do.
const number = (min: number, max: number, error: string) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : undefined),
    z.number({ error }).min(min, error).max(max, error),
  );

const common = z.object({
  name: z.string().trim().min(2, "invalidName").max(80, "tooLong"),
  address: text(160),
  taxId: text(30).optional(),
  phone: text(30).regex(/^[+0-9 ()-]*$/, "invalidPhone"),
  latitude: number(-90, 90, "invalidLocation"),
  longitude: number(-180, 180, "invalidLocation"),
  country: z.enum(countries, { error: "invalidCountry" }),
  currency: z.enum(currencies, { error: "invalidCurrency" }),
  timezone: z.string().refine(isTimeZone, "invalidTimezone"),
  unitSystem: z.enum(["METRIC", "IMPERIAL"], { error: "invalidUnits" }),
});

const percent = z.number({ error: "percentRange" }).int("percentRange").min(10, "percentRange").max(95, "percentRange");

/** Seller only: payment, and when to be told that a lot is not selling. */
const selling = {
  paymentInstructions: text(500),
  noSaleAlertsEnabled: z.boolean().optional(),
  // Empty means "not told", which clears it.
  wasteBaselineKgWeek: z
    .preprocess(
      (value) => (value === "" ? null : typeof value === "string" ? Number(value) : value),
      z.number({ error: "baselineRange" }).min(0.1, "baselineRange").max(100_000, "baselineRange").nullable(),
    )
    .optional(),
  noSaleAlertPercents: z
    .array(percent)
    .max(2, "percentRange")
    .transform((values) => [...new Set(values)].sort((a, b) => a - b))
    .optional(),
};

/** Buyer only: how far a lot may be to raise an alert. */
const buying = common.extend({ alertRadiusKm: number(0.5, 10, "radiusRange").optional() });

const noDelivery = common.extend({
  ...selling,
  offersDelivery: z.literal(false),
});

const withDelivery = common.extend({
  ...selling,
  offersDelivery: z.literal(true),
  deliveryRadiusKm: number(0.5, 50, "radiusRange"),
  deliveryFee: number(0, 1_000_000, "feeRange"),
});

const sellerSchema = z.discriminatedUnion("offersDelivery", [noDelivery, withDelivery]);

export type FieldErrors = Partial<Record<string, string>>;

/** Buyers only get the common fields: payment and delivery belong to sellers. */
export function parseProfile(input: Record<string, unknown>, isSeller: boolean) {
  const filled = (value: unknown) => typeof value === "string" && value.trim() !== "";
  // Read only when the form has the fields, so nothing is switched off by accident.
  const alerts =
    typeof input.noSaleFirst === "string"
      ? {
          noSaleAlertsEnabled: input.noSaleAlertsEnabled === "on",
          noSaleAlertPercents: [input.noSaleFirst, input.noSaleSecond].filter(filled).map(Number),
        }
      : { noSaleAlertsEnabled: undefined, noSaleAlertPercents: undefined };
  const values = { ...input, ...alerts, offersDelivery: input.offersDelivery === "on" };
  const result = (isSeller ? sellerSchema : buying).safeParse(values);
  if (result.success) return { data: result.data, errors: null };

  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { data: null, errors };
}
