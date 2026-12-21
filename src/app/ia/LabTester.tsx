"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PhotoScores } from "@/components/PhotoScores";
import { PhotoVerdict } from "@/components/PhotoVerdict";
import type { PhotoReport } from "@/lib/freshness-model";
import { PhotoInput } from "../seller/new/PhotoInput";
import { labPhoto } from "./actions";

/** Upload a photo, or tap one of the test photos: the models answer right below. */
export function LabTester() {
  const t = useTranslations();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [report, setReport] = useState<PhotoReport | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "failed">(
    "idle",
  );
  const latest = useRef(0);

  async function choose(next: Blob | null) {
    const request = ++latest.current;
    setPhoto(next);
    setReport(null);
    if (!next) return setStatus("idle");
    setStatus("running");
    const data = new FormData();
    data.set("photo", next, "lab.jpg");
    const result = await labPhoto(data).catch(() => null);
    // A newer photo was chosen while this one was being read.
    if (request !== latest.current) return;
    setReport(result);
    setStatus(result ? "done" : "failed");
  }

  return (
    <div className="card space-y-3">
      <h3 className="font-extrabold text-forest">{t("ia.lab.testTitle")}</h3>
      <PhotoInput photo={photo} onChange={choose} withSamples />
      <div aria-live="polite" className="space-y-3">
        {status === "running" && (
          <p className="text-sm font-semibold">{t("photoAi.analyzing")}</p>
        )}
        {status === "failed" && (
          <p className="notice-error">{t("photoAi.failed")}</p>
        )}
        {report && (
          <>
            <PhotoVerdict report={report} />
            <PhotoScores report={report} hideVerdict />
          </>
        )}
      </div>
    </div>
  );
}
