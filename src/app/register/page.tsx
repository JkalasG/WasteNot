import { getLocale, getTranslations } from "next-intl/server";
import { countries } from "@/lib/regions";
import { RegisterForm } from "./RegisterForm";

export default async function RegisterPage() {
  const t = await getTranslations("register");
  const locale = await getLocale();
  // Names are resolved on the server so both renders agree.
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const options = countries
    .map((code) => ({ value: code, label: names.of(code) ?? code }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-forest">{t("title")}</h1>
        <p className="text-sm">{t("intro")}</p>
      </div>
      <RegisterForm countries={options} defaultCountry={locale === "es" ? "BO" : "US"} />
    </div>
  );
}
