import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { LivePrice } from "@/components/LivePrice";
import type { LotStatus } from "@/generated/prisma/enums";
import type { CurrentBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney, formatWeight } from "@/lib/format";
import { activePromo, livePricing } from "@/lib/lot-pricing";
import { effectiveStatus } from "@/lib/lot-rules";
import { ConfirmButton } from "@/components/ConfirmButton";
import { donateLot, withdrawLot } from "./actions";

const badge: Record<LotStatus, string> = {
  AVAILABLE: "bg-fresh/20 text-forest",
  LOCKED: "bg-amber/20",
  RESERVED: "bg-amber/20",
  COMPLETED: "bg-forest text-white",
  EXPIRED: "bg-slate-ink/10",
  WITHDRAWN: "bg-slate-ink/10",
};

export async function LotList({ seller }: { seller: CurrentBusiness }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const now = new Date();
  const lots = await getDb().flashLot.findMany({
    where: { sellerId: seller.id },
    include: {
      ...activePromo(now),
      reservations: {
        where: { status: { in: ["PENDING_SELLER", "CONFIRMED", "IN_TRANSIT", "COMPLETED"] } },
        select: { id: true },
      },
    },
    orderBy: { publishedAt: "desc" },
    take: 50,
  });

  if (lots.length === 0) return <p className="card">{t("myLots.empty")}</p>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {lots.map((lot) => {
        const status = effectiveStatus(lot, now);
        const money = (amount: number) => formatMoney(amount, lot.currency, locale, seller.country);
        const amount =
          lot.unit === "KG" ? "" : `${lot.quantity.toString()} ${t(`enums.QuantityUnit.${lot.unit}`).toLowerCase()} · `;

        return (
          <li key={lot.id} className="card flex gap-3 !p-3">
            {/* Served by an authenticated route, which next/image cannot fetch. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/uploads/${lot.photoPath}`} alt="" className="size-24 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1 text-sm">
              <h3 className="truncate font-bold">{lot.title}</h3>
              <p>{`${amount}${formatWeight(lot.quantityKg.toNumber(), seller.unitSystem, locale)}`}</p>
              {status === "AVAILABLE" ? (
                <LivePrice
                  country={seller.country}
                  serverNow={now.getTime()}
                  referencePrice={lot.referencePrice.toNumber()}
                  pricing={livePricing(lot)}
                />
              ) : (
                <p className="tabular-nums">
                  <strong className="text-base text-forest">{money(lot.currentPrice.toNumber())}</strong>{" "}
                  <s className="opacity-60">{money(lot.referencePrice.toNumber())}</s>
                </p>
              )}
              <p className="text-xs">{t("myLots.pickupUntil", { time: formatDateTime(lot.pickupEnd, seller.timezone, locale) })}</p>
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${badge[status]}`}>
                {t(`enums.LotStatus.${status}`)}
              </span>
              {lot.donatedAt && (
                <span className="ml-1 inline-block rounded-full bg-donation px-2 py-0.5 text-xs font-semibold text-white">
                  {t("donation.label")}
                </span>
              )}
              {seller.verified && (
                <div className="mt-1 flex flex-wrap items-center gap-x-4">
                  {status === "AVAILABLE" && !lot.donatedAt && (
                    <Link href={`/seller/lots/${lot.id}/price`} className="py-1 font-semibold underline">
                      {t("myLots.editPrice")}
                    </Link>
                  )}
                  <Link href={`/seller/new?from=${lot.id}`} className="py-1 font-semibold underline">
                    {t("myLots.repeat")}
                  </Link>
                  {status === "AVAILABLE" && !lot.donatedAt && lot.expiresAt > now && (
                    <ConfirmButton
                      label={t("donation.give")}
                      confirmLabel={t("donation.confirm")}
                      action={donateLot.bind(null, lot.id)}
                    />
                  )}
                  {status === "AVAILABLE" && (
                    <ConfirmButton
                      label={t("myLots.withdraw")}
                      confirmLabel={t("myLots.confirmWithdraw")}
                      action={withdrawLot.bind(null, lot.id)}
                    />
                  )}
                  {lot.reservations[0] && (
                    <Link href={`/reservations/${lot.reservations[0].id}`} className="py-1 font-semibold underline">
                      {t("myLots.viewReservation")}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
