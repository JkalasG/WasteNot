import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getCurrentBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Logo } from "./icons";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { NotificationBell } from "./NotificationBell";

/** The top of every screen: the brand, who is signed in, alerts and language. */
export async function AppHeader() {
  const t = await getTranslations();
  const business = await getCurrentBusiness();
  const unread = business ? await getDb().notification.count({ where: { businessId: business.id, readAt: null } }) : 0;

  return (
    <header className="appbar">
      <div className="appbar-row flex items-center justify-between gap-3 px-4 pt-3 pb-3.5">
        <Link href="/" className="appbar-brand flex min-w-0 items-center gap-2 text-lg font-extrabold tracking-tight">
          <Logo className="size-8 shrink-0 text-white" />
          WasteNot
        </Link>
        <div className="appbar-actions flex items-center gap-2">
          {business && <NotificationBell unread={unread} />}
          <LocaleSwitcher />
        </div>
      </div>
      {business && (
        <p className="appbar-who -mt-1.5 truncate px-4 pb-3 text-xs font-semibold text-[#9fd3b5]">
          {`${business.name} · ${t(`enums.Role.${business.role}`)}`}
        </p>
      )}
    </header>
  );
}
