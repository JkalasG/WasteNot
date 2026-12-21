"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PhotoScores } from "@/components/PhotoScores";
import type { PhotoReport } from "@/lib/freshness-model";
import { PhotoInput } from "../seller/new/PhotoInput";
import { testPhoto } from "./actions";

export function PhotoTester({ withSamples = false }: { withSamples?: boolean }) {
  const t = useTranslations();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [report, setReport] = useState<PhotoReport | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "failed">("idle");
  const latest = useRef(0);

  async function choosePhoto(next: Blob | null) {
    const request = ++latest.current;
    setPhoto(next);
    setReport(null);
    if (!next) return setStatus("idle");
    setStatus("running");
    const data = new FormData();
    data.set("photo", next, "test.jpg");
    const result = await testPhoto(data).catch(() => null);
    if (request !== latest.current) return;
    setReport(result);
    setStatus(result ? "done" : "failed");
  }

  return (
    <section className="card space-y-3 text-sm">
      <h2 className="text-base font-bold text-forest">{t("admin.freshness.tryTitle")}</h2>
      <p>{t("admin.freshness.tryText")}</p>
      <PhotoInput photo={photo} onChange={choosePhoto} withSamples={withSamples} />
      <div aria-live="polite">
        {status === "running" && <p>{t("photoAi.analyzing")}</p>}
        {status === "failed" && <p>{t("photoAi.failed")}</p>}
        {report && <PhotoScores report={report} allFreshness />}
      </div>
    </section>
  );
}
