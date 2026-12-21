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
      <Link
        href={`/buyer/lots/${lot.id}`}
        className="card grid grid-cols-[88px_minmax(0,1fr)] gap-3 !p-2.5 transition active:scale-[0.99] hover:border-forest/40"
      >
        {/* Served by an authenticated route, which next/image cannot fetch. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/uploads/${lot.photoPath}`} alt="" className="size-[88px] rounded-2xl object-cover" />
        <div className="min-w-0 text-sm">
          <h3 className="truncate text-[0.95rem] leading-tight font-extrabold">
            {isNew && <span className="mr-1 rounded-md bg-fresh px-1.5 text-xs text-forest">{t("new")}</span>}
            {lot.title}
          </h3>
          <p className="truncate text-xs text-slate-500" suppressHydrationWarning>
            {`${lot.seller.name} · ${formatDistance(lot.distanceKm, units, locale)}`}
          </p>
          {lot.seller.reputation && <Reputation score={lot.seller.reputation} />}
          <LivePrice
            pricing={lot.pricing}
            referencePrice={lot.referencePrice}
            country={lot.seller.country}
            serverNow={serverNow}
          />
          {lot.delivers && <span className="mt-0.5 mr-1 inline-block text-xs font-bold text-forest">{t("delivery")}</span>}
          {lot.hold && (
            <span className="mt-0.5 inline-block rounded-md bg-amber/30 px-1.5 text-xs font-bold">
              {t(lot.hold === "mine" ? "heldByYou" : "held")}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
