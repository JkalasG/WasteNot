import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import type { NotificationParams, NotificationType } from "@/lib/notify";
import { MarkRead } from "./MarkRead";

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
          const params = item.params as NotificationParams;
          return (
            <li key={item.id}>
              <Link
                href={`/reservations/${params.reservationId}`}
                className={`card block !p-4 text-sm hover:border-forest ${item.readAt ? "" : "!border-amber !bg-amber/10"}`}
              >
                <span className="block font-semibold">{t(`notifications.${item.type as NotificationType}`, params)}</span>
                <span className="text-xs">{formatDateTime(item.createdAt, business.timezone, locale)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
