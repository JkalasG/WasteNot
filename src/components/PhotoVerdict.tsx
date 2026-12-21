"use client";

import { useTranslations } from "next-intl";
import type { PhotoReport } from "@/lib/freshness-model";

/** The answer to "what would happen if this photo were published?". */
export function PhotoVerdict({ report }: { report: PhotoReport }) {
  const t = useTranslations();
  const reason = report.rejection ?? report.strictRejection;

  if (report.rejection) {
    return (
      <div role="alert" className="notice-error space-y-1">
        <p className="font-extrabold">{t("photoAi.rejected")}</p>
        <p>{t(`errors.${report.rejection}`)}</p>
      </div>
    );
  }
  if (reason) {
    return (
      <div className="rounded-2xl border-2 border-amber bg-amber/10 p-3.5 text-slate-800">
        <p className="font-extrabold">{t("photoAi.wouldReject")}</p>
        <p>{t(`errors.${reason}`)}</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border-2 border-fresh bg-fresh/10 p-3.5 text-forest">
      <p className="font-extrabold">{t(report.kind === "PACKAGED" ? "photoAi.okPackaged" : "photoAi.ok")}</p>
      {report.urgencyBoost > 0 && <p>{t("photoAi.okUrgent", { levels: report.urgencyBoost })}</p>}
    </div>
  );
}
