import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/format";
import { pricingOf, activePromo } from "@/lib/lot-pricing";
import { salesHistory } from "@/lib/price-history";
import { regularPrice } from "@/lib/pricing";
import { toZonedInput } from "@/lib/time";
import { cancelScheduled } from "./actions";
import { PriceForm } from "./PriceForm";
import { ScheduleForm } from "./ScheduleForm";

async function findEditable(id: string, sellerId: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const now = new Date();
  const lot = await getDb().flashLot.findFirst({
    where: { id, sellerId, status: "AVAILABLE", donatedAt: null, pickupEnd: { gt: now } },
    include: { priceChanges: { orderBy: { createdAt: "desc" }, take: 10 }, ...activePromo(now) },
  });
  if (!lot) return null;
  const scheduled = await getDb().scheduledPrice.findMany({
    where: { lotId: lot.id, status: { in: ["PENDING", "ACTIVE"] } },
    orderBy: { startsAt: "asc" },
  });
  return { lot, scheduled, serverNow: now.getTime() };
}

export default async function EditPricePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string; scheduled?: string }>;
}) {
  const seller = await requireRole("SELLER");
  const found = canPublish(seller) ? await findEditable((await params).id, seller.id) : null;
  if (!found) redirect("/seller");

  const { lot, scheduled, serverNow } = found;
  const query = await searchParams;
  const t = await getTranslations();
  const locale = await getLocale();
  const money = (amount: number) => formatMoney(amount, lot.currency, locale, seller.country);
  const time = (date: Date) => formatDateTime(date, seller.timezone, locale);
  const input = (instant: number) => toZonedInput(new Date(instant), seller.timezone);
  const editing = scheduled.find((item) => item.id === query.edit && item.status === "PENDING");
  // Sensible defaults: in a quarter of an hour, for half an hour, inside the pick-up window.
  const start = Math.min(serverNow + 15 * 60_000, lot.pickupEnd.getTime() - 60_000);
  const end = Math.min(start + 30 * 60_000, lot.pickupEnd.getTime());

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
          promo: lot.scheduledPrices[0]
            ? { price: lot.scheduledPrices[0].price.toNumber(), endsAt: lot.scheduledPrices[0].endsAt!.getTime() }
            : null,
        }}
      />

      <section className="card space-y-3">
        <h2 className="font-bold text-forest">{t("schedule.title")}</h2>
        {query.scheduled && (
          <p role="status" className="notice-success">
            {t("schedule.saved")}
          </p>
        )}
        {scheduled.length === 0 && <p className="text-sm">{t("schedule.empty")}</p>}
        <ul className="divide-y divide-forest/10 text-sm tabular-nums">
          {scheduled.map((item) => (
            <li key={item.id} className="py-2">
              <p className="flex justify-between gap-3">
                <strong>{t(`enums.ScheduledPriceKind.${item.kind}`)}</strong>
                <strong>{money(item.price.toNumber())}</strong>
              </p>
              <p>{item.endsAt ? `${time(item.startsAt)} → ${time(item.endsAt)}` : time(item.startsAt)}</p>
              <p className="flex flex-wrap items-center gap-x-4">
                <span className="text-xs font-semibold">{t(`enums.ScheduledPriceStatus.${item.status}`)}</span>
                {item.status === "PENDING" && (
                  <Link href={`?edit=${item.id}`} className="py-1 font-semibold underline">
                    {t("schedule.edit")}
                  </Link>
                )}
                <ConfirmButton
                  label={t("schedule.cancel")}
                  confirmLabel={t("schedule.confirmCancel")}
                  action={cancelScheduled.bind(null, item.id)}
                />
              </p>
            </li>
          ))}
        </ul>
        <ScheduleForm
          key={editing?.id ?? "new"}
          lotId={lot.id}
          editId={editing?.id ?? null}
          currency={lot.currency}
          country={seller.country}
          regularPrice={regularPrice(pricingOf(lot), new Date(serverNow))}
          limits={{ min: input(serverNow), max: input(lot.pickupEnd.getTime()) }}
          initial={{
            kind: editing?.kind ?? "PROMO",
            price: editing?.price.toFixed(2) ?? "",
            startsAt: input(editing?.startsAt.getTime() ?? start),
            endsAt: input(editing?.endsAt?.getTime() ?? end),
          }}
        />
      </section>
      <section className="card">
        <h2 className="font-bold text-forest">{t("price.history")}</h2>
        <ul className="mt-2 space-y-1 text-sm tabular-nums">
          {lot.priceChanges.map((change) => (
            <li key={change.id} className="flex justify-between gap-3">
              <span>
                {time(change.createdAt)}
                {` · ${t(`enums.PriceChangeSource.${change.source}`)}`}
              </span>
              <strong>{money(change.newPrice.toNumber())}</strong>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
