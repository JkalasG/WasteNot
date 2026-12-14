"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

const never = () => () => {};

/** Shares the public verification link, not the note itself. */
export function ShareReceipt({ url, title }: { url: string; title: string }) {
  const t = useTranslations("receipt");
  // Browsers only offer their share sheet over HTTPS.
  const native = useSyncExternalStore(
    never,
    () => typeof navigator.share === "function",
    () => false,
  );

  return (
    <div className="card space-y-2 text-sm">
      <p className="font-semibold">{t("share")}</p>
      <input readOnly value={url} aria-label={t("link")} onFocus={(event) => event.target.select()} className="field" />
      <div className="flex flex-wrap gap-4 font-semibold">
        {native && (
          <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})} className="py-1 underline">
            {t("shareNow")}
          </button>
        )}
        <a href={`https://wa.me/?text=${encodeURIComponent(`${title}: ${url}`)}`} target="_blank" rel="noreferrer" className="py-1 underline">
          {t("whatsapp")}
        </a>
        <a href={url} target="_blank" rel="noreferrer" className="py-1 underline">
          {t("openCheck")}
        </a>
      </div>
    </div>
  );
}
