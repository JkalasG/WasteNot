import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Icon } from "@/components/icons";
import {
  failureCredits,
  flowRows,
  freshnessRows,
  gateRows,
  sourceRows,
  thresholdRows,
  webRows,
} from "@/lib/model-results";
import { samples } from "@/lib/samples";
import { DataTable } from "./DataTable";
import { LabTester } from "./LabTester";
import { SampleCard } from "./SampleCard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: `${t("ia.title")} · WasteNot` };
}

const anchors = ["lab", "summary", "details"] as const;

function Figure({ src, alt }: { src: string; alt: string }) {
  return (
    // Static report charts from `public/ia`: nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="w-full rounded-2xl border border-forest/10 bg-white"
    />
  );
}

export default async function ModelPage() {
  const t = await getTranslations();
  const tr = t as unknown as ((
    key: string,
    values?: Record<string, string | number>,
  ) => string) & { raw: (key: string) => string[] };
  const locale = await getLocale();
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const pct = (value: number | null) =>
    value === null
      ? "–"
      : `${new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)} %`;
  const both = (pair: [number, number]) => `${pct(pair[0])} → ${pct(pair[1])}`;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-forest p-6 text-white">
        <p className="text-xs font-extrabold tracking-widest text-fresh uppercase">
          {t("ia.kicker")}
        </p>
        <h1 className="mt-2 text-[1.9rem] leading-[1.05] font-extrabold tracking-tight">
          {t("ia.title")}
        </h1>
        <p className="mt-3 text-[#c6dccf]">{t("ia.subtitle")}</p>
        <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
          {[
            [number(13667), t("ia.stats.photos")],
            [number(41001), t("ia.stats.inferences")],
            [`${number(45)} ms`, t("ia.stats.median")],
          ].map(([value, label]) => (
            <div key={label} className="rounded-2xl bg-white/10 px-1.5 py-3">
              <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
              <dt className="text-[0.68rem] leading-tight font-semibold text-[#9fd3b5]">
                {label}
              </dt>
            </div>
          ))}
        </dl>
        <nav aria-label={t("ia.jump")} className="mt-5 flex gap-2">
          {anchors.map((anchor) => (
            <a
              key={anchor}
              href={`#${anchor}`}
              className="rounded-full bg-fresh px-4 py-2 text-sm font-extrabold text-forest"
            >
              {tr(`ia.anchors.${anchor}`)}
            </a>
          ))}
        </nav>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-forest">
          {t("ia.pipelineTitle")}
        </h2>
        <ol className="grid gap-2.5">
          {(["gate", "freshness"] as const).map((step, index) => (
            <li key={step} className="card flex gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-fresh font-extrabold text-forest">
                {index + 1}
              </span>
              <span>
                <span className="block font-extrabold text-forest">
                  {tr(`ia.pipeline.${step}.title`)}
                </span>
                <span className="text-sm text-slate-600">
                  {tr(`ia.pipeline.${step}.text`)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section id="lab" className="scroll-mt-4 space-y-3">
        <h2 className="text-lg font-extrabold text-forest">
          {t("ia.lab.title")}
        </h2>
        <p className="text-sm text-slate-600">{t("ia.lab.intro")}</p>
        <div className="notice-warning">{t("ia.lab.honest")}</div>
        <LabTester />
        <ul className="sample-grid grid gap-3">
          {samples.map((sample) => (
            <SampleCard key={sample.id} sample={sample} locale={locale} />
          ))}
        </ul>
      </section>

      <section id="summary" className="scroll-mt-4 space-y-3">
        <h2 className="text-lg font-extrabold text-forest">
          {t("ia.summary.title")}
        </h2>
        <p className="notice-success">{t("ia.summary.verdict")}</p>

        <ul className="grid gap-2.5">
          {(["urgency", "blockSpoiled", "blockNotFood"] as const).map(
            (setting) => (
              <li key={setting} className="card space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-extrabold text-forest">
                    {tr(`ia.settings.${setting}.name`)}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${setting === "urgency" ? "bg-fresh/25 text-forest" : setting === "blockSpoiled" ? "bg-amber/30 text-[#7a4b00]" : "bg-red-100 text-red-800"}`}
                  >
                    {tr(`ia.settings.${setting}.advice`)}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  {tr(`ia.settings.${setting}.why`)}
                </p>
              </li>
            ),
          )}
        </ul>

        {(["improved", "fails", "next"] as const).map((block) => (
          <div key={block} className="card space-y-2">
            <h3 className="font-extrabold text-forest">
              {tr(`ia.${block}.title`)}
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm marker:text-forest/50">
              {tr
                .raw(`ia.${block}.items`)
                .map((item: string, index: number) => (
                  <li key={index}>{item}</li>
                ))}
            </ul>
            {block === "fails" && (
              <p className="text-xs text-slate-500">{t("ia.fails.note")}</p>
            )}
          </div>
        ))}
      </section>

      <section id="details" className="scroll-mt-4 space-y-3">
        <h2 className="text-lg font-extrabold text-forest">
          {t("ia.details.title")}
        </h2>

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.sourcesTitle")}
        </h3>
        <DataTable
          caption={t("ia.details.sourcesTitle")}
          head={[
            t("ia.cols.set"),
            t("ia.cols.photos"),
            t("ia.cols.independence"),
          ]}
          rows={sourceRows.map((row) => [
            tr(`ia.sources.${row.key}.name`),
            number(row.photos),
            tr(`ia.sources.${row.key}.how`),
          ])}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.freshnessTitle")}
        </h3>
        <p className="text-sm text-slate-600">
          {t("ia.details.freshnessText")}
        </p>
        <Figure
          src="/ia/fresco_bloqueado.png"
          alt={t("ia.figures.freshBlocked")}
        />
        <Figure
          src="/ia/podrido_bloqueado.png"
          alt={t("ia.figures.spoiledBlocked")}
        />
        <DataTable
          caption={t("ia.details.freshnessTitle")}
          head={[
            t("ia.cols.product"),
            t("ia.cols.photos"),
            t("ia.cols.accuracy"),
            t("ia.cols.spoiledBlocked"),
            t("ia.cols.freshBlocked"),
          ]}
          rows={freshnessRows.map((row) => [
            tr(`ia.products.${row.key}`),
            number(row.photos),
            both(row.acc as [number, number]),
            both(row.spoiledBlocked as [number, number]),
            both(row.freshBlocked as [number, number]),
          ])}
        />
        <p className="text-xs text-slate-500">{t("ia.details.v1v2")}</p>
        <Figure
          src="/ia/matriz_frescura.png"
          alt={t("ia.figures.freshnessMatrix")}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.gateTitle")}
        </h3>
        <Figure src="/ia/matriz_portero.png" alt={t("ia.figures.gateMatrix")} />
        <DataTable
          caption={t("ia.details.gateTitle")}
          head={[
            t("ia.cols.realClass"),
            t("ia.cols.photos"),
            t("ia.cols.rightClass"),
            t("ia.cols.rejected"),
            t("ia.cols.treatedPackaged"),
          ]}
          rows={gateRows.map((row) => [
            tr(`ia.gate.${row.cls}`),
            number(row.photos),
            pct(row.right),
            pct(row.notFood),
            pct(row.packaged),
          ])}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.flowTitle")}
        </h3>
        <p className="text-sm text-slate-600">{t("ia.details.flowText")}</p>
        <DataTable
          caption={t("ia.details.flowTitle")}
          head={[
            t("ia.cols.set"),
            t("ia.cols.kind"),
            t("ia.cols.photos"),
            t("ia.cols.published"),
            t("ia.cols.blocked"),
            t("ia.cols.unchecked"),
            t("ia.cols.rejectedNotFood"),
          ]}
          rows={flowRows.map((row) => [
            tr(`ia.flowSets.${row.set}`),
            tr(`ia.flowKinds.${row.kind}`),
            number(row.photos),
            pct(row.published),
            pct(row.blocked),
            pct(row.unchecked),
            pct(row.notFood),
          ])}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.thresholdTitle")}
        </h3>
        <p className="text-sm text-slate-600">
          {t("ia.details.thresholdText", { photos: number(7149) })}
        </p>
        <Figure src="/ia/umbral.png" alt={t("ia.figures.threshold")} />
        <DataTable
          caption={t("ia.details.thresholdTitle")}
          head={[
            t("ia.cols.threshold"),
            t("ia.cols.spoiledBlocked1"),
            t("ia.cols.freshBlocked1"),
          ]}
          rows={thresholdRows.map((row) => [
            `${row.threshold} %`,
            pct(row.spoiled),
            pct(row.fresh),
          ])}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.webTitle")}
        </h3>
        <p className="text-sm text-slate-600">{t("ia.details.webText")}</p>
        <Figure src="/ia/internet.png" alt={t("ia.figures.web")} />
        <DataTable
          caption={t("ia.details.webTitle")}
          head={[
            t("ia.cols.group"),
            t("ia.cols.photos"),
            t("ia.cols.correct"),
            t("ia.cols.accuracy1"),
            t("ia.cols.published"),
            t("ia.cols.blocked"),
            t("ia.cols.packaged"),
            t("ia.cols.notFood"),
          ]}
          rows={webRows.map((row) => [
            tr(`ia.webGroups.${row.group}`),
            number(row.photos),
            tr(`ia.webExpected.${row.expected}`),
            pct(row.acc),
            number(row.published),
            number(row.blocked),
            number(row.packaged),
            number(row.notFood),
          ])}
        />

        <h3 className="pt-2 font-extrabold text-forest">
          {t("ia.details.failuresTitle")}
        </h3>
        <Figure src="/ia/fallos_internet.jpg" alt={t("ia.figures.failures")} />
        <ul className="card space-y-1.5 text-xs">
          {failureCredits.map((credit) => (
            <li key={credit.n} className="flex justify-between gap-3">
              <a
                href={credit.url}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline"
              >{`#${credit.n}`}</a>
              <span className="min-w-0 truncate text-right text-slate-600">{`${credit.author ?? "—"} · ${credit.license}`}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-2">
        <h2 className="font-extrabold text-forest">{t("ia.limits.title")}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm marker:text-forest/50">
          {t.raw("ia.limits.items").map((item: string, index: number) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </section>

      <Link
        href="/impact"
        className="flex items-center gap-3 rounded-[22px] bg-forest p-4 font-extrabold text-white"
      >
        <Icon name="chart" className="size-6 text-fresh" />
        {t("ia.toImpact")}
        <Icon name="arrow" className="ml-auto size-5" />
      </Link>
    </div>
  );
}
