import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { FollowButton } from "@/components/FollowButton";
import { LivePrice } from "@/components/LivePrice";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Reputation } from "@/components/Reputation";
import { canReceiveDonations, canReserve } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { distanceKm } from "@/lib/distance";
import { formatDateTime, formatDistance, formatMoney, formatWeight } from "@/lib/format";
import { activePromo, livePricing } from "@/lib/lot-pricing";
import { reputationOf } from "@/lib/ratings";
import { celsiusToFahrenheit } from "@/lib/units";
import { ReserveButton } from "./ReserveButton";

async function findAvailable(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const now = new Date();
  const lot = await getDb().flashLot.findFirst({
    where: { id, status: { in: ["AVAILABLE", "LOCKED"] }, pickupEnd: { gt: now } },
    include: { seller: { omit: { passwordHash: true } }, ...activePromo(now) },
  });
  return lot && { lot, serverNow: now.getTime() };
}

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const buyer = await requireRole("BUYER");
  const { id } = await params;
  const found = await findAvailable(id);
  const t = await getTranslations();
  const locale = await getLocale();

  const back = (
    <Link href="/buyer" className="text-sm font-semibold underline">
      {t("market.back")}
    </Link>
  );

  if (!found) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {back}
        <p role="status" className="notice-warning">
          {t("market.gone")}
        </p>
      </div>
    );
  }

  const { lot, serverNow } = found;
  const { seller } = lot;
  const following = await getDb().favorite.count({ where: { buyerId: buyer.id, sellerId: seller.id } });
  const distance = distanceKm(buyer, seller);
  const reputation = (await reputationOf([seller.id])).get(seller.id);
  const delivers = lot.offersDelivery && seller.offersDelivery && distance <= (seller.deliveryRadiusKm ?? 0);
  // Times in the zone where the food is; units in the ones the buyer reads.
  const time = (date: Date) => formatDateTime(date, seller.timezone, locale);
  const temperature =
    buyer.unitSystem === "IMPERIAL"
      ? `${celsiusToFahrenheit(lot.storageTempC.toNumber())} °F`
      : `${lot.storageTempC.toNumber()} °C`;
  const frozen = lot.status === "LOCKED" ? lot.lockedPrice!.toNumber() : null;
  const pricing =
    frozen === null ? livePricing(lot) : { ...livePricing(lot), mode: "MANUAL" as const, basePrice: frozen, promo: null };
  const amount = lot.unit === "KG" ? "" : `${lot.quantity} ${t(`enums.QuantityUnit.${lot.unit}`).toLowerCase()} · `;
  const allergens = lot.allergens.map((allergen) => t(`enums.Allergen.${allergen}`)).join(", ");

  const sheet = [
    [t("market.quantity"), `${amount}${formatWeight(lot.quantityKg.toNumber(), buyer.unitSystem, locale)}`],
    [t("lot.storage"), t(`enums.StorageType.${lot.storage}`)],
    [t("market.temperature"), temperature],
    [t("lot.itemState"), t(`enums.ItemState.${lot.itemState}`)],
    ...(lot.freshness ? [[t("lot.visualState"), t(`enums.Freshness.${lot.freshness}`)]] : []),
    [t("lot.prepared"), time(lot.preparedAt)],
    [t("lot.allergens"), allergens || t("market.noneDeclared")],
    [t("lot.limit"), time(lot.expiresAt)],
    [t("lot.pickupStart"), time(lot.pickupStart)],
    [t("lot.pickupEnd"), time(lot.pickupEnd)],
  ];

  return (
    <article className="mx-auto max-w-xl space-y-4">
      <LiveRefresh lotId={lot.id} />
      {back}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/uploads/${lot.photoPath}`} alt={lot.title} className="h-64 w-full rounded-2xl object-cover" />
      <div>
        <h1 className="text-2xl font-bold text-forest">{lot.title}</h1>
        <p className="text-sm">{t(`enums.LotCategory.${lot.category}`)}</p>
      </div>
      <LivePrice country={seller.country} serverNow={serverNow} referencePrice={lot.referencePrice.toNumber()} pricing={pricing} />

      {frozen !== null && lot.lockedById === buyer.id ? (
        <Link href={`/buyer/lots/${lot.id}/reserve`} className="btn-primary block text-center">
          {t("reservation.continue")}
        </Link>
      ) : frozen !== null ? (
        <button type="button" disabled className="btn-primary w-full">
          {t("enums.LotStatus.LOCKED")}
        </button>
      ) : lot.donatedAt && !canReceiveDonations(buyer) ? (
        <p className="notice-warning">{t("donation.onlyKitchens")}</p>
      ) : canReserve(buyer) ? (
        <ReserveButton lotId={lot.id} pricing={pricing} country={seller.country} serverNow={serverNow} />
      ) : (
        <p className="notice-warning">{t("panel.cannotReserve")}</p>
      )}

      <section className="card">
        <h2 className="font-bold text-forest">{t("lot.safety")}</h2>
        <dl className="mt-2 divide-y divide-forest/10 text-sm">
          {sheet.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-1.5">
              <dt>{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-forest">{seller.name}</h2>
          <FollowButton sellerId={seller.id} following={following > 0} />
        </div>
        {reputation && <Reputation score={reputation} />}
        <p>{`${seller.address ?? ""} · ${formatDistance(distance, buyer.unitSystem, locale)}`}</p>
        <p className="font-semibold">
          {delivers && lot.donatedAt
            ? t("donation.freeDelivery")
            : delivers
            ? t("market.deliveryFee", {
                fee: formatMoney(seller.deliveryFee?.toNumber() ?? 0, lot.currency, locale, seller.country),
              })
            : t("market.pickupOnly")}
        </p>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${seller.latitude},${seller.longitude}`}
          target="_blank"
          rel="noreferrer"
          className="btn-primary block text-center"
        >
          {t("market.directions")}
        </a>
      </section>
    </article>
  );
}
