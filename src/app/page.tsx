import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Icon, Logo, type IconName } from "@/components/icons";
import { sectionsFor } from "@/components/sections";
import { getCurrentBusiness } from "@/lib/auth";
import { impactSummary } from "@/lib/dashboard";
import { isDemoMode } from "@/lib/demo";
import { formatWeight } from "@/lib/format";
import { JudgeView } from "./judge/JudgeView";

const sectionIcon: Record<string, IconName> = { seller: "store", buyer: "pin", impact: "chart", admin: "shield" };

export default async function HomePage() {
  const t = await getTranslations("home");
  const locale = await getLocale();
  const business = await getCurrentBusiness();

  // While the demo is on, the front door is the three live phones, signed in or not.
  // A phone inside one of those frames gets the normal home screen.
  const inFrame = (await headers()).get("sec-fetch-dest") === "iframe";
  if (isDemoMode() && !inFrame) return <JudgeView />;

  const network = await impactSummary(null);
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  const units = business?.unitSystem ?? "METRIC";

  const figures = [
    { label: t("rescued"), value: formatWeight(network.rescuedKg, units, locale) },
    { label: t("co2"), value: formatWeight(network.co2Kg, units, locale) },
    { label: t("meals"), value: count(network.meals) },
    { label: t("exchanges"), value: count(network.exchanges) },
  ];

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-[28px] bg-forest p-6 text-white">
        <Logo className="absolute -right-6 -bottom-8 size-44 text-white/8" />
        <p className="text-xs font-extrabold tracking-widest text-fresh uppercase">{t("kicker")}</p>
        <h1 className="mt-2 text-[2rem] leading-[1.05] font-extrabold tracking-tight">{t("tagline")}</h1>
        <p className="mt-3 max-w-sm text-[#c6dccf]">{t("intro")}</p>
        {!business && (
          <Link href="/login" className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-fresh px-5 py-3.5 font-extrabold text-forest">
            {t("start")}
            <Icon name="arrow" className="size-5" />
          </Link>
        )}
        {isDemoMode() && (
          <Link href="/judge" className="mt-3 block text-sm font-bold text-fresh underline">
            {t("judge")}
          </Link>
        )}
      </section>

      <section aria-label={t("liveTitle")}>
        <h2 className="mb-2 px-1 text-sm font-extrabold tracking-wide text-forest uppercase">{t("liveTitle")}</h2>
        <dl className="home-tiles grid grid-cols-2 gap-2.5">
          {figures.map((figure, index) => (
            <div key={figure.label} className={`card ${index === 0 ? "col-span-2 !border-0 !bg-forest text-white" : index === figures.length - 1 && index % 2 === 1 ? "col-span-2" : ""}`}>
              <dt className={`text-xs font-bold ${index === 0 ? "text-[#9fd3b5]" : "text-slate-500"}`}>{figure.label}</dt>
              <dd className={`mt-1 font-extrabold tracking-tight tabular-nums ${index === 0 ? "text-4xl" : "text-2xl text-forest"}`}>
                {figure.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <ul className="tiles-3 space-y-2.5 [&>li]:min-w-0">
        {sectionsFor(business?.role).map((section) => (
          <li key={section}>
            <Link href={`/${section}`} className="card flex items-center gap-3.5 active:scale-[0.99]">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-forest text-fresh">
                <Icon name={sectionIcon[section]!} className="size-6" />
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-extrabold text-forest">{t(`${section}Title`)}</span>
                <span className="block text-sm text-slate-600">{t(`${section}Text`)}</span>
              </span>
              <Icon name="arrow" className="ml-auto size-5 shrink-0 text-forest/40" />
            </Link>
          </li>
        ))}
      </ul>

      <Link href="/ia" className="flex items-center gap-3.5 rounded-[22px] bg-donation p-4 text-white active:scale-[0.99]">
        <Icon name="spark" className="size-8 shrink-0" />
        <span>
          <span className="block font-extrabold">{t("modelTitle")}</span>
          <span className="block text-sm text-white/85">{t("modelText")}</span>
        </span>
        <Icon name="arrow" className="ml-auto size-5 shrink-0" />
      </Link>
    </div>
  );
}
