import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { LivePrice } from "./LivePrice";
import { Reputation } from "./Reputation";
import { formatDistance, type UnitSystem } from "@/lib/format";
import type { MarketLot } from "@/lib/market-filters";

type Props = { lot: MarketLot; units: UnitSystem; serverNow: number; isNew: boolean };

export function LotCard({ lot, units, serverNow, isNew }: Props) {
  const t = useTranslations("market");
  const locale = useLocale();

  return (
    <li>
      <Link href={`/buyer/lots/${lot.id}`} className="card flex gap-3 !p-3 hover:border-forest">
        {/* Served by an authenticated route, which next/image cannot fetch. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/uploads/${lot.photoPath}`} alt="" className="size-24 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1 text-sm">
          <h3 className="truncate font-bold">
            {isNew && <span className="mr-1 rounded bg-fresh px-1.5 text-xs text-forest">{t("new")}</span>}
            {lot.title}
          </h3>
          <p className="truncate" suppressHydrationWarning>
            {`${lot.seller.name} · ${formatDistance(lot.distanceKm, units, locale)}`}
          </p>
          {lot.seller.reputation && <Reputation score={lot.seller.reputation} />}
          <LivePrice
            pricing={lot.pricing}
            referencePrice={lot.referencePrice}
            country={lot.seller.country}
            serverNow={serverNow}
          />
          {lot.delivers && <span className="ml-1 text-xs font-semibold text-forest">{t("delivery")}</span>}
          {lot.hold && (
            <span className="ml-1 rounded bg-amber/30 px-1.5 text-xs font-semibold">
              {t(lot.hold === "mine" ? "heldByYou" : "held")}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
