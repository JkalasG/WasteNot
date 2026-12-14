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

test("the saved choice wins over the browser", () => {
  assert.equal(pickLocale("es", "en-US,en;q=0.9"), "es");
});

test("first visit follows browser priority", () => {
  assert.equal(pickLocale(undefined, "es-BO,es;q=0.9,en;q=0.8"), "es");
  assert.equal(pickLocale(undefined, "en;q=0.3, es;q=0.9"), "es");
});

test("unsupported or missing languages fall back to English", () => {
  assert.equal(pickLocale(undefined, "fr-FR,de;q=0.8"), "en");
  assert.equal(pickLocale("xx", null), "en");
});

test("every stored enum value has a translation", () => {
  // Language names the interface itself, so it needs no label.
  const stored = Object.entries(enums).filter(([name]) => name !== "Language");
  for (const [name, values] of stored) {
    const labels = (en.enums as Record<string, Record<string, string>>)[name];
    assert.deepEqual(Object.keys(labels ?? {}).sort(), Object.keys(values).sort(), name);
  }
});
