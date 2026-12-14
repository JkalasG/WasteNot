"use server";

import { revalidatePath } from "next/cache";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { donate } from "@/lib/donations";
import { isUuid } from "@/lib/ids";
import { removeFromGeoIndex } from "@/lib/geo-index";
import { publishEvent } from "@/lib/live-feed";

/** Only while nobody is reserving it; the condition makes that safe against races. */
export async function withdrawLot(lotId: string) {
  const seller = await requireRole("SELLER");

  const { count } = await getDb().flashLot.updateMany({
    where: { id: String(lotId), sellerId: seller.id, status: "AVAILABLE" },
    data: { status: "WITHDRAWN" },
  });
  if (count) {
    await removeFromGeoIndex(String(lotId));
    await publishEvent({ type: "LOT_REMOVED", lotId: String(lotId) });
  }
  revalidatePath("/seller");
}

export async function donateLot(lotId: string) {
  const seller = await requireRole("SELLER");
  if (canPublish(seller) && isUuid(lotId)) await donate(seller.id, lotId);
  revalidatePath("/seller", "layout");
}
