"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-data";
import { resolveDispute } from "@/lib/disputes";
import { isUuid } from "@/lib/ids";
import { getDb } from "@/lib/db";
import { parseFreshnessForm, saveFreshnessSettings } from "@/lib/freshness-settings";
import { reportOnPhoto } from "@/lib/photo-report";
import { approve } from "@/lib/registration";

export async function approveBusiness(businessId: string) {
  await requireRole("ADMIN");
  if (isUuid(businessId)) await approve(businessId);
  revalidatePath("/", "layout");
}

export async function restartDemo() {
  await requireRole("ADMIN");
  if (!isDemoMode()) return;
  await resetDemo();
  revalidatePath("/", "layout");
  redirect("/admin?reset=1");
}

export async function settleDispute(reservationId: string, formData: FormData) {
  await requireRole("ADMIN");
  await resolveDispute(reservationId, String(formData.get("resolution") ?? ""));
  revalidatePath("/", "layout");
}

/** Lets the administrator see the models at work without publishing a lot. */
export async function testPhoto(formData: FormData) {
  await requireRole("ADMIN");
  return reportOnPhoto(formData);
}

export async function saveFreshness(formData: FormData) {
  await requireRole("ADMIN");
  const settings = parseFreshnessForm(formData);
  if (!settings) redirect("/admin?freshness=invalid");
  await saveFreshnessSettings(getDb(), settings);
  revalidatePath("/", "layout");
  redirect("/admin?freshness=saved");
}
