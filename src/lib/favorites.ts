import { getDb } from "./db";
import { isUuid } from "./ids";

export async function setFavorite(buyerId: string, sellerId: string, follow: boolean) {
  if (!isUuid(sellerId)) return false;
  const db = getDb();
  if (!follow) {
    await db.favorite.deleteMany({ where: { buyerId, sellerId } });
    return true;
  }
  const seller = await db.business.findFirst({ where: { id: sellerId, role: "SELLER" }, select: { id: true } });
  if (!seller) return false;
  // Following twice is the same as once.
  await db.favorite.createMany({ data: [{ buyerId, sellerId }], skipDuplicates: true });
  return true;
}

export function listFavorites(buyerId: string) {
  return getDb().favorite.findMany({
    where: { buyerId },
    select: { sellerId: true, seller: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
}
