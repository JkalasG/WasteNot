import { useLocale, useTranslations } from "next-intl";
import type { Reputation as Score } from "@/lib/ratings";

export function Reputation({ score }: { score: Score }) {
  const t = useTranslations("rating");
  const locale = useLocale();
  const average = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(score.average);

  return (
    <span className="whitespace-nowrap text-xs font-semibold text-forest" title={t("summary", { average, count: score.count })}>
      <span aria-hidden>{`★ ${average} (${score.count})`}</span>
      <span className="sr-only">{t("summary", { average, count: score.count })}</span>
    </span>
  );
}
