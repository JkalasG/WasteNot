"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Only while nobody is reserving it; the condition makes that safe against races. */
export async function withdrawLot(lotId: string) {
  const seller = await requireRole("SELLER");

  await getDb().flashLot.updateMany({
    where: { id: String(lotId), sellerId: seller.id, status: "AVAILABLE" },
    data: { status: "WITHDRAWN" },
  });
  revalidatePath("/seller");
}
