import { useLocale, useTranslations } from "next-intl";
import { demoLogin } from "./actions";
import type { BusinessType, Role } from "@/generated/prisma/enums";

export type DemoAccount = {
  id: string;
  name: string;
  type: BusinessType;
  role: Role;
  country: string;
  verified: boolean;
};

export function DemoAccounts({ accounts }: { accounts: DemoAccount[] }) {
  const t = useTranslations();
  const countryNames = new Intl.DisplayNames([useLocale()], { type: "region" });
  const countries = [...new Set(accounts.map((account) => account.country))];

  return (
    <section className="card">
      <h2 className="text-lg font-bold text-forest">{t("auth.demoTitle")}</h2>
      <p className="text-sm">{t("auth.demoText")}</p>
      {countries.map((country) => (
        <div key={country}>
          <h3 className="mt-4 text-sm font-bold">{countryNames.of(country)}</h3>
          <ul className="mt-1 space-y-2">
            {accounts
              .filter((account) => account.country === country)
              .map((account) => (
                <li key={account.id}>
                  <form action={demoLogin.bind(null, account.id)}>
                    <button
                      type="submit"
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-forest/15 bg-paper px-3.5 py-2.5 text-left active:scale-[0.99] hover:border-forest"
                    >
                      <span>
                        <span className="block font-semibold">{account.name}</span>
                        <span className="block text-xs">
                          {account.role !== "ADMIN" && t(`enums.BusinessType.${account.type}`)}
                          {!account.verified && ` · ${t("panel.unverified")}`}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-forest/10 px-2 py-0.5 text-xs font-semibold text-forest">
                        {t(`enums.Role.${account.role}`)}
                      </span>
                    </button>
                  </form>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
