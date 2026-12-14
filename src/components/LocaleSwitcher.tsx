"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { locales } from "@/i18n/config";
import { setLocale } from "@/i18n/actions";

export function LocaleSwitcher() {
  const active = useLocale();
  const t = useTranslations("nav");
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-full border border-white/30 p-0.5">
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === active}
          disabled={pending}
          onClick={() => startTransition(() => setLocale(locale))}
          className="min-w-11 rounded-full px-3 py-1.5 text-sm font-semibold uppercase aria-pressed:bg-white aria-pressed:text-forest"
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
