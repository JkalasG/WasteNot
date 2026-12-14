"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { confirmHandover, type HandoverState } from "../actions";

type Props = {
  /** From the QR; without it the seller types the buyer's code. */
  token?: string;
  reservationId: string;
  temperatureUnit: "°C" | "°F" | null;
};

export function HandoverForm({ token, reservationId, temperatureUnit }: Props) {
  const t = useTranslations("handover");
  const target = token ? { token } : { reservationId };
  const [state, formAction, pending] = useActionState<HandoverState, FormData>(confirmHandover.bind(null, target), {});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-3">
      {!token && (
        <label className="block text-sm font-semibold">
          {t("code")}
          <input
            name="code"
            required
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            className="field font-mono tracking-widest uppercase"
          />
        </label>
      )}
      {temperatureUnit && (
        <label className="block text-sm font-semibold">
          {t("temperature", { unit: temperatureUnit })}
          <input name="temperature" required inputMode="decimal" className="field" />
        </label>
      )}
      {state.error && (
        <p role="alert" className="notice-error">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("confirm")}
      </button>
    </form>
  );
}
