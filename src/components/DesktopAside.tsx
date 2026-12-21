import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Icon, Logo, type IconName } from "./icons";

/** On a wide screen the phone has company: what the app is, and where to start. Hidden on a phone. */
export async function PitchAside() {
  const t = await getTranslations();
  const tr = t as unknown as ((key: string, values?: Record<string, string | number>) => string) & { raw: (key: string) => string[] };
  const steps: { href: string; icon: IconName; key: string }[] = [
    { href: "/login", icon: "login", key: "stepLogin" },
    { href: "/buyer", icon: "pin", key: "stepMarket" },
    { href: "/seller/new", icon: "cam", key: "stepPublish" },
    { href: "/ia", icon: "spark", key: "stepModel" },
  ];

  return (
    <aside className="aside-col max-w-md justify-self-end pr-4 text-[#d5eadf]">
      <div className="flex items-center gap-3 text-2xl font-extrabold text-white">
        <Logo className="size-10 text-white" />
        WasteNot
      </div>
      <h1 className="mt-6 text-4xl leading-[1.05] font-extrabold tracking-tight text-white">
        {t("shell.pitchTitle")} <span className="text-fresh">{t("shell.pitchAccent")}</span>
      </h1>
      <p className="mt-4 text-[#b5d1c2]">{t("shell.pitchText")}</p>
      <ol className="mt-6 grid gap-2">
        {steps.map(({ href, icon, key }, index) => (
          <li key={key}>
            <Link
              href={href}
              className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/6 px-3.5 py-3 font-bold text-white hover:border-fresh hover:bg-fresh/15"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-fresh text-sm text-forest">{index + 1}</span>
              <span>
                {tr(`shell.${key}.title`)}
                <small className="block font-medium text-[#9fc0ae]">{tr(`shell.${key}.text`)}</small>
              </span>
              <Icon name={icon} className="ml-auto size-5 shrink-0 text-fresh" />
            </Link>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export async function FeatureAside() {
  const t = await getTranslations();
  const tr = t as unknown as ((key: string, values?: Record<string, string | number>) => string) & { raw: (key: string) => string[] };
  const features: { icon: IconName; key: string }[] = [
    { icon: "bell", key: "featPush" },
    { icon: "cam", key: "featQr" },
    { icon: "spark", key: "featAi" },
    { icon: "shield", key: "featLock" },
  ];

  return (
    <aside className="aside-col max-w-md justify-self-start pl-4">
      <h2 className="mb-3 text-xl font-extrabold text-white">{t("shell.featuresTitle")}</h2>
      <ul className="grid gap-3">
        {features.map(({ icon, key }) => (
          <li key={key} className="flex gap-3.5 rounded-[18px] border border-white/10 bg-white/6 p-4">
            <Icon name={icon} className="size-6 shrink-0 text-fresh" />
            <span className="font-bold text-white">
              {tr(`shell.${key}.title`)}
              <small className="mt-0.5 block text-sm leading-snug font-medium text-[#9fc0ae]">{tr(`shell.${key}.text`)}</small>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
