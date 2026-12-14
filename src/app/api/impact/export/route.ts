import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentBusiness } from "@/lib/auth";
import { impactSummary, type Scope } from "@/lib/dashboard";
import { formatMoney, formatWeight } from "@/lib/format";
import { listExchanges, monthRange, renderImpactPdf, toCsv } from "@/lib/impact-export";
import { kgToPounds } from "@/lib/units";

export async function GET(request: Request) {
  const business = await getCurrentBusiness();
  if (!business) return new Response(null, { status: 401 });

  const query = new URL(request.url).searchParams;
  const month = query.get("month") ?? "";
  const format = query.get("format");
  const range = monthRange(month, business.timezone);
  if (!range || (format !== "csv" && format !== "pdf")) return new Response(null, { status: 400 });

  // Whose numbers comes from the session: a seller or buyer only ever gets its own.
  const scope: Scope =
    business.role === "SELLER" ? { sellerId: business.id } : business.role === "BUYER" ? { buyerId: business.id } : null;

  const t = await getTranslations();
  const locale = await getLocale();
  const imperial = business.unitSystem === "IMPERIAL";
  const [exchanges, summary] = await Promise.all([listExchanges(scope, range), impactSummary(scope, range)]);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: business.timezone });
  const amount = (kg: number) => (imperial ? kgToPounds(kg) : kg);
  const mass = imperial ? "lb" : t("impactReport.kg");

  const table = {
    headers: [
      t("impactReport.date"),
      t("impactReport.lot"),
      t("impactReport.category"),
      t("impactReport.type"),
      mass,
      `${mass} CO₂e`,
      t("impactReport.currency"),
      t("impactReport.recovered"),
      t("impactReport.saved"),
    ],
    rows: exchanges.map((each) => [
      day.format(each.date),
      each.title,
      t(`enums.LotCategory.${each.category}`),
      each.donated ? t("donation.label") : t("impactReport.sale"),
      amount(each.kg),
      amount(each.co2Kg),
      each.currency,
      each.sellerRecovered,
      each.buyerSaved,
    ]),
  };

  const headers = {
    "Content-Disposition": `attachment; filename="wastenot-${month}.${format}"`,
    "Cache-Control": "private, no-store",
  };

  if (format === "csv") {
    return new Response(toCsv(table, locale), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  }

  const weight = (kg: number) => formatWeight(kg, business.unitSystem, locale);
  const pdf = await renderImpactPdf({
    title: t("impactReport.title", { name: scope ? business.name : t("impactReport.network"), month }),
    subtitle: "WasteNot",
    totals: [
      [t("impactPage.rescued"), weight(summary.rescuedKg)],
      // The built-in fonts have no subscript digits.
      [t("impactPage.co2").replace("₂", "2"), weight(summary.co2Kg)],
      [t("impactPage.meals"), String(summary.meals)],
      ...summary.money.flatMap((money): [string, string][] => [
        [`${t("impactPage.recovered")} (${money.currency})`, formatMoney(money.sellerRecovered, money.currency, locale, business.country)],
        [`${t("impactPage.saved")} (${money.currency})`, formatMoney(money.buyerSaved, money.currency, locale, business.country)],
      ]),
    ],
    table: { ...table, headers: table.headers.map((header) => header.replace("₂", "2")) },
    widths: [60, 190, 100, 60, 55, 60, 55, 90, 90],
  });

  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
