"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { LotCard } from "@/components/LotCard";
import { MarketMap } from "@/components/MarketMap";
import { useLiveFeed } from "@/hooks/useLiveFeed";
import { useServerNow } from "@/hooks/useServerNow";
import type { LotCategory } from "@/generated/prisma/enums";
import { formatDuration } from "@/lib/duration";
import { formatDistance, formatMoney, type UnitSystem } from "@/lib/format";
import {
  filterLots,
  groupBySeller,
  type MarketLot,
  type VisibleLot,
} from "@/lib/market-filters";
import type { PriceLevel } from "@/lib/pricing";
import { kmPerMile } from "@/lib/regions";
import { parseDecimal } from "@/lib/units";

const categories: LotCategory[] = [
  "VEGETABLES",
  "PROTEINS",
  "DAIRY",
  "BAKERY",
  "PREPARED_BASES",
];
const levelRank: Record<PriceLevel, number> = {
  NORMAL: 0,
  FLASH: 1,
  LAST_HOUR: 2,
};

type Sort = "nearest" | "urgent";

/** The lot closest to closing: the most urgent level first, then the earliest pickup end. */
function mostUrgent(lots: VisibleLot[]) {
  const open = lots.filter((lot) => lot.hold !== "other");
  return [...open].sort(
    (a, b) =>
      levelRank[b.level] - levelRank[a.level] ||
      new Date(a.pricing.pickupEnd).getTime() -
        new Date(b.pricing.pickupEnd).getTime(),
  )[0];
}

type Props = {
  lots: MarketLot[];
  center: { latitude: number; longitude: number };
  units: UnitSystem;
  currency: string;
  radiusChoices: number[];
  serverNow: number;
};

