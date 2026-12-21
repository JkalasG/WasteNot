import { getTranslations } from "next-intl/server";
import {
  decideFreshness,
  decideKind,
  freshnessLabels,
  gateLabels,
} from "@/lib/freshness";
import type { Sample } from "@/lib/samples";

/** The platform with every switch on: what a lot with this photo would meet. */
const strict = {
  blockSpoiled: true,
  blockThreshold: 0.9,
  urgency: true,
  blockNotFood: true,
} as const;

export function verdictOf(sample: Sample) {
  const kind = decideKind(sample.gate, false);
  if (kind === "NOT_FOOD") return "rejected" as const;
  if (kind === "PACKAGED") return "packaged" as const;
  const verdict = decideFreshness(sample.freshness, strict);
  if (verdict.block) return "blocked" as const;
  return verdict.urgencyBoost > 0
    ? ("advanced" as const)
    : ("published" as const);
}

const verdictStyle = {
  published: "bg-fresh/20 text-forest",
  advanced: "bg-amber/25 text-[#7a4b00]",
  blocked: "bg-red-100 text-red-800",
  rejected: "bg-slate-200 text-slate-700",
  packaged: "bg-donation/15 text-donation",
} as const;

function top<T extends string>(
  scores: Record<T, number>,
  labels: readonly T[],
) {
  const [label] = [...labels].sort((a, b) => scores[b] - scores[a]) as [T];
  return { label, score: scores[label] };
}

export async function SampleCard({
  sample,
  locale,
}: {
  sample: Sample;
  locale: string;
}) {
  const t = await getTranslations();
  const tr = t as unknown as ((
    key: string,
    values?: Record<string, string | number>,
  ) => string) & { raw: (key: string) => string[] };
  const pct = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const gate = top(sample.gate, gateLabels);
  const fresh = top(sample.freshness, freshnessLabels);
  const verdict = verdictOf(sample);
  const judged = verdict !== "rejected" && verdict !== "packaged";

  return (
    <li className="card space-y-3 !p-3" data-sample={sample.id}>
      <div className="relative">
        {/* A static file of the app: nothing for next/image to optimise or fetch. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/samples/${sample.file}`}
          alt={tr(`ia.samples.${sample.id}.title`)}
          className="aspect-[4/3] w-full rounded-2xl object-cover"
          loading="lazy"
        />
        <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-extrabold text-forest shadow">
          {tr(`ia.kinds.${sample.kind}`)}
        </span>
        {sample.known && (
          <span className="absolute top-2 right-2 rounded-full bg-amber px-2.5 py-1 text-xs font-extrabold text-slate-ink shadow">
            {t("ia.lab.knownMiss")}
          </span>
        )}
      </div>

      <div>
        <h3 className="font-extrabold text-forest">
          {tr(`ia.samples.${sample.id}.title`)}
        </h3>
        <p className="text-sm text-slate-600">
          {tr(`ia.samples.${sample.id}.note`)}
        </p>
      </div>

      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-slate-600">{t("ia.lab.whatIs")}</dt>
          <dd className="font-bold">{`${tr(`ia.gate.${gate.label}`)} · ${pct.format(gate.score)}`}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-slate-600">{t("ia.lab.howFresh")}</dt>
          <dd className={`font-bold ${judged ? "" : "text-slate-400"}`}>
            {judged
              ? `${tr(`ia.freshness.${fresh.label}`)} · ${pct.format(fresh.score)}`
              : t("ia.lab.notJudged")}
          </dd>
        </div>
      </dl>

      <p
        className={`rounded-xl px-3 py-2 text-sm font-bold ${verdictStyle[verdict]}`}
      >
        <span className="block text-xs font-semibold opacity-80">
          {t("ia.lab.appResult")}
        </span>
        {tr(`ia.verdict.${verdict}`)}
      </p>

      <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
        <a
          href={sample.credit.page}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 truncate underline"
        >
          {`${sample.credit.author || "Wikimedia Commons"} · ${sample.credit.license}`}
        </a>
        <a
          href={`/samples/${sample.file}`}
          download
          className="shrink-0 rounded-full bg-forest px-3 py-1.5 font-bold text-white"
        >
          {t("ia.lab.download")}
        </a>
      </div>
    </li>
  );
}
