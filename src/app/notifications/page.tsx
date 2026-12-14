import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatDistance, formatMoney } from "@/lib/format";
import type { MatchParams, NoSaleParams, NotificationParams, NotificationType } from "@/lib/notify";
import { MarkRead } from "./MarkRead";
import { NoSaleAlert } from "./NoSaleAlert";

/** Alerts to buyers, which carry a price and the reasons they arrived. */
const matchTypes = ["LOT_MATCH", "FAVORITE_LOT", "PRICE_DROP"];

export default async function NotificationsPage() {
  const business = await requireBusiness();
  const t = await getTranslations();
  const locale = await getLocale();
  const notifications = await getDb().notification.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <MarkRead unread={notifications.filter((item) => !item.readAt).length} />
      <h1 className="text-2xl font-bold text-forest">{t("nav.notifications")}</h1>
      {notifications.length === 0 && <p className="card">{t("notifications.empty")}</p>}
      <ul className="space-y-2">
        {notifications.map((item) => {
          const look = `card block !p-4 text-sm ${item.readAt ? "" : "!border-amber !bg-amber/10"}`;
          const when = formatDateTime(item.createdAt, business.timezone, locale);
          if (item.type === "NO_SALE") {
            return (
              <li key={item.id} className={look}>
                <NoSaleAlert
                  id={item.id}
                  lotId={item.lotId}
                  params={item.params as NoSaleParams}
                  country={business.country}
                />
                <span className="text-xs">{when}</span>
              </li>
            );
          }
          const params = item.params as NotificationParams;
          const match = matchTypes.includes(item.type) ? (item.params as MatchParams) : null;
          const values = match
            ? { title: match.title, name: match.name, price: formatMoney(match.price, match.currency, locale, business.country) }
            : params;
          const why = match && [
            t("notifications.away", { distance: formatDistance(match.distanceKm, business.unitSystem, locale) }),
            ...match.reasons.map((reason) => t(`notifications.reasons.${reason}`)),
          ];
          return (
            <li key={item.id}>
              <Link
                href={
                  params.reservationId
                    ? `/reservations/${params.reservationId}`
                    : business.role === "BUYER"
                      ? `/buyer/lots/${item.lotId}`
                      : "/seller"
                }
                className={`${look} hover:border-forest`}
              >
                <span className="block font-semibold">{t(`notifications.${item.type as NotificationType}`, values)}</span>
                {why && <span className="block">{why.join(" · ")}</span>}
                <span className="text-xs">{when}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
