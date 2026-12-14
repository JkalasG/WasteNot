"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useServerNow } from "@/hooks/useServerNow";
import { abandonReservation, confirmLot, type ConfirmState } from "@/app/reservations/actions";
import { formatMoney } from "@/lib/format";

type Props = {
  lotId: string;
  price: number;
  deliveryFee: number | null;
  currency: string;
  country: string;
  lockedUntil: number;
  serverNow: number;
  pickup: { value: string; min: string; max: string };
};

export function ConfirmForm({ lotId, price, deliveryFee, currency, country, lockedUntil, serverNow, pickup }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [state, formAction, pending] = useActionState<ConfirmState, FormData>(confirmLot.bind(null, lotId), {});
  const [method, setMethod] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const seconds = Math.max(0, Math.ceil((lockedUntil - useServerNow(serverNow).getTime()) / 1000));
  const money = (amount: number) => formatMoney(amount, currency, locale, country);
  const fee = method === "DELIVERY" ? (deliveryFee ?? 0) : 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  if (seconds === 0) {
    return (
      <div role="alert" className="notice-warning">
        <p>{t("reservation.errors.lockExpired")}</p>
        <Link href={`/buyer/lots/${lotId}`} className="font-semibold underline">
          {t("reservation.tryAgain")}
        </Link>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="card space-y-4">
      <p role="timer" className="rounded-xl bg-amber/20 px-3 py-2 text-sm font-semibold tabular-nums" suppressHydrationWarning>
        {t("reservation.held", { time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` })}
      </p>

      <fieldset>
        <legend className="text-sm font-semibold">{t("reservation.how")}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {(["PICKUP", "DELIVERY"] as const)
            .filter((option) => option === "PICKUP" || deliveryFee !== null)
            .map((option) => (
              <label key={option} className="chip">
                <input
                  type="radio"
                  name="method"
                  value={option}
                  checked={method === option}
                  onChange={() => setMethod(option)}
                  className="sr-only"
                />
                {t(`enums.FulfillmentMethod.${option}`)}
              </label>
            ))}
        </div>
      </fieldset>

      {method === "PICKUP" ? (
        <label className="block text-sm font-semibold">
          {t("reservation.pickupAt")}
          <input
            type="datetime-local"
            name="pickupAt"
            defaultValue={pickup.value}
            min={pickup.min}
            max={pickup.max}
            required
            className="field"
          />
        </label>
      ) : (
        <p className="text-sm">{t("reservation.deliveryHint")}</p>
      )}

      <dl className="space-y-1 text-sm tabular-nums" suppressHydrationWarning>
        <div className="flex justify-between">
          <dt>{t("reservation.price")}</dt>
          <dd>{money(price)}</dd>
        </div>
        {method === "DELIVERY" && (
          <div className="flex justify-between">
            <dt>{t("reservation.fee")}</dt>
            <dd>{money(fee)}</dd>
          </div>
        )}
        <div className="flex justify-between text-lg font-bold text-forest">
          <dt>{t("reservation.total")}</dt>
          <dd>{money(price + fee)}</dd>
        </div>
      </dl>

      {state.error && (
        <p role="alert" className="notice-error">
          {t(`reservation.errors.${state.error}`)}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("reservation.confirm")}
      </button>
      <button type="button" onClick={() => startTransition(() => abandonReservation(lotId))} className="w-full py-2 text-sm underline">
        {t("reservation.abandon")}
      </button>
    </form>
  );
}
