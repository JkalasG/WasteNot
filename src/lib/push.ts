/**
 * Push to the devices of a business. The notification is already saved when this
 * runs, so a push that fails is logged and never breaks what caused it.
 */
import { createTranslator } from "next-intl";
import webpush from "web-push";
import type { Locale } from "@/i18n/config";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { getDb } from "./db";
import { notificationContent } from "./notification-text";
import type { PushSubscriptionInput } from "./push-schema";

const messages = { en, es };
const settingKey = "vapid";
const maxDevices = 20;

type Keys = { publicKey: string; privateKey: string };

/** Created by the installation the first time, so there is nothing to configure. */
export async function vapidKeys(): Promise<Keys> {
  const db = getDb();
  const saved = await db.appSetting.findUnique({ where: { key: settingKey } });
  if (saved) return saved.value as Keys;

  // Another process may be doing the same: the first one saved wins.
  await db.appSetting.createMany({
    data: [{ key: settingKey, value: { ...webpush.generateVAPIDKeys() } }],
    skipDuplicates: true,
  });
  return (await db.appSetting.findUniqueOrThrow({ where: { key: settingKey } })).value as Keys;
}

export async function savePushDevice(businessId: string, input: PushSubscriptionInput, locale: Locale) {
  const db = getDb();
  const data = { businessId, p256dh: input.keys.p256dh, auth: input.keys.auth, locale };
  const { id } = await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { endpoint: input.endpoint, ...data },
    update: data,
    select: { id: true },
  });
  const older = await db.pushSubscription.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
    skip: maxDevices,
    select: { id: true },
  });
  if (older.length) await db.pushSubscription.deleteMany({ where: { id: { in: older.map((device) => device.id) } } });
  return id;
}

export async function pushNotification(
  businessId: string,
  item: { type: string; params: unknown; lotId: string | null },
  send: typeof webpush.sendNotification = webpush.sendNotification,
) {
  try {
    const db = getDb();
    const devices = await db.pushSubscription.findMany({ where: { businessId } });
    if (!devices.length) return;

    const reader = await db.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { role: true, country: true, unitSystem: true },
    });
    const appUrl = process.env.APP_URL;
    const vapidDetails = {
      subject: appUrl?.startsWith("https://") ? appUrl : "mailto:push@wastenot.invalid",
      ...(await vapidKeys()),
    };

    await Promise.all(
      devices.map(async (device) => {
        const t = createTranslator({ locale: device.locale, messages: messages[device.locale] });
        const { title, detail, href } = notificationContent(t, device.locale, reader, item);
        try {
          await send(
            { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
            JSON.stringify({ body: detail ? `${title}\n${detail}` : title, href }),
            { vapidDetails, TTL: 3600, timeout: 5000 },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          // The browser dropped the subscription: forget it.
          if (status === 404 || status === 410) await db.pushSubscription.deleteMany({ where: { id: device.id } });
          else console.error("[push]", status ?? (error as Error).message);
        }
      }),
    );
  } catch (error) {
    console.error("[push]", (error as Error).message);
  }
}
