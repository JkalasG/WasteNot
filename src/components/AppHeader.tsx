import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { logout } from "@/app/login/actions";
import { getCurrentBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { NotificationBell } from "./NotificationBell";
import { sectionsFor } from "./sections";

export async function AppHeader() {
  const t = await getTranslations("nav");
  const business = await getCurrentBusiness();
  const unread = business ? await getDb().notification.count({ where: { businessId: business.id, readAt: null } }) : 0;
  const trades = business?.role === "SELLER" || business?.role === "BUYER";

  return (
    <header className="bg-forest text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          WasteNot
        </Link>
        {business && <NotificationBell unread={unread} />}
        <LocaleSwitcher />
        <nav
          aria-label={t("main")}
          className="order-last flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium sm:order-none sm:w-auto"
        >
          {sectionsFor(business?.role).map((section) => (
            <Link key={section} href={`/${section}`} className="py-1 hover:text-fresh">
              {t(section)}
            </Link>
          ))}
          {trades && (
            <Link href="/reservations" className="py-1 hover:text-fresh">
              {t("reservations")}
            </Link>
          )}
          {business ? (
            <>
              <Link href="/profile" className="py-1 hover:text-fresh">
                {t("profile")}
              </Link>
              <form action={logout}>
                <button type="submit" className="py-1 hover:text-fresh">
                  {t("signOut")}
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="py-1 hover:text-fresh">
              {t("signIn")}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
