"use client";

import { useFormatter, useTranslations } from "next-intl";
import { freshnessLabels, gateLabels } from "@/lib/freshness";
import type { PhotoReport } from "@/lib/freshness-model";

/** The probabilities of both models, as they come out of them. */
export function PhotoScores({
  report,
  allFreshness = false,
  hideVerdict = false,
}: {
  report: PhotoReport;
  allFreshness?: boolean;
  /** The caller shows the verdict itself. */
  hideVerdict?: boolean;
}) {
  const t = useTranslations();
  const format = useFormatter();

  const bars = <L extends string>(title: string, labels: readonly L[], scores: Record<L, number>, name: (label: L) => string) => {
    const sorted = [...labels].sort((a, b) => scores[b] - scores[a]);
    return (
      <div className="space-y-1.5">
        <h3 className="font-bold text-forest">{title}</h3>
        <ul className="space-y-1.5">
          {sorted.map((label, i) => (
            <li key={label} className={i === 0 ? "font-bold" : undefined}>
              <div className="flex justify-between gap-3">
                <span>{name(label)}</span>
                <span className="tabular-nums">
                  {format.number(scores[label], { style: "percent", maximumFractionDigits: 1 })}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-forest/10" aria-hidden="true">
                <div className="h-full rounded-full bg-forest" style={{ width: `${scores[label] * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  // A package or something that is not food has no freshness to judge.
  const judged = allFreshness || report.kind === "OPEN_FOOD";

  return (
    <div className="space-y-3 text-sm">
      {report.gate &&
        bars(t("photoAi.what"), gateLabels, report.gate, (label) => t(`photoAi.gate.${label}`))}
      {judged &&
        report.freshness &&
        bars(t("photoAi.howFresh"), freshnessLabels, report.freshness, (label) => t(`enums.Freshness.${label}`))}
      {report.kind !== "OPEN_FOOD" && (
        <p className="font-semibold">{t(report.kind === "PACKAGED" ? "photoAi.packaged" : "photoAi.notFood")}</p>
      )}
      {report.rejection && !hideVerdict && (
        <p role="alert" className="notice-error">
          {t(`errors.${report.rejection}`)}
        </p>
      )}
      <p className="text-xs">
        {t("photoAi.time", { seconds: format.number(report.milliseconds / 1000, { maximumFractionDigits: 2 }) })}
      </p>
    </div>
  );
}
