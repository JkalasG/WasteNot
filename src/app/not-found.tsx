import Link from "next/link";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("notFound");

  return (
    <>
      <h1 className="text-2xl font-bold text-forest">{t("title")}</h1>
      <Link href="/" className="mt-4 inline-block font-semibold underline">
        {t("back")}
      </Link>
    </>
  );
}
