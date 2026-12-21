import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { requireRole } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { listForReview } from "@/lib/registration";
import { approveBusiness, restartDemo } from "./actions";
import { Disputes } from "./Disputes";
import { FreshnessSettings } from "./FreshnessSettings";
import { PhotoTester } from "./PhotoTester";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ reset?: string; freshness?: string }> }) {
  const admin = await requireRole("ADMIN");
  const { reset, freshness } = await searchParams;
  const t = await getTranslations();
  const locale = await getLocale();
  const businesses = await listForReview();
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const pending = businesses.filter((business) => !business.verified).length;

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-bold text-forest">{t("admin.title")}</h1>
      <p role="status" className="text-sm font-semibold">
        {t("admin.pending", { count: pending })}
      </p>
      <ul className="web-cols space-y-3">
        {businesses.map((business) => (
          <li key={business.id} className={`card space-y-2 !p-4 text-sm ${business.verified ? "" : "!border-amber"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-forest">{business.name}</h2>
              <span className="text-xs font-semibold">
                {`${t(`enums.Role.${business.role}`)} · ${t(`enums.BusinessType.${business.type}`)}`}
              </span>
            </div>
            <dl className="divide-y divide-forest/10">
              {[
                [t("register.email"), business.email],
                [t("profile.country"), countryNames.of(business.country)],
                [t("register.sanitaryLicense"), business.sanitaryLicense ?? t("admin.missing")],
                [t("register.taxId"), business.taxId ?? t("admin.missing")],
                [t("register.address"), business.address ?? t("admin.missing")],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1">
                  <dt>{label}</dt>
                  <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            {business.verified ? (
              <p className="font-semibold text-forest">{t("panel.verified")}</p>
            ) : (
              <ConfirmButton
                label={t("admin.approve")}
                confirmLabel={t("admin.confirm")}
                action={approveBusiness.bind(null, business.id)}
              />
            )}
          </li>
        ))}
      </ul>
      <FreshnessSettings result={freshness} />
      <PhotoTester withSamples={isDemoMode()} />
      <Disputes timeZone={admin.timezone} />
      {isDemoMode() && (
        <section className="card space-y-2 text-sm">
          <h2 className="text-base font-bold text-forest">{t("admin.demoTitle")}</h2>
          <p>{t("admin.demoText")}</p>
          {reset && (
            <p role="status" className="notice-success">
              {t("admin.resetDone")}
            </p>
          )}
          <ConfirmButton label={t("admin.reset")} confirmLabel={t("admin.confirmReset")} action={restartDemo} />
        </section>
      )}
    </div>
  );
}
