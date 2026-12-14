"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

/** Two taps for what cannot be undone. */
export function ConfirmButton({ label, confirmLabel, action }: { label: string; confirmLabel: string; action: () => Promise<void> }) {
  const t = useTranslations("common");
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="py-1 font-semibold text-red-800 underline">
        {label}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await action();
            // Some screens stay as they are: the question must not linger.
            setAsking(false);
          })
        }
        className="rounded-full bg-red-800 px-3 py-1 font-semibold text-white disabled:opacity-60"
      >
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="py-1 underline">
        {t("no")}
      </button>
    </span>
  );
}
