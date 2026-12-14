import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { answerDelivery, cancel, reportNoShow } from "../actions";
import { LiveList } from "../LiveList";
import { PaymentSection } from "./PaymentSection";

/** Only the two parties of a reservation can open it. */
async function findMine(id: string, businessId: string) {
  if (!isUuid(id)) return null;
  const contact = { select: { id: true, name: true, phone: true, address: true, latitude: true, longitude: true } } as const;
  const reservation = await getDb().reservation.findFirst({
    where: { id, OR: [{ buyerId: businessId }, { lot: { sellerId: businessId } }] },
    include: {
      buyer: contact,
      lot: { include: { seller: { omit: { passwordHash: true } } } },
      paymentProofs: { orderBy: { uploadedAt: "desc" }, take: 1 },
    },
  });
  return reservation && { reservation, windowClosed: reservation.lot.pickupEnd <= new Date() };
}

export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const business = await requireBusiness();
  const found = await findMine((await params).id, business.id);
  if (!found) notFound();

  const { reservation, windowClosed } = found;
  const { lot, buyer, status, method } = reservation;
  const { seller } = lot;
  const t = await getTranslations();
  const locale = await getLocale();
  const selling = business.id === seller.id;
  const other = selling ? buyer : seller;
  const open = status === "PENDING_SELLER" || status === "CONFIRMED";
  const money = (amount: number) => formatMoney(amount, reservation.currency, locale, seller.country);
  const time = (date: Date) => formatDateTime(date, seller.timezone, locale);
  const price = reservation.agreedPrice.toNumber();
  const fee = reservation.deliveryFee.toNumber();

  const rows = [
    [t("reservation.how"), t(`enums.FulfillmentMethod.${method}`)],
    ...(reservation.pickupAt ? [[t("reservation.pickupAt"), time(reservation.pickupAt)]] : []),
    [t("reservation.price"), money(price)],
    ...(method === "DELIVERY" ? [[t("reservation.fee"), money(fee)]] : []),
    [t("reservation.total"), money(price + fee)],
    [t("reservation.createdAt"), time(reservation.createdAt)],
  ];

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <LiveList />
      <Link href="/reservations" className="text-sm font-semibold underline">
        {t("reservation.back")}
      </Link>
      <h1 className="text-2xl font-bold text-forest">{lot.title}</h1>
      <p role="status" className={status === "CONFIRMED" ? "notice-success" : "notice-warning"}>
        <strong>{t(`enums.ReservationStatus.${status}`)}</strong>
        {status === "PENDING_SELLER" && ` · ${t("reservation.waiting")}`}
      </p>

      <dl className="card divide-y divide-forest/10 text-sm tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-1.5">
            <dt>{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {(open || reservation.paymentProofs.length > 0) && (
        <PaymentSection
          reservation={reservation}
          proof={reservation.paymentProofs[0] ?? null}
          selling={selling}
          total={money(price + fee)}
          instructions={seller.paymentInstructions}
        />
      )}

      <section className="card space-y-1 text-sm">
        <h2 className="font-bold text-forest">{t(selling ? "reservation.buyer" : "reservation.seller")}</h2>
        <p className="font-semibold">{other.name}</p>
        {other.address && <p>{other.address}</p>}
        {other.phone && (
          <a href={`tel:${other.phone}`} className="underline">
            {other.phone}
          </a>
        )}
        {!selling && method === "PICKUP" && open && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${seller.latitude},${seller.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="btn-primary !mt-3 block text-center"
          >
            {t("market.directions")}
          </a>
        )}
      </section>

      {open && ["IN_REVIEW", "CONFIRMED"].includes(reservation.paymentStatus) && (
        <p className="text-xs">{t("payment.refunds")}</p>
      )}

      {open && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          {selling && status === "PENDING_SELLER" && (
            <>
              <form action={answerDelivery.bind(null, reservation.id, true)}>
                <button type="submit" className="btn-primary">
                  {t("reservation.accept")}
                </button>
              </form>
              <ConfirmButton
                label={t("reservation.reject")}
                confirmLabel={t("reservation.confirmReject")}
                action={answerDelivery.bind(null, reservation.id, false)}
              />
            </>
          )}
          {selling && status === "CONFIRMED" && method === "PICKUP" && windowClosed && (
            <ConfirmButton
              label={t("reservation.noShow")}
              confirmLabel={t("reservation.confirmNoShow")}
              action={reportNoShow.bind(null, reservation.id)}
            />
          )}
          {!(selling && status === "PENDING_SELLER") && (
            <ConfirmButton
              label={t("reservation.cancel")}
              confirmLabel={t("reservation.confirmCancel")}
              action={cancel.bind(null, reservation.id)}
            />
          )}
        </div>
      )}
    </div>
  );
}
