import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { logout } from "@/app/login/actions";
import { getCurrentBusiness } from "@/lib/auth";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { sectionsFor } from "./sections";

export async function AppHeader() {
  const t = await getTranslations("nav");
  const business = await getCurrentBusiness();

  return (
    <header className="bg-forest text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          WasteNot
        </Link>
        <LocaleSwitcher />
        <nav
          aria-label={t("main")}
          className="order-last flex w-full flex-wrap items-center gap-x-6 gap-y-1 text-sm font-medium sm:order-none sm:w-auto"
        >
          {sectionsFor(business?.role).map((section) => (
            <Link key={section} href={`/${section}`} className="py-1 hover:text-fresh">
              {t(section)}
            </Link>
          ))}
          {business ? (
            <>
              <Link href="/profile" className="py-1 hover:text-fresh">
                {t("profile")}
              </Link>
              <Link href="/login" className="py-1 hover:text-fresh">
                {t("switchAccount")}
              </Link>
              <form action={logout} className="ml-auto sm:ml-0">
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
