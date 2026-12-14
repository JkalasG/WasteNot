import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { describeReceipt, receiptNumber, type ReceiptSnapshot } from "@/lib/receipt";

/**
 * Public on purpose: whoever holds the note can check it. It shows only what
 * proves authenticity — no payment proof, tax numbers, addresses or phones.
 */
export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations();
  const receipt = await getDb().receipt.findUnique({ where: { verificationToken: token } });

  if (!receipt) {
    return (
      <p role="alert" className="notice-error mx-auto max-w-xl">
        {t("receipt.invalid")}
      </p>
    );
  }

  const snapshot = receipt.snapshot as ReceiptSnapshot;
  const { total, date } = describeReceipt(t, await getLocale(), snapshot);
  const rows = [
    [t("receipt.number"), receiptNumber(receipt.number)],
    ...(snapshot.isDonation ? [[t("donation.type"), t("donation.label")]] : []),
    [t("handover.deliveredAt"), date],
    [t("reservation.seller"), snapshot.seller.name],
    [t("reservation.buyer"), snapshot.buyer.name],
    [t("receipt.description"), snapshot.lot.title],
    [t("reservation.total"), total],
  ];

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <p role="status" className="notice-success font-semibold">
        {t("receipt.valid")}
      </p>
      <dl className="card divide-y divide-forest/10 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-1.5">
            <dt>{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-center text-sm font-semibold">{t("receipt.disclaimer")}</p>
    </div>
  );
}
