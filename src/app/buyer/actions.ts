"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { setFavorite } from "@/lib/favorites";

export async function followSeller(sellerId: string, follow: boolean) {
  const buyer = await requireRole("BUYER");
  await setFavorite(buyer.id, sellerId, follow === true);
  revalidatePath("/", "layout");
}
