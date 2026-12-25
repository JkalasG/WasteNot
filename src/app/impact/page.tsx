import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentBusiness, type CurrentBusiness } from "@/lib/auth";
import { impactSummary, rescueIndicators, type Scope } from "@/lib/dashboard";
import { formatDuration } from "@/lib/duration";
import { formatMoney, formatWeight, type UnitSystem } from "@/lib/format";
import { co2Factors, kgPerMeal } from "@/lib/impact";
import { toZonedInput } from "@/lib/time";
import { LiveImpact } from "./LiveImpact";

const thirtyDays = 30 * 86_400_000;
const co2Url = "https://ourworldindata.org/grapher/ghg-per-kg-poore";
const mealUrl =
  "https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("impactPage");
  return { title: `${t("title")} · WasteNot` };
}

function scopeOf(business: CurrentBusiness | null): Scope {
  if (business?.role === "SELLER") return { sellerId: business.id };
  if (business?.role === "BUYER") return { buyerId: business.id };
  return null;
}

async function baselineShare(business: CurrentBusiness) {
  const weekly = business.wasteBaselineKgWeek?.toNumber();
  if (!weekly) return null;
  const now = Date.now();
  const recent = await impactSummary({ sellerId: business.id }, { from: new Date(now - thirtyDays), to: new Date(now) });
  return { share: recent.rescuedKg / ((weekly * 30) / 7), kg: recent.rescuedKg };
}

