import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { distanceKm } from "@/lib/distance";
import { isUuid } from "@/lib/ids";
import { toZonedInput } from "@/lib/time";
import { ConfirmForm } from "./ConfirmForm";

async function findHeld(lotId: string, buyerId: string) {
  const now = new Date();
  const lot = await getDb().flashLot.findFirst({
    where: { id: lotId, status: "LOCKED", lockedById: buyerId, lockedUntil: { gt: now } },
    include: { seller: { omit: { passwordHash: true } } },
  });
  return lot && { lot, now: now.getTime() };
}

export default async function ReservePage({ params }: { params: Promise<{ id: string }> }) {
  const buyer = await requireRole("BUYER");
  const { id } = await params;
  const held = isUuid(id) ? await findHeld(id, buyer.id) : null;
  if (!held) redirect(`/buyer/lots/${id}`);

  const { lot, now } = held;
  const { seller } = lot;
  const t = await getTranslations("reservation");
  const delivers =
    lot.offersDelivery && seller.offersDelivery && distanceKm(buyer, seller) <= (seller.deliveryRadiusKm ?? 0);
  const input = (instant: number) => toZonedInput(new Date(instant), seller.timezone);
  const earliest = Math.max(lot.pickupStart.getTime(), now);
  const suggested = Math.min(Math.max(earliest, now + 30 * 60_000), lot.pickupEnd.getTime());

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-forest">{t("title", { title: lot.title })}</h1>
      <ConfirmForm
        lotId={lot.id}
        price={lot.lockedPrice!.toNumber()}
        deliveryFee={delivers ? (lot.donatedAt ? 0 : (seller.deliveryFee?.toNumber() ?? 0)) : null}
        currency={lot.currency}
        country={seller.country}
        lockedUntil={lot.lockedUntil!.getTime()}
        serverNow={now}
        pickup={{ value: input(suggested), min: input(earliest), max: input(lot.pickupEnd.getTime()) }}
      />
    </div>
  );
}
