"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export type View = "phone" | "web";

/**
 * Switches between the phone frame and a wide web layout. Only on screens wide enough
 * to have both; on a phone there is just the app. The choice is a cookie the layout reads,
 * so the first paint already has the right layout.
 */
export function ViewToggle({ initial }: { initial: View }) {
  const t = useTranslations("view");
  const [view, setView] = useState<View>(initial);
  const next: View = view === "phone" ? "web" : "phone";

  function toggle() {
    setView(next);
    document.body.dataset.view = next;
    document.cookie = `wn-view=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <button type="button" onClick={toggle} className="view-toggle" aria-label={t("label")}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
        {next === "web" ? (
          <>
            <rect x="2.5" y="4" width="19" height="13" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </>
        ) : (
          <>
            <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
            <path d="M11 18.5h2" />
          </>
        )}
      </svg>
      {t(next)}
    </button>
  );
}
