import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/demo";
import { defaultStorage } from "@/lib/lot-rules";
import { salesHistory } from "@/lib/price-history";
import { toZonedInput } from "@/lib/time";
import { kgToPounds } from "@/lib/units";
import { LotForm, type LotDefaults } from "./LotForm";

/** From the next five-minute mark, for two hours. */
function defaultWindow(now = Date.now()) {
  const step = 5 * 60_000;
  const start = Math.ceil(now / step) * step;
  return { serverNow: now, start: new Date(start), end: new Date(start + 2 * 3_600_000) };
}

/** `?from=<lotId>` repeats an earlier lot; photo, temperature and times are asked again. */
export default async function NewLotPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const seller = await requireRole("SELLER");
  if (!canPublish(seller)) redirect("/seller");

  const t = await getTranslations("lot");
  const { from } = await searchParams;
  const imperial = seller.unitSystem === "IMPERIAL";
  // Only the seller's own lots can be copied.
  const previous =
    from && /^[0-9a-f-]{36}$/.test(from)
      ? await getDb().flashLot.findFirst({ where: { id: from, sellerId: seller.id } })
      : null;

  const { serverNow, start, end } = defaultWindow();
  const weight = (kg: number) => String(imperial ? kgToPounds(kg) : kg);

  const defaults: LotDefaults = {
    title: previous?.title ?? "",
    category: previous?.category ?? null,
    unit: previous?.unit ?? "KG",
    quantity: !previous
      ? ""
      : previous.unit === "KG"
        ? weight(previous.quantity.toNumber())
        : previous.quantity.toString(),
    weight: previous ? weight(previous.quantityKg.toNumber()) : "",
    referencePrice: previous?.referencePrice.toFixed(2) ?? "",
    price: previous?.basePrice.toFixed(2) ?? "",
    priceMode: previous?.priceMode ?? "MANUAL",
    minPrice: previous?.minPrice?.toFixed(2) ?? "",
    itemState: previous?.itemState ?? null,
    storage: previous?.storage ?? defaultStorage.VEGETABLES,
    allergens: previous?.allergens ?? [],
    noAllergens: previous ? previous.allergens.length === 0 : false,
    offersDelivery: seller.offersDelivery && (previous?.offersDelivery ?? false),
    donationAllowed: previous?.donationAllowed ?? false,
    pickupStart: toZonedInput(start, seller.timezone),
    pickupEnd: toZonedInput(end, seller.timezone),
  };

  return (
    <div className="new-lot mx-auto max-w-xl space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-forest">{t(previous ? "repeatTitle" : "newTitle")}</h1>
        <Link href="/seller" className="shrink-0 text-sm font-bold text-forest underline">
          {t("myLots")}
        </Link>
      </div>
      <LotForm
        key={previous?.id ?? "new"}
        defaults={defaults}
        currency={seller.currency}
        country={seller.country}
        timeZone={seller.timezone}
        history={await salesHistory(seller.currency)}
        serverNow={serverNow}
        imperial={imperial}
        sellerDelivers={seller.offersDelivery}
        withSamples={isDemoMode()}
      />
    </div>
  );
}
