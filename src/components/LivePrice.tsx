"use client";

import { useLocale, useTranslations } from "next-intl";
import { useDynamicLotPricing, type LivePricing } from "@/hooks/useDynamicLotPricing";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/format";

type Props = { pricing: LivePricing; referencePrice: number; country: string; serverNow: number };

export function LivePrice({ pricing, referencePrice, country, serverNow }: Props) {
  const t = useTranslations("price");
  const locale = useLocale();
  const { price, level, msLeft } = useDynamicLotPricing(pricing, serverNow);
  const money = (amount: number) => formatMoney(amount, pricing.currency, locale, country);
  const urgent = level !== "NORMAL";

  return (
    <div className="tabular-nums">
      <p suppressHydrationWarning>
        <strong className="text-base text-forest">{money(price)}</strong>{" "}
        <s className="opacity-60">{money(referencePrice)}</s>
      </p>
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
