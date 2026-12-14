"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { requireBusiness, requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { applySuggestion, dismissAlert, donateFromAlert } from "@/lib/no-sale";
import { savePushDevice } from "@/lib/push";
import { forgetPushDevice, rememberPushDevice } from "@/lib/push-device";
import { pushSubscriptionSchema } from "@/lib/push-schema";

export async function markAllRead() {
  const business = await requireBusiness();
  const { count } = await getDb().notification.updateMany({
    where: { businessId: business.id, readAt: null },
    data: { readAt: new Date() },
  });
  // Refreshes the counter in the header.
  if (count) revalidatePath("/", "layout");
}

export async function applyAlert(notificationId: string) {
  const seller = await requireRole("SELLER");
  if (isUuid(notificationId)) await applySuggestion(seller.id, notificationId);
  revalidatePath("/", "layout");
}

export async function ignoreAlert(notificationId: string) {
  const seller = await requireRole("SELLER");
  if (isUuid(notificationId)) await dismissAlert(seller.id, notificationId);
  revalidatePath("/", "layout");
}

export async function donateAlert(notificationId: string) {
  const seller = await requireRole("SELLER");
  if (isUuid(notificationId)) await donateFromAlert(seller.id, notificationId);
  revalidatePath("/", "layout");
}

export async function subscribePush(subscription: unknown) {
  const business = await requireBusiness();
  const parsed = pushSubscriptionSchema.safeParse(subscription);
  if (!parsed.success) return false;
  await rememberPushDevice(await savePushDevice(business.id, parsed.data, (await getLocale()) as Locale));
  revalidatePath("/notifications");
  return true;
}

export async function unsubscribePush() {
  await requireBusiness();
  await forgetPushDevice();
  revalidatePath("/notifications");
}
