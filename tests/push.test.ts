import assert from "node:assert/strict";
import { test } from "node:test";
import { isPushEndpoint } from "../src/lib/push-schema";

test("only the push services of the browsers are called", () => {
  assert.ok(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"));
  assert.ok(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"));
  assert.ok(isPushEndpoint("https://web.push.apple.com/abc"));
  assert.ok(isPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=abc"));

  assert.equal(isPushEndpoint("https://storage.googleapis.com/bucket/abc"), false);
  assert.equal(isPushEndpoint("https://sites.google.com/abc"), false);
  assert.equal(isPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), false);
  assert.equal(isPushEndpoint("https://localhost/abc"), false);
  assert.equal(isPushEndpoint("https://192.168.0.1/abc"), false);
  assert.equal(isPushEndpoint("https://googleapis.com.example.net/abc"), false);
  assert.equal(isPushEndpoint("https://example.net/.googleapis.com"), false);
  assert.equal(isPushEndpoint("https://user@fcm.googleapis.com/abc"), false);
  assert.equal(isPushEndpoint("https://fcm.googleapis.com:8443/abc"), false);
  assert.equal(isPushEndpoint("not a url"), false);
});
