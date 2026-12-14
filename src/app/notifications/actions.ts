"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function markAllRead() {
  const business = await requireBusiness();
  const { count } = await getDb().notification.updateMany({
    where: { businessId: business.id, readAt: null },
    data: { readAt: new Date() },
  });
  // Refreshes the counter in the header.
  if (count) revalidatePath("/", "layout");
}
