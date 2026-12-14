import { useTranslations } from "next-intl";

export function ComingSoon({ section }: { section: "seller" | "buyer" | "impact" }) {
  const t = useTranslations();

  return (
    <>
      <h1 className="text-2xl font-bold text-forest">{t(`nav.${section}`)}</h1>
      <p className="mt-2">{t("pages.comingSoon")}</p>
    </>
  );
}
