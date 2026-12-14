"use client";

import { useLocale, useTranslations } from "next-intl";
import { useDynamicLotPricing, type LivePricing } from "@/hooks/useDynamicLotPricing";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/format";

type Props = { pricing: LivePricing; referencePrice: number; country: string; serverNow: number };

export function LivePrice({ pricing, referencePrice, country, serverNow }: Props) {
  const t = useTranslations("price");
  const locale = useLocale();
  const { price, level, msLeft, promoMsLeft } = useDynamicLotPricing(pricing, serverNow);
  const money = (amount: number) => formatMoney(amount, pricing.currency, locale, country);
  const urgent = level !== "NORMAL";

  return (
    <div className="tabular-nums">
      <p suppressHydrationWarning>
        {price === 0 ? (
          <strong className="mr-1 rounded-md bg-donation px-1.5 text-white">{t("donation")}</strong>
        ) : (
          <strong className="text-base text-forest">{money(price)}</strong>
        )}{" "}
        <s className="opacity-60">{money(referencePrice)}</s>
      </p>
      {promoMsLeft > 0 && (
        <p className="mr-1 inline-block rounded-md bg-fresh/30 px-1.5 text-xs font-bold text-forest" suppressHydrationWarning>
          {t("promo", { time: formatDuration(promoMsLeft) })}
        </p>
      )}
      <p
        data-level={level}
        className={`mt-0.5 inline-block rounded-md px-1.5 text-xs font-semibold ${urgent ? "bg-amber/25" : "bg-forest/5"}`}
        suppressHydrationWarning
      >
        {msLeft > 0 ? t("timeLeft", { level: t(`level.${level}`), time: formatDuration(msLeft) }) : t("closed")}
      </p>
    </div>
  );
}
