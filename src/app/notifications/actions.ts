"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness, requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { applySuggestion, dismissAlert, donateFromAlert } from "@/lib/no-sale";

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
