"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LotCard } from "@/components/LotCard";
import { MarketMap } from "@/components/MarketMap";
import { useLiveFeed } from "@/hooks/useLiveFeed";
import { useServerNow } from "@/hooks/useServerNow";
import type { LotCategory } from "@/generated/prisma/enums";
import { formatDistance, type UnitSystem } from "@/lib/format";
import { filterLots, groupBySeller, type MarketLot } from "@/lib/market-filters";
import { kmPerMile } from "@/lib/regions";
import { parseDecimal } from "@/lib/units";

const categories: LotCategory[] = ["VEGETABLES", "PROTEINS", "DAIRY", "BAKERY", "PREPARED_BASES"];

type Props = {
  lots: MarketLot[];
  center: { latitude: number; longitude: number };
  units: UnitSystem;
  currency: string;
  radiusChoices: number[];
  serverNow: number;
};

export function MarketView({ lots, center, units, currency, radiusChoices, serverNow }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [view, setView] = useState<"map" | "list">("map");
  const [category, setCategory] = useState<LotCategory | null>(null);
  const [radius, setRadius] = useState(Math.max(...radiusChoices));
  const [maxPrice, setMaxPrice] = useState("");
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [newIds, setNewIds] = useState<string[]>([]);
  const refreshTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = useServerNow(serverNow);

  // Several events in a row cause a single reload of the data; filters and map stay.
  const refresh = () => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => router.refresh(), 300);
  };
  useLiveFeed((event) => {
    if (event.type === "LOT_CREATED") setNewIds((ids) => [...ids, event.lotId]);
    refresh();
  }, refresh);

  const perUnit = units === "IMPERIAL" ? kmPerMile : 1;
  const radiusKm = radius * perUnit;
  const visible = filterLots(lots, { category, radiusKm, maxPrice: parseDecimal(maxPrice), deliveryOnly }, now);
  const pins = groupBySeller(visible).map(({ seller, count, level }) => ({ ...seller, count, level }));
  const listed = view === "map" ? visible.filter((lot) => lot.seller.id === selected) : visible;
  // Newly posted lots go first.
  const ordered = [...listed].sort((a, b) => Number(newIds.includes(b.id)) - Number(newIds.includes(a.id)));

  const toggle = (label: string, checked: boolean, onChange: () => void, key?: string) => (
    <label key={key ?? label} className="chip shrink-0">
      <input type="checkbox" checked={checked} onChange={onChange} className="sr-only" />
      {label}
    </label>
  );

  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2 overflow-x-auto p-1">
        {toggle(t("market.all"), category === null, () => setCategory(null))}
        {categories.map((option) =>
          toggle(t(`enums.LotCategory.${option}`), category === option, () => setCategory(option), option),
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">
          {t("market.radius")}
          <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="field">
            {radiusChoices.map((choice) => (
              <option key={choice} value={choice}>
                {formatDistance(choice * perUnit, units, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          {t("market.maxPrice", { currency })}
          <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} inputMode="decimal" className="field" />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {toggle(t("market.deliveryOnly"), deliveryOnly, () => setDeliveryOnly(!deliveryOnly))}
        <div className="flex gap-2">
          {(["map", "list"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className="chip aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white"
            >
              {t(`market.${option}`)}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="text-sm font-semibold">
        {t("market.count", { count: visible.length })}
      </p>

      {view === "map" && (
        <MarketMap center={center} radiusKm={radiusKm} pins={pins} selected={selected} onSelect={setSelected} />
      )}
      {view === "map" && ordered.length === 0 && visible.length > 0 && <p className="text-sm">{t("market.tapMarker")}</p>}
      {visible.length === 0 && <p className="card">{t("market.empty")}</p>}

      <ul className="grid gap-3 sm:grid-cols-2">
        {ordered.map((lot) => (
          <LotCard key={lot.id} lot={lot} units={units} serverNow={serverNow} isNew={newIds.includes(lot.id)} />
        ))}
      </ul>
    </div>
  );
}