/** Totals, money and rates of one scope. */
async function Figures({ scope, units, country }: { scope: Scope; units: UnitSystem; country: string }) {
  const t = await getTranslations("impactPage");
  const locale = await getLocale();
  const [summary, indicators] = await Promise.all([
    impactSummary(scope),
    scope && "buyerId" in scope ? null : rescueIndicators(scope),
  ]);
  const weight = (kg: number) => formatWeight(kg, units, locale);
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  const percent = (value: number) => new Intl.NumberFormat(locale, { style: "percent" }).format(value);

  const tiles: { key: string; label: string; value: string; hint?: string }[] = [
    {
      key: "rescued",
      label: t("rescued"),
      value: weight(summary.rescuedKg),
      hint: `${t("sold", { weight: weight(summary.soldKg) })} · ${t("donated", { weight: weight(summary.donatedKg) })}`,
    },
    { key: "co2", label: t("co2"), value: weight(summary.co2Kg) },
    { key: "meals", label: t("meals"), value: count(summary.meals) },
    { key: "exchanges", label: t("exchanges"), value: count(summary.exchanges) },
    ...(indicators
      ? [
          {
            key: "rate",
            label: t("rescueRate"),
            value: indicators.rescueRate === null ? t("noData") : percent(indicators.rescueRate),
            hint: t("rescueRateHint"),
          },
          {
            key: "wait",
            label: t("wait"),
            value: indicators.msToReservation === null ? t("noData") : formatDuration(indicators.msToReservation),
            hint: t("waitHint"),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <dl className="impact-tiles grid grid-cols-2 gap-3">
        {tiles.map((tile, index) => {
          const hero = index === 0;
          const alone = index === tiles.length - 1 && index % 2 === 1;
          return (
            <div
              key={tile.key}
              data-figure={tile.key}
              className={`card ${hero ? "col-span-2 !border-0 !bg-forest text-white" : alone ? "col-span-2" : ""}`}
            >
              <dt className={`text-sm font-bold ${hero ? "text-[#9fd3b5]" : "text-slate-500"}`}>{tile.label}</dt>
              <dd className={`font-extrabold tracking-tight tabular-nums ${hero ? "text-4xl" : "text-2xl text-forest"}`}>
                {tile.value}
              </dd>
              {tile.hint && <dd className={`text-xs ${hero ? "text-[#c6dccf]" : "text-slate-500"}`}>{tile.hint}</dd>}
            </div>
          );
        })}
      </dl>
      {summary.money.map((money) => (
        <dl key={money.currency} data-figure={`money-${money.currency}`} className="card grid grid-cols-2 gap-3">
          {(["sellerRecovered", "buyerSaved"] as const).map((field) => (
            <div key={field} className="min-w-0">
              <dt className="text-sm font-semibold">{`${t(field === "sellerRecovered" ? "recovered" : "saved")} (${money.currency})`}</dt>
              <dd className="text-lg font-bold tabular-nums text-forest [overflow-wrap:anywhere]">
                {formatMoney(money[field], money.currency, locale, country)}
              </dd>
              {/* Both are parts of the same reference value. */}
              {money.sellerRecovered + money.buyerSaved > 0 && (
                <dd className="text-xs">
                  {t("ofReference", { share: percent(money[field] / (money.sellerRecovered + money.buyerSaved)) })}
                </dd>
              )}
            </div>
          ))}
        </dl>
      ))}
      {summary.exchanges === 0 && <p className="text-sm">{t("empty")}</p>}
    </div>
  );
}

export default async function ImpactPage() {
  const business = await getCurrentBusiness();
  const t = await getTranslations();
  const locale = await getLocale();
  const scope = scopeOf(business);
  const units = business?.unitSystem ?? "METRIC";
  const country = business?.country ?? (locale === "es" ? "BO" : "US");
  const baseline = business?.role === "SELLER" ? await baselineShare(business) : null;
  const month = toZonedInput(new Date(), business?.timezone ?? "UTC").slice(0, 7);

  return (
    <div className="space-y-6">
      {business && <LiveImpact />}
      <h1 className="text-2xl font-bold text-forest">{t("impactPage.title")}</h1>

      {scope && (
        <section aria-labelledby="mine" className="space-y-3">
          <h2 id="mine" className="text-lg font-bold text-forest">
            {t("impactPage.mine")}
          </h2>
          {baseline && (
            <p className="notice-success">
              {t("impactPage.baseline", {
                share: new Intl.NumberFormat(locale, { style: "percent" }).format(baseline.share),
                weight: formatWeight(baseline.kg, units, locale),
              })}
            </p>
          )}
          <Figures scope={scope} units={units} country={country} />
        </section>
      )}

      <section aria-labelledby="network" className="space-y-3">
        <h2 id="network" className="text-lg font-bold text-forest">
          {t("impactPage.network")}
        </h2>
        <Figures scope={null} units={units} country={country} />
      </section>

      {business && (
        <form action="/api/impact/export" className="card flex flex-wrap items-end gap-3">
          <label className="block grow text-sm font-semibold">
            {t("impactPage.export")}
            <input type="month" name="month" defaultValue={month} max={month} required aria-label={t("impactPage.month")} className="field" />
          </label>
          <button type="submit" name="format" value="csv" className="btn-primary">
            {t("impactPage.csv")}
          </button>
          <button type="submit" name="format" value="pdf" className="btn-primary">
            {t("impactPage.pdf")}
          </button>
        </form>
      )}

      <section className="card space-y-2 text-sm">
        <h2 className="text-base font-bold text-forest">{t("impactPage.sources")}</h2>
        <p>{t("impactPage.co2Note")}</p>
        <ul>
          {Object.entries(co2Factors).map(([category, factor]) => (
            <li key={category} className="flex justify-between gap-3">
              <span>{t(`enums.LotCategory.${category as keyof typeof co2Factors}`)}</span>
              <span className="tabular-nums">{new Intl.NumberFormat(locale).format(factor.kgCo2ePerKg)}</span>
            </li>
          ))}
        </ul>
        <a href={co2Url} target="_blank" rel="noreferrer" className="block underline">
          {t("impactPage.co2Source")}
        </a>
        <p>{t("impactPage.mealNote", { grams: kgPerMeal * 1000 })}</p>
        <a href={mealUrl} target="_blank" rel="noreferrer" className="block underline">
          {t("impactPage.mealSource")}
        </a>
        <p>{t("impactPage.moneyNote")}</p>
      </section>
    </div>
  );
}
