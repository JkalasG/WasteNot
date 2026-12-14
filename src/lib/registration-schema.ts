import { z } from "zod";
import { countries } from "./regions";

/** Messages are keys of `errors.*` in the translation files. */
const required = (min: number, max: number) => z.string().trim().min(min, "required").max(max, "tooLong");

const coordinate = (limit: number) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? Number(value) : undefined),
    z.number({ error: "invalidLocation" }).min(-limit, "invalidLocation").max(limit, "invalidLocation"),
  );

export const businessTypes = [
  "RESTAURANT", "BAKERY", "CAFE", "HOTEL", "DINER", "CATERING", "DARK_KITCHEN", "COMMUNITY_KITCHEN", "DISTRIBUTOR",
] as const;

const schema = z
  .object({
    name: z.string().trim().min(2, "invalidName").max(80, "tooLong"),
    role: z.enum(["SELLER", "BUYER"], { error: "required" }),
    type: z.enum(businessTypes, { error: "required" }),
    email: z.string().trim().toLowerCase().max(254, "tooLong").pipe(z.email("invalidEmail")),
    password: z.string().min(8, "shortPassword").max(200, "tooLong"),
    country: z.enum(countries, { error: "invalidCountry" }),
    sanitaryLicense: required(3, 60),
    taxId: required(3, 30),
    address: required(3, 160),
    phone: z.string().trim().max(30, "tooLong").regex(/^[+0-9 ()-]*$/, "invalidPhone"),
    latitude: coordinate(90),
    longitude: coordinate(180),
  })
  // A community kitchen receives donations: it signs up to buy.
  .refine((data) => data.type !== "COMMUNITY_KITCHEN" || data.role === "BUYER", { path: ["type"], message: "kitchenBuys" });

export type Registration = z.infer<typeof schema>;

export function parseRegistration(input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (result.success) return { data: result.data, errors: null };

  const errors: Partial<Record<string, string>> = {};
  for (const issue of result.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { data: null, errors };
}
