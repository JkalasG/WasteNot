import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../messages/en.json";
import es from "../messages/es.json";
import * as enums from "../src/generated/prisma/enums";
import { pickLocale } from "../src/i18n/config";

function keys(node: object, prefix = ""): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [prefix + key] : keys(value, `${prefix}${key}.`),
  );
}

test("both languages define the same keys", () => {
  assert.deepEqual(keys(es).sort(), keys(en).sort());
});

test("the saved choice is kept", () => {
  assert.equal(pickLocale("es"), "es");
  assert.equal(pickLocale("en"), "en");
});

test("the app opens in English, whatever the browser language is", () => {
  assert.equal(pickLocale(undefined), "en");
  assert.equal(pickLocale("xx"), "en");
});

test("every stored enum value has a translation", () => {
  // Language names the interface itself, so it needs no label.
  const stored = Object.entries(enums).filter(([name]) => name !== "Language");
  for (const [name, values] of stored) {
    const labels = (en.enums as Record<string, Record<string, string>>)[name];
    assert.deepEqual(Object.keys(labels ?? {}).sort(), Object.keys(values).sort(), name);
  }
});
