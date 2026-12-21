import assert from "node:assert/strict";
import { test } from "node:test";
import { canPublish, canReserve, homePathFor } from "../src/lib/access";
import { hashPassword, verifyPassword } from "../src/lib/password";

test("a password verifies only against its own hash", async () => {
  const hash = await hashPassword("secreto-123");
  assert.equal(await verifyPassword("secreto-123", hash), true);
  assert.equal(await verifyPassword("secreto-124", hash), false);
  assert.equal(await verifyPassword("secreto-123", "garbage"), false);
});

test("the same password never produces the same hash", async () => {
  assert.notEqual(await hashPassword("x"), await hashPassword("x"));
});

test("only verified businesses operate, each in its role", () => {
  assert.equal(canPublish({ role: "SELLER", verified: true }), true);
  assert.equal(canPublish({ role: "SELLER", verified: false }), false);
  assert.equal(canPublish({ role: "BUYER", verified: true }), false);
  assert.equal(canReserve({ role: "BUYER", verified: true }), true);
  assert.equal(canReserve({ role: "BUYER", verified: false }), false);
  assert.equal(canReserve({ role: "SELLER", verified: true }), false);
});

test("each role has its own landing page", () => {
  assert.equal(homePathFor("SELLER"), "/seller/new");
  assert.equal(homePathFor("BUYER"), "/buyer");
  assert.equal(homePathFor("ADMIN"), "/admin");
});
