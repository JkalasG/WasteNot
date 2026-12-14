/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Nothing is sent: the push service is replaced by a function that records.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type webpush from "web-push";
import { getDb } from "../../src/lib/db";
import { pushNotification, savePushDevice, vapidKeys } from "../../src/lib/push";

const db = () => getDb();
const tag = `push-${Date.now()}`;
const lot = "00000000-0000-4000-8000-000000000000";
let buyerId: string;

before(async () => {
  const buyer = await db().business.create({
    data: {
      name: "Buyer",
      role: "BUYER",
      type: "DINER",
      email: `buyer-${tag}@test.invalid`,
      passwordHash: "unused",
      verified: true,
      country: "BO",
      currency: "BOB",
      timezone: "America/La_Paz",
      latitude: 60,
      longitude: 30,
    },
  });
  buyerId = buyer.id;
});

after(async () => {
  await db().business.deleteMany({ where: { id: buyerId } });
  await db().$disconnect();
});

test("each device reads it in its language, and a dropped one is forgotten", async () => {
  const device = (name: string) => ({
    endpoint: `https://fcm.googleapis.com/fcm/send/${name}-${tag}`,
    keys: { p256dh: "p".repeat(87), auth: "a".repeat(22) },
  });
  await savePushDevice(buyerId, device("spanish"), "es");
  await savePushDevice(buyerId, device("english"), "en");
  await savePushDevice(buyerId, device("gone"), "en");
  // The same browser subscribing again is one device.
  await savePushDevice(buyerId, device("spanish"), "es");

  const sent = new Map<string, { body: string; href: string }>();
  const send = (async (subscription, payload) => {
    if (subscription.endpoint.includes("gone")) throw Object.assign(new Error("Gone"), { statusCode: 410 });
    sent.set(subscription.endpoint.split("/").at(-1)!.split("-")[0]!, JSON.parse(String(payload)));
    return { statusCode: 201, body: "", headers: {} };
  }) as typeof webpush.sendNotification;

  await pushNotification(
    buyerId,
    {
      type: "PRICE_DROP",
      lotId: lot,
      params: { title: "Pan", name: "Horno", price: 10, currency: "BOB", distanceKm: 1.2, reasons: ["near"] },
    },
    send,
  );

  assert.match(sent.get("spanish")!.body, /«Pan» de Horno bajó a Bs\s10,00\.\nA 1,2\skm · muy cerca/);
  assert.match(sent.get("english")!.body, /Horno/);
  assert.equal(sent.get("english")!.href, `/buyer/lots/${lot}`);
  assert.equal(await db().pushSubscription.count({ where: { businessId: buyerId } }), 2);
});

test("the signing keys are created once", async () => {
  assert.deepEqual(await vapidKeys(), await vapidKeys());
});
