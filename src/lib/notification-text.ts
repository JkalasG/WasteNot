/** One wording for the notifications page and for the push sent to a device. */
import type { createTranslator } from "next-intl";
import type messages from "../../messages/en.json";
import type { Locale } from "@/i18n/config";
import { formatDuration } from "./duration";
import { formatDistance, formatMoney, type UnitSystem } from "./format";
import type { MatchParams, NoSaleParams, NotificationParams, NotificationType } from "./notify";

export type Translate = ReturnType<typeof createTranslator<typeof messages>>;

/** Alerts to buyers, which carry a price and the reasons they arrived. */
const matchTypes = ["LOT_MATCH", "FAVORITE_LOT", "PRICE_DROP"];

type Item = { type: string; params: unknown; lotId: string | null };
type Reader = { role: string; country: string; unitSystem: UnitSystem };

export function notificationContent(t: Translate, locale: Locale, reader: Reader, item: Item) {
  if (item.type === "NO_SALE") {
    const params = item.params as NoSaleParams;
    return {
      title: t("notifications.NO_SALE", { title: params.title, time: formatDuration(params.waitingMs) }),
      detail:
        params.price === null
          ? t("noSale.noLower")
          : t("noSale.suggest", { price: formatMoney(params.price, params.currency, locale, reader.country) }),
      href: "/notifications",
    };
  }

  const params = item.params as NotificationParams;
  const match = matchTypes.includes(item.type) ? (item.params as MatchParams) : null;
  const values = match
    ? { title: match.title, name: match.name, price: formatMoney(match.price, match.currency, locale, reader.country) }
    : params;

  return {
    title: t(`notifications.${item.type as Exclude<NotificationType, never>}`, values),
    detail: match
      ? [
          t("notifications.away", { distance: formatDistance(match.distanceKm, reader.unitSystem, locale) }),
          ...match.reasons.map((reason) => t(`notifications.reasons.${reason}`)),
        ].join(" · ")
      : null,
    href: params.reservationId
      ? `/reservations/${params.reservationId}`
      : reader.role === "BUYER"
        ? `/buyer/lots/${item.lotId}`
        : "/seller",
  };
}
