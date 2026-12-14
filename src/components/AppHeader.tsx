import Link from "next/link";
import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "./LocaleSwitcher";

const links = ["seller", "buyer", "impact"] as const;

export function AppHeader() {
  const t = useTranslations("nav");

  return (
    <header className="bg-forest text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          WasteNot
        </Link>
        <LocaleSwitcher />
        <nav aria-label={t("main")} className="order-last flex w-full gap-6 text-sm font-medium sm:order-none sm:w-auto">
          {links.map((link) => (
            <Link key={link} href={`/${link}`} className="py-1 hover:text-fresh">
              {t(link)}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
