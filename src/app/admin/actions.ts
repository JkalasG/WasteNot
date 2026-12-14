"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { approve } from "@/lib/registration";

export async function approveBusiness(businessId: string) {
  await requireRole("ADMIN");
  if (isUuid(businessId)) await approve(businessId);
  revalidatePath("/", "layout");
}
