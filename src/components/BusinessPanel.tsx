import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { CurrentBusiness } from "@/lib/auth";

export async function BusinessPanel({ business, children }: { business: CurrentBusiness; children?: ReactNode }) {
  const t = await getTranslations();

  return (
    <>
      <h1 className="text-2xl font-bold text-forest">{business.name}</h1>
      <p className="text-sm">
        {t(`enums.BusinessType.${business.type}`)}
        {` · ${t(business.verified ? "panel.verified" : "panel.unverified")}`}
      </p>
      {!business.verified && (
        <p role="status" className="notice-warning mt-4">
          {t(business.role === "SELLER" ? "panel.cannotPublish" : "panel.cannotReserve")}
        </p>
      )}
      {children ?? <p className="card mt-6">{t("pages.comingSoon")}</p>}
    </>
  );
}
