"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLiveFeed } from "@/hooks/useLiveFeed";

export function NotificationBell({ unread }: { unread: number }) {
  const t = useTranslations("nav");
  const router = useRouter();
  useLiveFeed(
    (event) => {
      if (event.type === "NOTIFICATION") router.refresh();
    },
    () => router.refresh(),
  );

  return (
    <Link href="/notifications" aria-label={t("unread", { count: unread })} className="relative grid size-10 place-items-center rounded-full bg-white/10">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" strokeLinecap="round" />
      </svg>
      {unread > 0 && (
        <span className="absolute top-0 right-0 min-w-5 rounded-full bg-amber px-1 text-center text-xs font-bold text-slate-ink">
          {unread}
        </span>
      )}
    </Link>
  );
}
