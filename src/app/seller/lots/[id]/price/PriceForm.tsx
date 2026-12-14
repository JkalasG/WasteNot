"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PriceAdvice } from "@/components/PriceAdvice";
import { PriceModeFields } from "@/components/PriceModeFields";
import { useServerNow } from "@/hooks/useServerNow";
import type { LotCategory, PriceMode } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { currentPrice, type SalesHistory } from "@/lib/pricing";
import { parseDecimal } from "@/lib/units";
import { updatePrice, type PriceState } from "./actions";

type Props = {
  lot: {
    id: string;
    category: LotCategory;
    currency: string;
    referencePrice: number;
    basePrice: string;
    minPrice: string;
    priceMode: PriceMode;
    publishedAt: number;
    pickupEnd: number;
    promo: { price: number; endsAt: number } | null;
  };
  country: string;
  history: SalesHistory;
  serverNow: number;
};

export function PriceForm({ lot, country, history, serverNow }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [state, formAction, pending] = useActionState<PriceState, FormData>(updatePrice.bind(null, lot.id), {});
  const [price, setPrice] = useState(lot.basePrice);
  const [priceMode, setPriceMode] = useState(lot.priceMode);
  const [minPrice, setMinPrice] = useState(lot.minPrice);
  const now = useServerNow(serverNow);
  const money = (amount: number) => formatMoney(amount, lot.currency, locale, country);

  const typed = parseDecimal(price);
  // What a buyer would pay right now with the values on screen.
  const visible =
    typed === null
      ? null
      : currentPrice(
          {
            mode: priceMode,
            basePrice: typed,
            minPrice: parseDecimal(minPrice),
            publishedAt: new Date(lot.publishedAt),
            pickupEnd: new Date(lot.pickupEnd),
            currency: lot.currency,
            promo: lot.promo && { price: lot.promo.price, endsAt: new Date(lot.promo.endsAt) },
          },
          now,
        );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  const error = (field: string) => {
    const key = state.errors?.[field];
    return (
      key && (
        <span role="alert" className="mt-1 block text-sm font-medium text-red-800">
          {t(`errors.${key as "required"}`)}
        </span>
      )
    );
  };

  return (
    <form method="post" onSubmit={submit} noValidate className="card space-y-4">
      <p className="text-sm" suppressHydrationWarning>
        {t("price.reference", { price: money(lot.referencePrice) })}
      </p>
      <label className="block text-sm font-semibold">
        {t("lot.price", { currency: lot.currency })}
        <input
          name="price"
          inputMode="decimal"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className="field"
        />
        {error("price")}
      </label>
      <PriceAdvice
        category={lot.category}
        referencePrice={lot.referencePrice}
        price={typed}
        pickupEnd={new Date(lot.pickupEnd)}
        now={now}
        currency={lot.currency}
        country={country}
        history={history}
        onUse={(value) => setPrice(String(value))}
      />
      <PriceModeFields
        mode={priceMode}
        onMode={setPriceMode}
        minPrice={minPrice}
        onMinPrice={setMinPrice}
        currency={lot.currency}
        error={error("minPrice")}
      />
      {visible !== null && (
        <p className="font-semibold text-forest" suppressHydrationWarning>
          {t("price.buyersSee", { price: money(visible) })}
        </p>
      )}
      {error("form")}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("price.save")}
      </button>
    </form>
  );
}
