import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

type Listener = (event: object) => void;

test("the service worker shows a push and opens the app on it", async () => {
  const listeners = new Map<string, Listener>();
  const shown: unknown[] = [];
  const opened: string[] = [];
  const self = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    registration: { showNotification: async (...args: unknown[]) => void shown.push(args) },
    clients: { openWindow: async (url: string) => void opened.push(url) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self });

  const waited: Promise<unknown>[] = [];
  const waitUntil = (promise: Promise<unknown>) => waited.push(promise);
  listeners.get("push")!({ data: { json: () => ({ body: "Pan bajó", href: "/buyer/lots/1" }) }, waitUntil });
  listeners.get("notificationclick")!({ notification: { close() {}, data: { href: "/buyer/lots/1" } }, waitUntil });
  await Promise.all(waited);

  // Objects from the other context have other prototypes.
  assert.deepEqual(JSON.parse(JSON.stringify(shown)), [
    ["WasteNot", { body: "Pan bajó", icon: "/icons/192.png", data: { href: "/buyer/lots/1" } }],
  ]);
  assert.deepEqual(opened, ["/buyer/lots/1"]);
});
