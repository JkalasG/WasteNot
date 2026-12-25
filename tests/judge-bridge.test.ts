import assert from "node:assert/strict";
import { test } from "node:test";
import { bridgeSource, interpret, isBridgeMessage, phoneOfOrigin, type BridgeMessage, type PhotoSummary } from "../src/lib/judge-bridge";

const nav = (path: string, prev: string | null = null): BridgeMessage => ({ source: bridgeSource, type: "nav", path, prev });
const photo = (over: Partial<PhotoSummary> = {}): BridgeMessage => ({
  source: bridgeSource,
  type: "photo",
  photo: {
    kind: "OPEN_FOOD",
    gate: { label: "PRODUCE", score: 0.98 },
    freshness: { label: "FRESH", score: 0.96 },
    rejection: null,
    strictRejection: null,
    urgencyBoost: 0,
    milliseconds: 45,
    ...over,
  },
});

test("a phone is told apart by its host name", () => {
  assert.equal(phoneOfOrigin("http://seller.localhost:3000"), "seller");
  assert.equal(phoneOfOrigin("http://kitchen.localhost"), "kitchen");
  assert.equal(phoneOfOrigin("http://evil.example.com"), null);
  assert.equal(phoneOfOrigin("http://admin.localhost:3000"), null);
  assert.equal(phoneOfOrigin("http://localhost:3000"), null);
});

test("on a public server a phone is a subdomain of the judge domain", () => {
  const domain = "wastenot.example.com";
  assert.equal(phoneOfOrigin("https://seller.wastenot.example.com", domain), "seller");
  assert.equal(phoneOfOrigin("https://buyer.wastenot.example.com", domain), "buyer");
  assert.equal(phoneOfOrigin("https://admin.wastenot.example.com", domain), null);
  assert.equal(phoneOfOrigin("https://seller.example.com", domain), null);
  assert.equal(phoneOfOrigin("https://seller.wastenot.example.com.evil.io", domain), null);
  assert.equal(phoneOfOrigin("https://seller.wastenot.example.com", null), null);
  assert.equal(phoneOfOrigin("null", domain), null);
  assert.equal(phoneOfOrigin("javascript://seller.localhost", domain), null);
});

test("only well-formed messages from the phones are accepted", () => {
  assert.equal(isBridgeMessage(nav("/buyer")), true);
  assert.equal(isBridgeMessage(photo()), true);
  assert.equal(isBridgeMessage({ source: "other", type: "nav", path: "/x", prev: null }), false);
  assert.equal(isBridgeMessage({ source: bridgeSource, type: "nav", path: 3, prev: null }), false);
  assert.equal(isBridgeMessage(null), false);
  assert.equal(isBridgeMessage("text"), false);
});

test("a good photo leads to publishing, a refused one to trying another", () => {
  assert.deepEqual(interpret("seller", photo())?.hint, { key: "publish", phone: "seller" });
  assert.equal(interpret("seller", photo())?.card, "photoOk");
  const refused = interpret("seller", photo({ rejection: "photoSpoiled", strictRejection: "photoSpoiled" }));
  assert.equal(refused?.card, "photoRefused");
  assert.deepEqual(refused?.hint, { key: "retry", phone: "seller" });
  assert.equal(interpret("seller", photo({ strictRejection: "photoNotFood" }))?.card, "photoWarn");
});

test("publishing sends the judge to the buyer phone", () => {
  const published = interpret("seller", nav("/seller", "/seller/new"));
  assert.equal(published?.card, "published");
  assert.equal(interpret("seller", nav("/seller/lots/abc", "/seller/new"))?.card, "published");
  assert.equal(interpret("seller", nav("/seller", "/impact")), null);
  assert.equal(published?.card, "published");
  assert.deepEqual(published?.hint, { key: "reserve", phone: "buyer" });
  // Opening an old lot from the list is not a publication.
  assert.equal(interpret("seller", nav("/seller/lots/abc", "/seller")), null);
});

test("reserving, confirming and the receipt follow in order", () => {
  assert.equal(interpret("buyer", nav("/buyer/lots/abc"))?.card, "lotOpened");
  assert.deepEqual(interpret("buyer", nav("/buyer/lots/abc"))?.hint, { key: "reserveNow", phone: "buyer" });
  const reserved = interpret("buyer", nav("/reservations/r1", "/buyer/lots/abc"));
  assert.equal(reserved?.card, "reserved");
  assert.deepEqual(reserved?.hint, { key: "pay", phone: "buyer" });
  const seller = interpret("seller", nav("/reservations/r1", "/reservations"));
  assert.equal(seller?.card, "sellerReservation");
  assert.deepEqual(seller?.hint, { key: "confirm", phone: "seller" });
  const done = interpret("buyer", nav("/receipts/n1", "/reservations/r1"));
  assert.equal(done?.card, "done");
  assert.deepEqual(done?.hint, { key: "impact", phone: "kitchen" });
});

test("a kitchen reserving is a buyer reserving, and plain screens explain nothing", () => {
  assert.equal(interpret("kitchen", nav("/reservations/r9", "/buyer/lots/x"))?.card, "reserved");
  assert.equal(interpret("buyer", nav("/buyer")), null);
  assert.equal(interpret("seller", nav("/seller")), null);
  assert.equal(interpret("buyer", nav("/profile")), null);
});
