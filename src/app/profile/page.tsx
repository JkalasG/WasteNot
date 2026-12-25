import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { FollowButton } from "@/components/FollowButton";
import { logout } from "@/app/login/actions";
import { requireBusiness } from "@/lib/auth";
import { listFavorites } from "@/lib/favorites";
import { countries, currencies } from "@/lib/regions";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  const business = await requireBusiness();
  const t = await getTranslations();
  const locale = await getLocale();

  // Names are resolved on the server so both renders agree.
  const options = (codes: readonly string[], type: "region" | "currency") => {
    const names = new Intl.DisplayNames([locale], { type });
    return codes
      .map((code) => ({ value: code, label: names.of(code) ?? code }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
  };
  const zones = Intl.supportedValuesOf("timeZone");
  const favorites = business.role === "BUYER" ? await listFavorites(business.id) : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-forest">{t("nav.profile")}</h1>
        <p className="text-sm">
          {t(`enums.BusinessType.${business.type}`)}
          {` · ${t(business.verified ? "panel.verified" : "panel.unverified")}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/login" className="btn-secondary !px-4 !py-2 text-sm">
            {t("nav.switchAccount")}
          </Link>
          <form action={logout}>
            <button type="submit" className="btn-secondary !px-4 !py-2 text-sm">
              {t("nav.signOut")}
            </button>
          </form>
        </div>
      </div>
      <ProfileForm
        // A new account means a new form, not the previous one's state.
        key={business.id}
        isSeller={business.role === "SELLER"}
        isBuyer={business.role === "BUYER"}
        countries={options(countries, "region")}
        currencies={options(currencies, "currency")}
        timezones={zones.includes(business.timezone) ? zones : [business.timezone, ...zones]}
        initial={{
          name: business.name,
          address: business.address ?? "",
          phone: business.phone ?? "",
          taxId: business.taxId ?? "",
          latitude: business.latitude,
          longitude: business.longitude,
          country: business.country,
          currency: business.currency,
          timezone: business.timezone,
          unitSystem: business.unitSystem,
          paymentInstructions: business.paymentInstructions ?? "",
          offersDelivery: business.offersDelivery,
          deliveryRadiusKm: business.deliveryRadiusKm,
          deliveryFee: business.deliveryFee?.toNumber() ?? null,
          alertRadiusKm: business.alertRadiusKm,
          wasteBaselineKgWeek: business.wasteBaselineKgWeek?.toNumber() ?? null,
          noSaleAlertsEnabled: business.noSaleAlertsEnabled,
          noSaleAlertPercents: business.noSaleAlertPercents,
        }}
      />
      {favorites.length > 0 && (
        <section className="card space-y-3">
          <h2 className="font-bold text-forest">{t("favorites.title")}</h2>
          <ul className="space-y-2">
            {favorites.map(({ sellerId, seller }) => (
              <li key={sellerId} className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span className="min-w-0">{seller.name}</span>
                <FollowButton sellerId={sellerId} following />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
