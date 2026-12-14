import Link from "next/link";
import { useTranslations } from "next-intl";

const sections = ["seller", "buyer", "impact"] as const;

export default function HomePage() {
  const t = useTranslations("home");

  return (
    <>
      <h1 className="text-3xl font-extrabold text-forest sm:text-5xl">{t("tagline")}</h1>
      <p className="mt-4 max-w-2xl text-lg">{t("intro")}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {sections.map((section) => (
          <li key={section}>
            <Link
              href={`/${section}`}
              className="block h-full rounded-2xl border border-forest/15 bg-white p-5 hover:border-forest"
            >
              <span className="block text-lg font-bold text-forest">{t(`${section}Title`)}</span>
              <span className="mt-1 block text-sm">{t(`${section}Text`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
