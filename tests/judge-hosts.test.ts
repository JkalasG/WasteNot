import assert from "node:assert/strict";
import test from "node:test";
import { canShowPhones, isJudgePhoneHost, judgeDomain, phoneHostname } from "../src/lib/judge-hosts";

test("the judge domain is JUDGE_DOMAIN, or else the host of APP_URL", () => {
  assert.equal(judgeDomain({ JUDGE_DOMAIN: "Demo.Example.com" }), "demo.example.com");
  assert.equal(judgeDomain({ JUDGE_DOMAIN: "https://demo.example.com/path" }), "demo.example.com");
  assert.equal(judgeDomain({ APP_URL: "https://wastenot.example.com/" }), "wastenot.example.com");
  assert.equal(judgeDomain({ JUDGE_DOMAIN: "a.example.com", APP_URL: "https://b.example.com" }), "a.example.com");
});

test("there is no judge domain on localhost, on an IP address or when nothing is set", () => {
  assert.equal(judgeDomain({}), null);
  assert.equal(judgeDomain({ APP_URL: "http://localhost:3000" }), null);
  assert.equal(judgeDomain({ APP_URL: "http://192.168.1.20:3000" }), null);
  assert.equal(judgeDomain({ APP_URL: "http://[::1]:3000" }), null);
  assert.equal(judgeDomain({ APP_URL: "not a url at all" }), null);
});

test("a phone host is *.localhost or seller|buyer|kitchen|admin of the domain", () => {
  assert.equal(isJudgePhoneHost("seller.localhost:3000", null), true);
  assert.equal(isJudgePhoneHost("seller.demo.example.com", "demo.example.com"), true);
  assert.equal(isJudgePhoneHost("SELLER.demo.example.com:443", "demo.example.com"), true);
  assert.equal(isJudgePhoneHost("demo.example.com", "demo.example.com"), false);
  assert.equal(isJudgePhoneHost("www.demo.example.com", "demo.example.com"), false);
  assert.equal(isJudgePhoneHost("seller.demo.example.com", null), false);
  assert.equal(isJudgePhoneHost("seller.other.com", "demo.example.com"), false);
});

test("the three phones can be shown on localhost and on the judge domain, not elsewhere", () => {
  assert.equal(canShowPhones("localhost", null), true);
  assert.equal(canShowPhones("kitchen.localhost", null), true);
  assert.equal(canShowPhones("demo.example.com", "demo.example.com"), true);
  assert.equal(canShowPhones("www.demo.example.com", "demo.example.com"), true);
  assert.equal(canShowPhones("demo.example.com", null), false);
  assert.equal(canShowPhones("other.com", "demo.example.com"), false);
  assert.equal(canShowPhones("evildemo.example.com", "demo.example.com"), false);
});

test("a phone address follows the host of the page", () => {
  assert.equal(phoneHostname("seller", "localhost", "demo.example.com"), "seller.localhost");
  assert.equal(phoneHostname("seller", "demo.example.com", "demo.example.com"), "seller.demo.example.com");
  assert.equal(phoneHostname("buyer", "www.demo.example.com", "demo.example.com"), "buyer.demo.example.com");
});