export function MarketView({
  lots,
  center,
  units,
  currency,
  radiusChoices,
  serverNow,
}: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [view, setView] = useState<"map" | "list">("map");
  const [sort, setSort] = useState<Sort>("nearest");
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
  const visible = filterLots(
    lots,
    { category, radiusKm, maxPrice: parseDecimal(maxPrice), deliveryOnly },
    now,
  );

  const nearestSeller = [...visible].sort(
    (a, b) => a.distanceKm - b.distanceKm,
  )[0]?.seller.id;
  const pins = groupBySeller(visible).map(({ seller, ...pin }) => ({
    ...seller,
    ...pin,
    nearest: seller.id === nearestSeller,
  }));

  // The card on the map: the lot of the chosen pin, or else the one closest to closing.
  const urgent = mostUrgent(visible);
  const spotlight =
    (selected &&
      mostUrgent(visible.filter((lot) => lot.seller.id === selected))) ||
    urgent;
  const spotlightIsPick = Boolean(selected) && spotlight !== urgent;

  const urgency = (lot: VisibleLot) =>
    levelRank[lot.level] * -1e13 + new Date(lot.pricing.pickupEnd).getTime();
  const byOrder = (a: VisibleLot, b: VisibleLot) =>
    // Newly posted lots go first, then the chosen order.
    Number(newIds.includes(b.id)) - Number(newIds.includes(a.id)) ||
    (sort === "nearest"
      ? a.distanceKm - b.distanceKm
      : urgency(a) - urgency(b));
  const ordered = [...visible].sort(byOrder);
  // On the map, the lots of the chosen pin come first.
  const listed =
    view === "map" && selected
      ? [
          ...ordered.filter((lot) => lot.seller.id === selected),
          ...ordered.filter((lot) => lot.seller.id !== selected),
        ]
      : ordered;

  const toggle = (
    label: string,
    checked: boolean,
    onChange: () => void,
    key?: string,
  ) => (
    <label key={key ?? label} className="chip shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      {label}
    </label>
  );

  const segment = <V extends string>(
    value: V,
    options: { value: V; label: string }[],
    onChange: (next: V) => void,
    label: string,
  ) => (
    <div className="seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mt-3 space-y-2.5">
      {/* The fade on the right says that the row scrolls. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,#000_92%,transparent)] [scrollbar-width:none]">
        {toggle(t("market.all"), category === null, () => setCategory(null))}
        {categories.map((option) =>
          toggle(
            t(`enums.LotCategory.${option}`),
            category === option,
            () => setCategory(option),
            option,
          ),
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block text-xs font-bold text-slate-600">
          {t("market.radius")}
          <select
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="field-sm text-base text-slate-ink"
          >
            {radiusChoices.map((choice) => (
              <option key={choice} value={choice}>
                {formatDistance(choice * perUnit, units, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-bold text-slate-600">
          {t("market.maxPrice", { currency })}
          <input
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            inputMode="decimal"
            className="field-sm text-base text-slate-ink"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {segment(
          sort,
          [
            { value: "nearest", label: t("market.sortNearest") },
            { value: "urgent", label: t("market.sortUrgent") },
          ],
          setSort,
          t("market.sortLabel"),
        )}
        <label className="chip-sm">
          <input
            type="checkbox"
            checked={deliveryOnly}
            onChange={() => setDeliveryOnly(!deliveryOnly)}
            className="sr-only"
          />
          {t("market.deliveryOnly")}
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p role="status" className="px-1 text-sm font-extrabold text-forest">
          {t("market.count", { count: visible.length })}
        </p>
        {segment(
          view,
          [
            { value: "map", label: t("market.map") },
            { value: "list", label: t("market.list") },
          ],
          setView,
          t("market.viewLabel"),
        )}
      </div>

      {visible.length === 0 && <p className="card">{t("market.empty")}</p>}

      <div
        className={`market-grid space-y-2.5 ${view === "list" ? "is-list" : ""}`}
      >
        {view === "map" && (
          <div className="market-map-col relative isolate">
            <MarketMap
              center={center}
              radiusKm={radiusKm}
              pins={pins}
              selected={selected}
              onSelect={setSelected}
            />
            {spotlight && (
              <Link
                href={`/buyer/lots/${spotlight.id}`}
                className="absolute inset-x-2 bottom-2 z-[1001] flex items-center gap-2.5 rounded-2xl border border-forest/10 bg-white/95 p-2 shadow-[0_8px_24px_rgb(0_0_0/0.25)] backdrop-blur"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/uploads/${spotlight.photoPath}`}
                  alt=""
                  className="size-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="flex flex-wrap items-center gap-1">
                    <span className="rounded-md bg-[#c92a2a] px-1.5 py-px font-extrabold text-white uppercase">
                      {t(
                        spotlightIsPick
                          ? "market.selected"
                          : "market.mostUrgent",
                      )}
                    </span>
                    {spotlight.seller.id === nearestSeller && (
                      <span className="rounded-md bg-fresh px-1.5 py-px font-extrabold text-forest uppercase">
                        {t("market.sortNearest")}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-sm font-extrabold">
                    {spotlight.title}
                  </p>
                  <p
                    className="truncate text-slate-500"
                    suppressHydrationWarning
                  >
                    {`${spotlight.seller.name} · ${formatDistance(spotlight.distanceKm, units, locale)}`}
                  </p>
                </div>
                <div className="shrink-0 text-right leading-tight tabular-nums">
                  <p
                    className="text-base font-extrabold text-forest"
                    suppressHydrationWarning
                  >
                    {spotlight.price === 0
                      ? t("price.donation")
                      : formatMoney(
                          spotlight.price,
                          spotlight.pricing.currency,
                          locale,
                          spotlight.seller.country,
                        )}
                  </p>
                  <p
                    className="text-[11px] font-bold text-[#c92a2a]"
                    suppressHydrationWarning
                  >
                    {formatDuration(
                      new Date(spotlight.pricing.pickupEnd).getTime() -
                        now.getTime(),
                    )}
                  </p>
                </div>
              </Link>
            )}
          </div>
        )}

        <ul className="lot-list grid gap-2.5">
          {listed.map((lot) => (
            <LotCard
              key={lot.id}
              lot={lot}
              units={units}
              serverNow={serverNow}
              isNew={newIds.includes(lot.id)}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
