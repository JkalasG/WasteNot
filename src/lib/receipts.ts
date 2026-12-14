import { getDb } from "./db";
import { isUuid } from "./ids";
import type { ReceiptSnapshot } from "./receipt";

/** The notes of one business, as buyer or as seller. */
const partyTo = (businessId: string) => ({ OR: [{ buyerId: businessId }, { lot: { sellerId: businessId } }] });

export async function listReceipts(businessId: string) {
  const receipts = await getDb().receipt.findMany({
    where: { reservation: partyTo(businessId) },
    include: { reservation: { select: { buyerId: true } } },
    orderBy: { number: "desc" },
    take: 100,
  });
  return receipts.map((receipt) => ({ ...receipt, snapshot: receipt.snapshot as ReceiptSnapshot }));
}

export async function findReceipt(id: string, businessId: string) {
  if (!isUuid(id)) return null;
  const receipt = await getDb().receipt.findFirst({ where: { id, reservation: partyTo(businessId) } });
  return receipt && { ...receipt, snapshot: receipt.snapshot as ReceiptSnapshot };
}
