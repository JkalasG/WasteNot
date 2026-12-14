import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { salesHistory } from "@/lib/price-history";
import { PriceForm } from "./PriceForm";

async function findEditable(id: string, sellerId: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const now = new Date();
  const lot = await getDb().flashLot.findFirst({
    where: { id, sellerId, status: "AVAILABLE", pickupEnd: { gt: now } },
    include: { priceChanges: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  return lot && { lot, serverNow: now.getTime() };
}

export default async function EditPricePage({ params }: { params: Promise<{ id: string }> }) {
  const seller = await requireRole("SELLER");
  const found = canPublish(seller) ? await findEditable((await params).id, seller.id) : null;
  if (!found) redirect("/seller");

  const { lot, serverNow } = found;
  const t = await getTranslations();
  const locale = await getLocale();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/seller" className="text-sm font-semibold underline">
        {t("price.back")}
      </Link>
      <h1 className="text-2xl font-bold text-forest">{t("price.editTitle", { title: lot.title })}</h1>
      <PriceForm
        country={seller.country}
        history={await salesHistory(lot.currency)}
        serverNow={serverNow}
        lot={{
          id: lot.id,
          category: lot.category,
          currency: lot.currency,
          referencePrice: lot.referencePrice.toNumber(),
          basePrice: lot.basePrice.toFixed(2),
          minPrice: lot.minPrice?.toFixed(2) ?? "",
          priceMode: lot.priceMode,
          publishedAt: lot.publishedAt.getTime(),
          pickupEnd: lot.pickupEnd.getTime(),
        }}
      />
      <section className="card">
        <h2 className="font-bold text-forest">{t("price.history")}</h2>
        <ul className="mt-2 space-y-1 text-sm tabular-nums">
          {lot.priceChanges.map((change) => (
            <li key={change.id} className="flex justify-between gap-3">
              <span>
                {formatDateTime(change.createdAt, seller.timezone, locale)}
                {` · ${t(`enums.PriceChangeSource.${change.source}`)}`}
              </span>
              <strong>{formatMoney(change.newPrice.toNumber(), lot.currency, locale, seller.country)}</strong>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
