"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ScheduledPriceKind } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { roundMoney } from "@/lib/pricing";
import { parseDecimal } from "@/lib/units";
import { saveScheduled, type PriceState } from "./actions";

type Props = {
  lotId: string;
  editId: string | null;
  currency: string;
  country: string;
  /** What buyers pay now without any promotion. */
  regularPrice: number;
  limits: { min: string; max: string };
  initial: { kind: ScheduledPriceKind; price: string; startsAt: string; endsAt: string };
};

const discounts = [10, 15, 25];

export function ScheduleForm({ lotId, editId, currency, country, regularPrice, limits, initial }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [state, formAction, pending] = useActionState<PriceState, FormData>(saveScheduled.bind(null, lotId, editId), {});
  const [kind, setKind] = useState(initial.kind);
  const [price, setPrice] = useState(initial.price);
  const typed = parseDecimal(price);
  const percent = typed !== null && typed > 0 && typed < regularPrice ? Math.round((1 - typed / regularPrice) * 100) : null;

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

  const moment = (name: "startsAt" | "endsAt", label: string) => (
    <label className="block text-sm font-semibold">
      {label}
      <input
        type="datetime-local"
        name={name}
        defaultValue={initial[name]}
        min={limits.min}
        max={limits.max}
        className="field"
      />
      {error(name)}
    </label>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-3 border-t border-forest/10 pt-3">
      <h3 className="font-bold">{t(editId ? "schedule.editing" : "schedule.new")}</h3>
      <fieldset>
        <legend className="text-sm font-semibold">{t("schedule.kind")}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {(["PROMO", "CHANGE"] as const).map((option) => (
            <label key={option} className="chip">
              <input
                type="radio"
                name="kind"
                value={option}
                checked={kind === option}
                onChange={() => setKind(option)}
                className="sr-only"
              />
              {t(`enums.ScheduledPriceKind.${option}`)}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs">{t(kind === "PROMO" ? "schedule.promoHint" : "schedule.changeHint")}</p>
      </fieldset>

      <label className="block text-sm font-semibold">
        {t("schedule.price", { currency })}
        <input name="price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className="field" />
        {error("price")}
      </label>
      {kind === "PROMO" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {discounts.map((discount) => (
            <button
              key={discount}
              type="button"
              onClick={() => setPrice(String(roundMoney(regularPrice * (1 - discount / 100), currency)))}
              className="chip"
            >
              {t("schedule.off", { percent: discount })}
            </button>
          ))}
          <span suppressHydrationWarning>
            {percent === null ? formatMoney(regularPrice, currency, locale, country) : t("schedule.compared", { percent })}
          </span>
        </div>
      )}

      {moment("startsAt", t(kind === "PROMO" ? "schedule.startsAt" : "schedule.changeAt"))}
      {kind === "PROMO" && moment("endsAt", t("schedule.endsAt"))}

      {error("form")}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("schedule.save")}
      </button>
      {editId && (
        <Link href="?" className="block text-center text-sm underline">
          {t("schedule.stopEditing")}
        </Link>
      )}
    </form>
  );
}
