import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { LiveList } from "./LiveList";

export default async function ReservationsPage() {
  const business = await requireBusiness();
  const t = await getTranslations();
  const locale = await getLocale();
  const reservations = await getDb().reservation.findMany({
    where: { OR: [{ buyerId: business.id }, { lot: { sellerId: business.id } }] },
    include: {
      buyer: { select: { name: true } },
      lot: { select: { title: true, seller: { select: { name: true, country: true, timezone: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <LiveList />
      <h1 className="text-2xl font-bold text-forest">{t("nav.reservations")}</h1>
      <Link href="/receipts" className="inline-block text-sm font-semibold underline">
        {t("receipt.history")}
      </Link>
      {reservations.length === 0 && <p className="card">{t("reservation.empty")}</p>}
      <ul className="web-cols space-y-3">
        {reservations.map((reservation) => {
          const { lot } = reservation;
          const total = reservation.agreedPrice.toNumber() + reservation.deliveryFee.toNumber();
          return (
            <li key={reservation.id}>
              <Link href={`/reservations/${reservation.id}`} className="card block !p-4 hover:border-forest">
                <span className="flex justify-between gap-3">
                  <strong className="truncate">{lot.title}</strong>
                  <strong className="shrink-0 tabular-nums">
                    {formatMoney(total, reservation.currency, locale, lot.seller.country)}
                  </strong>
                </span>
                <span className="block text-sm">
                  {business.id === reservation.buyerId ? lot.seller.name : reservation.buyer.name}
                  {` · ${t(`enums.FulfillmentMethod.${reservation.method}`)}`}
                </span>
                <span className="mt-1 flex justify-between gap-3 text-xs">
                  <span className="rounded-full bg-forest/10 px-2 py-0.5 font-semibold">
                    {t(`enums.ReservationStatus.${reservation.status}`)}
                    {["PENDING_SELLER", "CONFIRMED", "IN_TRANSIT"].includes(reservation.status) &&
                      ` · ${t(`enums.PaymentStatus.${reservation.paymentStatus}`)}`}
                  </span>
                  <span>{formatDateTime(reservation.createdAt, lot.seller.timezone, locale)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
