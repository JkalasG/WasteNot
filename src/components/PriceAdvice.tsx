"use client";

import { useLocale, useTranslations } from "next-intl";
import type { LotCategory } from "@/generated/prisma/enums";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/format";
import { discountOf, isOutsideSuggestedRange, recommendPrice, type SalesHistory } from "@/lib/pricing";

type Props = {
  category: LotCategory | null;
  referencePrice: number | null;
  price: number | null;
  pickupEnd: Date | null;
  now: Date;
  currency: string;
  country: string;
  history: SalesHistory;
  onUse: (price: number) => void;
};

/** What the system would charge and why. The seller decides. */
export function PriceAdvice({ category, referencePrice, price, pickupEnd, now, currency, country, history, onUse }: Props) {
  const t = useTranslations();
  const locale = useLocale();

  const advice =
    category && referencePrice && pickupEnd && pickupEnd > now
      ? recommendPrice({ referencePrice, category, currency, pickupEnd, now, history })
      : null;
  const unusual = price && referencePrice && price < referencePrice && isOutsideSuggestedRange(price, referencePrice);

  const reason = () => {
    if (advice!.salesCount) return t("price.reasonHistory", { count: advice!.salesCount });
    const time = formatDuration(advice!.hoursLeft * 3_600_000);
    return advice!.perishable
      ? t("price.reasonPerishable", { time, category: t(`enums.LotCategory.${category!}`) })
      : t("price.reasonTime", { time });
  };

  return (
    <div aria-live="polite" className="space-y-2">
      {advice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-fresh/10 px-3 py-2">
          <p className="min-w-0 flex-1 text-sm" suppressHydrationWarning>
            <strong className="block text-forest">
              {t("price.suggested", {
                price: formatMoney(advice.price, currency, locale, country),
                discount: advice.discountPercent,
              })}
            </strong>
            {reason()}
          </p>
          <button type="button" onClick={() => onUse(advice.price)} className="chip">
            {t("price.use")}
          </button>
        </div>
      ) : (
        <p className="text-sm opacity-70">{t("price.needData")}</p>
      )}
      {unusual ? (
        <p role="status" className="notice-warning">
          {t("price.outsideRange", { discount: Math.round(discountOf(price, referencePrice) * 100) })}
        </p>
      ) : null}
    </div>
  );
}
