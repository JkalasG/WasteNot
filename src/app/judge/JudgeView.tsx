import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { Icon, Logo } from "@/components/icons";
import { homePathFor } from "@/lib/access";
import { getCurrentBusiness } from "@/lib/auth";
import { impactSummary } from "@/lib/dashboard";
import { isDemoMode } from "@/lib/demo";
import { formatWeight } from "@/lib/format";
import { judgeStops, testedFigures } from "@/lib/judge";
import { judgeDomain } from "@/lib/judge-hosts";
import { judgeLogin } from "../login/actions";
import { JudgeStage } from "./JudgeStage";

// The three phones, in the order of the story: the seller posts, the buyer reserves,
// the community kitchen receives what does not sell.
const phoneKeys = ["post", "reserve", "donate"] as const;

/** The judge view: three live phones, the figures and the tour. Shown at `/` and at `/judge` while the demo is on. */
export async function JudgeView() {
  // Judge mode needs the demo accounts: without them there is nothing to sign in as.
  if (!isDemoMode()) notFound();

  const t = await getTranslations("judge");
  const locale = await getLocale();
  const business = await getCurrentBusiness();
  const network = await impactSummary(null);
  const count = (value: number) => new Intl.NumberFormat(locale).format(value);
  const units = business?.unitSystem ?? "METRIC";

  const frames = phoneKeys.map((key) => ({ key, role: t(`frames.${key}.role`), name: t(`frames.${key}.name`) }));
  const tested = [
    { value: count(testedFigures.photos), label: t("figPhotos") },
    { value: `${testedFigures.medianMs} ms`, label: t("figSpeed") },
    { value: `${testedFigures.freshFishBlocked.before}% → ${testedFigures.freshFishBlocked.after}%`, label: t("figFish") },
    { value: count(testedFigures.unitTests), label: t("figTests") },
  ];
  const live = [
    { value: formatWeight(network.rescuedKg, units, locale), label: t("liveRescued") },
    { value: count(network.meals), label: t("liveMeals") },
    { value: count(network.exchanges), label: t("liveHandovers") },
  ];

  // Judge mode is a page of its own: it covers the phone shell the rest of the app lives in.
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[radial-gradient(ellipse_at_top,#1f5a42,#0f2b21_60%,#0a1d16)] text-white">
      <div className="mx-auto max-w-[1850px] space-y-10 px-5 py-4 min-[640px]:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2.5 text-xl font-extrabold">
            <Logo className="size-9" />
            WasteNot
            <span className="rounded-full bg-fresh px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-forest uppercase">{t("kicker")}</span>
          </p>
          <div className="flex items-center gap-3">
            <LocaleSwitcher />
            <Link
              href={business ? homePathFor(business.role) : "/login"}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-forest active:scale-[0.98]"
            >
              {business ? t("continueApp", { name: business.name }) : t("enterReal")}
              <Icon name="arrow" className="size-4" />
            </Link>
          </div>
        </header>

        <JudgeStage frames={frames} lang={locale} domain={judgeDomain()} />

        <section className="mx-auto max-w-5xl rounded-[24px] border border-white/12 bg-white/6 p-5">
          <h2 className="text-lg font-extrabold">{t("principleTitle")}</h2>
          <p className="mt-2 text-[#d5eadf]">{t("principleText")}</p>
          <Link href="/ia" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-fresh underline">
            {t("principleLink")}
            <Icon name="arrow" className="size-4" />
          </Link>
        </section>

        <section aria-label={t("testedTitle")} className="mx-auto max-w-5xl">
          <h2 className="mb-3 text-sm font-extrabold tracking-wide text-fresh uppercase">{t("testedTitle")}</h2>
          <dl className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
            {tested.map((figure) => (
              <div key={figure.label} className="rounded-[20px] border border-white/12 bg-white/6 p-4">
                <dd className="text-2xl font-extrabold tracking-tight tabular-nums">{figure.value}</dd>
                <dt className="mt-1 text-xs font-semibold text-[#9fc0ae]">{figure.label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-[#9fc0ae]">{t("testedNote")}</p>

          <h2 className="mt-6 mb-3 text-sm font-extrabold tracking-wide text-fresh uppercase">{t("liveTitle")}</h2>
          <dl className="grid grid-cols-3 gap-3">
            {live.map((figure) => (
              <div key={figure.label} className="rounded-[20px] border border-white/12 bg-white/6 p-4">
                <dd className="text-xl font-extrabold tracking-tight tabular-nums">{figure.value}</dd>
                <dt className="mt-1 text-xs font-semibold text-[#9fc0ae]">{figure.label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-[#9fc0ae]">{t("liveNote")}</p>
        </section>

        <details className="mx-auto max-w-3xl rounded-[24px] border border-white/12 bg-white/6 p-5 [&_summary]:cursor-pointer">
          <summary className="text-lg font-extrabold">{t("tourTitle")}</summary>
          <p className="mt-2 text-sm text-[#b5d1c2]">{t("tourText")}</p>
          <ol className="mt-4 space-y-3">
            {judgeStops.map((stop, index) => (
              <li key={stop.key} className="rounded-2xl bg-white p-4 text-slate-800">
                <p className="text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                  {t("stopLabel", { number: index + 1 })}
                  {" · "}
                  {t(`stops.${stop.key}.who`)}
                </p>
                <h3 className="text-base font-extrabold text-forest">{t(`stops.${stop.key}.title`)}</h3>
                <p className="mt-1 text-sm">{t(`stops.${stop.key}.text`)}</p>
                <form action={judgeLogin.bind(null, stop.key)} className="mt-3">
                  <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 font-extrabold text-white">
                    {t(`stops.${stop.key}.button`)}
                    <Icon name="arrow" className="size-5" />
                  </button>
                </form>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-[#b5d1c2]">{t("resetHint")}</p>
        </details>
      </div>
    </div>
  );
}
