import type { LotCategory } from "@/generated/prisma/enums";
import { getDb } from "./db";
import { median, type SalesHistory } from "./pricing";

/** Median sold/reference price per category, from completed sales in one currency. */
export async function salesHistory(currency: string): Promise<SalesHistory> {
  const sales = await getDb().reservation.findMany({
    where: { status: "COMPLETED", isDonation: false, currency },
    select: { agreedPrice: true, lot: { select: { category: true, referencePrice: true } } },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  const ratios = new Map<LotCategory, number[]>();
  for (const { agreedPrice, lot } of sales) {
    const list = ratios.get(lot.category) ?? [];
    list.push(agreedPrice.toNumber() / lot.referencePrice.toNumber());
    ratios.set(lot.category, list);
  }

  return Object.fromEntries(
    [...ratios].map(([category, list]) => [category, { ratio: median(list), count: list.length }]),
  );
}
