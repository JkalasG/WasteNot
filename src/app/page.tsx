import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { sectionsFor } from "@/components/sections";
import { getCurrentBusiness } from "@/lib/auth";

export default async function HomePage() {
  const t = await getTranslations("home");
  const business = await getCurrentBusiness();

  return (
    <>
      <h1 className="text-3xl font-extrabold text-forest sm:text-5xl">{t("tagline")}</h1>
      <p className="mt-4 max-w-2xl text-lg">{t("intro")}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {sectionsFor(business?.role).map((section) => (
          <li key={section}>
            <Link href={`/${section}`} className="card block h-full hover:border-forest">
              <span className="block text-lg font-bold text-forest">{t(`${section}Title`)}</span>
              <span className="mt-1 block text-sm">{t(`${section}Text`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
