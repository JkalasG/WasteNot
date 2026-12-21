import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { formatDateTime, formatMoney } from "@/lib/format";
import { receiptNumber } from "@/lib/receipt";
import { listReceipts } from "@/lib/receipts";

export default async function ReceiptsPage() {
  const business = await requireBusiness();
  const t = await getTranslations();
  const locale = await getLocale();
  const receipts = await listReceipts(business.id);

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <Link href="/reservations" className="text-sm font-semibold underline">
        {t("reservation.back")}
      </Link>
      <h1 className="text-2xl font-bold text-forest">{t("receipt.history")}</h1>
      {receipts.length === 0 && <p className="card">{t("receipt.empty")}</p>}
      <ul className="web-cols space-y-3">
        {receipts.map(({ id, number, snapshot, reservation }) => {
          const bought = reservation.buyerId === business.id;
          const { seller, lot } = snapshot;
          return (
            <li key={id}>
              <Link href={`/receipts/${id}`} className="card block !p-4 hover:border-forest">
                <span className="flex justify-between gap-3">
                  <strong className="truncate">{lot.title}</strong>
                  <strong className="shrink-0 tabular-nums">
                    {formatMoney(snapshot.price + snapshot.deliveryFee, snapshot.currency, locale, seller.country)}
                  </strong>
                </span>
                <span className="block text-sm">
                  {`${t(bought ? "receipt.purchase" : "receipt.sale")} · ${bought ? seller.name : snapshot.buyer.name}`}
                </span>
                <span className="mt-1 flex justify-between gap-3 text-xs">
                  <span className="font-mono">{receiptNumber(number)}</span>
                  <span>{formatDateTime(new Date(snapshot.handedAt), seller.timezone, locale)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
