/**
 * Saves the steps of automatic prices so history and lists stay current.
 * Whoever charges must still call `currentPrice`: this runs every few seconds.
 */
import { getDb } from "./db";
import { currentPrice } from "./pricing";

export async function applyAutoPrices(now: Date) {
  const db = getDb();
  const lots = await db.flashLot.findMany({
    where: { status: "AVAILABLE", priceMode: "AUTO", pickupEnd: { gt: now } },
  });

  for (const lot of lots) {
    const price = currentPrice(
      {
        mode: lot.priceMode,
        basePrice: lot.basePrice.toNumber(),
        minPrice: lot.minPrice?.toNumber() ?? null,
        publishedAt: lot.publishedAt,
        pickupEnd: lot.pickupEnd,
        currency: lot.currency,
      },
      now,
    );
    if (price === lot.currentPrice.toNumber()) continue;

    await db.$transaction(async (tx) => {
      // Skipped if the seller edited the lot or someone started reserving it meanwhile.
      const { count } = await tx.flashLot.updateMany({
        where: { id: lot.id, status: "AVAILABLE", currentPrice: lot.currentPrice, basePrice: lot.basePrice },
        data: { currentPrice: price },
      });
      if (count) {
        await tx.priceChange.create({
          data: { lotId: lot.id, oldPrice: lot.currentPrice, newPrice: price, source: "AUTO" },
        });
      }
    });
  }
}
