import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Reputation } from "@/components/Reputation";
import { ScanVoucher } from "@/components/ScanVoucher";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { maxNoteLength, needsTemperature } from "@/lib/handover";
import { isUuid } from "@/lib/ids";
import { isPaid } from "@/lib/payments";
import { reputationOf } from "@/lib/ratings";
import { celsiusToFahrenheit } from "@/lib/units";
import { answerDelivery, cancel, reportNoShow, sendDelivery } from "../actions";
import { LiveList } from "../LiveList";
import { HandoverForm } from "./HandoverForm";
import { PaymentSection } from "./PaymentSection";
import { RatingSection } from "./RatingSection";
import { ReceptionForm } from "./ReceptionForm";
import { Tracking } from "./Tracking";
import { Voucher } from "./Voucher";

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
      receptionCheck: true,
      receipt: { select: { id: true } },
      ratings: { where: { raterId: businessId }, select: { id: true } },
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
  const open = status === "PENDING_SELLER" || status === "CONFIRMED" || status === "IN_TRANSIT";
  const handing = status === "CONFIRMED" || status === "IN_TRANSIT";
  const imperial = business.unitSystem === "IMPERIAL";
  const degrees = (celsius: number) => (imperial ? `${celsiusToFahrenheit(celsius)} °F` : `${celsius} °C`);
  const check = reservation.receptionCheck;
  const money = (amount: number) => formatMoney(amount, reservation.currency, locale, seller.country);
  const time = (date: Date) => formatDateTime(date, seller.timezone, locale);
  const price = reservation.agreedPrice.toNumber();
  const fee = reservation.deliveryFee.toNumber();

  const reputation = (await reputationOf([other.id])).get(other.id);

  const rows = [
    ...(reservation.isDonation ? [[t("donation.type"), t("donation.label")]] : []),
    [t("reservation.how"), t(`enums.FulfillmentMethod.${method}`)],
    ...(reservation.pickupAt ? [[t("reservation.pickupAt"), time(reservation.pickupAt)]] : []),
    [t("reservation.price"), money(price)],
    ...(method === "DELIVERY" ? [[t("reservation.fee"), money(fee)]] : []),
    [t("reservation.total"), money(price + fee)],
    [t("reservation.createdAt"), time(reservation.createdAt)],
    ...(reservation.pickedUpAt ? [[t("handover.deliveredAt"), time(reservation.pickedUpAt)]] : []),
    ...(reservation.handoverTempC ? [[t("handover.temperatureRecorded"), degrees(reservation.handoverTempC.toNumber())]] : []),
  ];

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <LiveList />
      <Link href="/reservations" className="text-sm font-semibold underline">
        {t("reservation.back")}
      </Link>
      <h1 className="text-2xl font-bold text-forest">{lot.title}</h1>
      <p role="status" className={handing || status === "COMPLETED" ? "notice-success" : "notice-warning"}>
        <strong>{t(`enums.ReservationStatus.${status}`)}</strong>
        {status === "PENDING_SELLER" && ` · ${t("reservation.waiting")}`}
      </p>

      {(open || status === "COMPLETED") && (
        <Tracking status={status} paymentStatus={reservation.paymentStatus} method={method} />
      )}
      {!selling && handing && <Voucher token={reservation.qrToken} code={reservation.shortCode} />}

      {selling && handing && (
        <section className="card space-y-3 text-sm">
          <h2 className="text-base font-bold text-forest">{t("handover.title")}</h2>
          {!isPaid(reservation.paymentStatus) ? (
            <p>{t("handover.errors.notPaid")}</p>
          ) : method === "DELIVERY" && status === "CONFIRMED" ? (
            <form action={sendDelivery.bind(null, reservation.id)}>
              <button type="submit" className="btn-primary w-full">
                {t("handover.sendNow")}
              </button>
            </form>
          ) : (
            <>
              <p>{t("handover.sellerHow")}</p>
              <ScanVoucher />
              <HandoverForm
                reservationId={reservation.id}
                temperatureUnit={needsTemperature(lot.storage) ? (imperial ? "°F" : "°C") : null}
              />
            </>
          )}
        </section>
      )}

      {reservation.receipt && (
        <Link href={`/receipts/${reservation.receipt.id}`} className="btn-primary block text-center">
          {t("receipt.view")}
        </Link>
      )}

      {status === "COMPLETED" && (check || !selling) && (
        <section className="card space-y-2 text-sm">
          <h2 className="text-base font-bold text-forest">{t("reception.title")}</h2>
          {check ? (
            <>
              <p className={check.weightOk && check.conditionOk ? "notice-success" : "notice-warning"}>
                {t(check.weightOk && check.conditionOk ? "reception.allGood" : "reception.problem")}
              </p>
              {!check.weightOk && <p>{t("reception.weightBad")}</p>}
              {!check.conditionOk && <p>{t("reception.conditionBad")}</p>}
              {check.note && <p className="whitespace-pre-wrap">{check.note}</p>}
              {check.resolvedAt && <p className="notice-success whitespace-pre-wrap">{`${t("reception.resolved")} ${check.resolution}`}</p>}
              {check.photoPath && (
                <a
                  href={`/api/reception/${reservation.id}/photo`}
                  target="_blank"
                  rel="noreferrer"
                  className="block font-semibold underline"
                >
                  {t("reception.viewPhoto")}
                </a>
              )}
            </>
          ) : (
            <ReceptionForm reservationId={reservation.id} maxLength={maxNoteLength} />
          )}
        </section>
      )}

      {status === "COMPLETED" && (
        <RatingSection reservationId={reservation.id} buying={!selling} done={reservation.ratings.length > 0} />
      )}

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
        {reputation && <Reputation score={reputation} />}
        {other.address && <p>{other.address}</p>}
        {other.phone && (
          <a href={`tel:${other.phone}`} className="underline">
            {other.phone}
          </a>
        )}
        {open && (selling ? method === "DELIVERY" : method === "PICKUP") && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${other.latitude},${other.longitude}`}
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
          {!(selling && status === "PENDING_SELLER") && (selling || status !== "IN_TRANSIT") && (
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
