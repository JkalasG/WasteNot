"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

const noop = () => () => {};
// The three phones of judge mode load the app inside frames: they have no use for this button.
const inFrame = () => window.self !== window.top;

/** Back to the three-phone judge mode (the front page while the demo is on). */
export function JudgeBack() {
  const t = useTranslations("judge");
  const framed = useSyncExternalStore(noop, inFrame, () => true);
  if (framed) return null;

  return (
    <Link href="/" className="judge-back">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
        <rect x="2" y="5" width="5.5" height="14" rx="1.5" />
        <rect x="9.25" y="5" width="5.5" height="14" rx="1.5" />
        <rect x="16.5" y="5" width="5.5" height="14" rx="1.5" />
      </svg>
      {t("back")}
    </Link>
  );
}
