"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useDynamicLotPricing, type LivePricing } from "@/hooks/useDynamicLotPricing";
import { reserveLot } from "@/app/reservations/actions";
import { formatMoney } from "@/lib/format";

type Props = { lotId: string; pricing: LivePricing; country: string; serverNow: number };

export function ReserveButton({ lotId, pricing, country, serverNow }: Props) {
  const t = useTranslations("reservation");
  const locale = useLocale();
  const router = useRouter();
  const { price, msLeft } = useDynamicLotPricing(pricing, serverNow);
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const money = (amount: number) => formatMoney(amount, pricing.currency, locale, country);

  function reserve() {
    startTransition(async () => {
      // The price on screen goes along, so nobody pays one they did not see.
      const result = await reserveLot(lotId, price);
      if (!result || result.ok) return;
      setProblem(
        result.error === "priceChanged" ? t("priceChanged", { price: money(result.price) }) : t(`errors.${result.error}`),
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {problem && (
        <p role="alert" className="notice-warning">
          {problem}
        </p>
      )}
      <button type="button" onClick={reserve} disabled={pending || msLeft === 0} className="btn-primary w-full">
        {t("reserve")}
      </button>
    </div>
  );
}
