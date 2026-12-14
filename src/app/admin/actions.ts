"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-data";
import { isUuid } from "@/lib/ids";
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
