import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../messages/en.json";
import { parseProfile } from "../src/lib/profile-schema";

const valid = {
  name: "Panadería La Espiga",
  address: "",
  phone: "+591 70000000",
  latitude: "-16.51",
  longitude: "-68.129",
  country: "BO",
  currency: "BOB",
  timezone: "America/La_Paz",
  unitSystem: "METRIC",
  paymentInstructions: "",
};

test("a valid seller profile is accepted", () => {
  const { data } = parseProfile({ ...valid, offersDelivery: "on", deliveryRadiusKm: "3", deliveryFee: "0" }, true);
  assert.equal(data?.latitude, -16.51);
});

test("delivery needs a radius and a fee", () => {
  const { errors } = parseProfile({ ...valid, offersDelivery: "on", deliveryRadiusKm: "", deliveryFee: "" }, true);
  assert.deepEqual(errors, { deliveryRadiusKm: "radiusRange", deliveryFee: "feeRange" });
});

test("an empty location is rejected instead of becoming 0,0", () => {
  const { errors } = parseProfile({ ...valid, latitude: "", longitude: " " }, false);
  assert.deepEqual(errors, { latitude: "invalidLocation", longitude: "invalidLocation" });
});

test("buyers cannot set seller fields", () => {
  const { data } = parseProfile({ ...valid, offersDelivery: "on", deliveryFee: "5" }, false);
  assert.equal(data && "deliveryFee" in data, false);
  assert.equal(data && "offersDelivery" in data, false);
});

test("fields the form does not have are dropped", () => {
  const { data } = parseProfile({ ...valid, verified: "true", role: "ADMIN", id: "x" }, true);
  for (const key of ["verified", "role", "id"]) assert.equal(data && key in data, false);
});

test("every error key has a text", () => {
  const { errors } = parseProfile(
    { name: "", address: "a".repeat(200), phone: "abc", latitude: "x", longitude: "999", country: "ZZ",
      currency: "ZZZ", timezone: "Mars/Base", unitSystem: "X", paymentInstructions: "" },
    true,
  );
  for (const key of Object.values(errors!)) assert.ok(key! in en.errors, `missing errors.${key}`);
});
