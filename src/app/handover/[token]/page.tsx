import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { LiveList } from "@/app/reservations/LiveList";
import { HandoverForm } from "@/app/reservations/[id]/HandoverForm";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { needsTemperature } from "@/lib/handover";
import { isPaid } from "@/lib/payments";

/** Where the buyer's QR leads. Looking at it changes nothing. */
export default async function HandoverPage({ params }: { params: Promise<{ token: string }> }) {
  const seller = await requireRole("SELLER");
  const { token } = await params;
  const t = await getTranslations();
  const locale = await getLocale();
  const reservation = await getDb().reservation.findFirst({
    where: { qrToken: token, lot: { sellerId: seller.id } },
    include: { lot: true, buyer: { select: { name: true } } },
  });

  if (!reservation) {
    return (
      <p role="alert" className="notice-error mx-auto max-w-xl">
        {t("handover.errors.notFound")}
      </p>
    );
  }

  const { lot, status, method, paymentStatus } = reservation;
  const total = reservation.agreedPrice.toNumber() + reservation.deliveryFee.toNumber();
  const problem =
    status === "COMPLETED"
      ? "alreadyDone"
      : status !== "CONFIRMED" && status !== "IN_TRANSIT"
        ? "closed"
        : !isPaid(paymentStatus)
          ? "notPaid"
          : method === "DELIVERY" && status !== "IN_TRANSIT"
            ? "notOnWay"
            : null;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <LiveList />
      <h1 className="text-2xl font-bold text-forest">{t("handover.title")}</h1>
      <div className="card space-y-1">
        <p className="text-lg font-bold">{lot.title}</p>
        <p>{reservation.buyer.name}</p>
        <p className="tabular-nums">{formatMoney(total, reservation.currency, locale, seller.country)}</p>
        <p className="text-sm font-semibold">{t(`enums.PaymentStatus.${paymentStatus}`)}</p>
      </div>
      {problem ? (
        <p role="status" className={problem === "alreadyDone" ? "notice-success" : "notice-warning"}>
          {t(`handover.errors.${problem}`)}
        </p>
      ) : (
        <HandoverForm
          token={token}
          reservationId={reservation.id}
          temperatureUnit={needsTemperature(lot.storage) ? (seller.unitSystem === "IMPERIAL" ? "°F" : "°C") : null}
        />
      )}
      <Link href={`/reservations/${reservation.id}`} className="block text-center font-semibold underline">
        {t("myLots.viewReservation")}
      </Link>
    </div>
  );
}
