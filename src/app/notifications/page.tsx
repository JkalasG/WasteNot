import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import type { NoSaleParams, NotificationParams, NotificationType } from "@/lib/notify";
import { MarkRead } from "./MarkRead";
import { NoSaleAlert } from "./NoSaleAlert";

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
          return (
            <li key={item.id}>
              <Link
                href={
                  params.reservationId
                    ? `/reservations/${params.reservationId}`
                    : item.type === "DONATION_AVAILABLE"
                      ? `/buyer/lots/${item.lotId}`
                      : "/seller"
                }
                className={`${look} hover:border-forest`}
              >
                <span className="block font-semibold">{t(`notifications.${item.type as NotificationType}`, params)}</span>
                <span className="text-xs">{when}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
