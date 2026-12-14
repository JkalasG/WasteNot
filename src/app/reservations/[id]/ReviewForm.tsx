"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { reviewPayment } from "../actions";

export function ReviewForm({ reservationId, maxLength }: { reservationId: string; maxLength: number }) {
  const t = useTranslations("payment");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const send = (accept: boolean) => startTransition(() => reviewPayment(reservationId, accept, reason));

  return (
    <div className="space-y-3">
      <p className="notice-warning">{t("checkBank")}</p>
      {rejecting ? (
        <div className="space-y-2">
          <label className="block text-sm font-semibold">
            {t("reason")}
            <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={maxLength} className="field" />
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={pending || !reason.trim()}
              onClick={() => send(false)}
              className="rounded-full bg-red-800 px-4 py-2 font-semibold text-white disabled:opacity-60"
            >
              {t("reject")}
            </button>
            <button type="button" onClick={() => setRejecting(false)} className="py-1 text-sm underline">
              {t("back")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-6">
          <button type="button" disabled={pending} onClick={() => send(true)} className="btn-primary">
            {t("confirm")}
          </button>
          <button type="button" onClick={() => setRejecting(true)} className="py-1 text-sm font-semibold text-red-800 underline">
            {t("reject")}
          </button>
        </div>
      )}
    </div>
  );
}
