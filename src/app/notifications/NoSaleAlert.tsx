import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/format";
import type { NoSaleParams } from "@/lib/notify";
import { ConfirmButton } from "@/components/ConfirmButton";
import { applyAlert, donateAlert, ignoreAlert } from "./actions";

type Props = { id: string; lotId: string | null; params: NoSaleParams; country: string };

export async function NoSaleAlert({ id, lotId, params, country }: Props) {
  const t = await getTranslations();
  const locale = await getLocale();
  const price = params.price === null ? null : formatMoney(params.price, params.currency, locale, country);

  return (
    <div className="space-y-2">
      <p className="font-semibold">
        {t("notifications.NO_SALE", { title: params.title, time: formatDuration(params.waitingMs) })}
      </p>
      <p>{price ? t("noSale.suggest", { price }) : t("noSale.noLower")}</p>
      {params.handled ? (
        <p className="font-semibold text-forest">{t(`noSale.${params.handled}`)}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {price && (
            <form action={applyAlert.bind(null, id)}>
              <button type="submit" className="btn-primary">
                {t("noSale.apply", { price })}
              </button>
            </form>
          )}
          <Link href={`/seller/lots/${lotId}/price`} className="py-1 font-semibold underline">
            {t("noSale.edit")}
          </Link>
          <ConfirmButton label={t("donation.give")} confirmLabel={t("donation.confirm")} action={donateAlert.bind(null, id)} />
          <form action={ignoreAlert.bind(null, id)}>
            <button type="submit" className="py-1 underline">
              {t("noSale.ignore")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
