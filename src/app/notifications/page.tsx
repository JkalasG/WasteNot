import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { notificationContent } from "@/lib/notification-text";
import type { NoSaleParams } from "@/lib/notify";
import { vapidKeys } from "@/lib/push";
import { pushDeviceId } from "@/lib/push-device";
import { MarkRead } from "./MarkRead";
import { NoSaleAlert } from "./NoSaleAlert";
import { PushToggle } from "./PushToggle";

export default async function NotificationsPage() {
  const business = await requireBusiness();
  const t = await getTranslations();
  const locale = await getLocale();
  const notifications = await getDb().notification.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const deviceId = await pushDeviceId();
  const pushActive = deviceId
    ? (await getDb().pushSubscription.count({ where: { id: deviceId, businessId: business.id } })) > 0
    : false;

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <MarkRead unread={notifications.filter((item) => !item.readAt).length} />
      <h1 className="text-2xl font-bold text-forest">{t("nav.notifications")}</h1>
      <PushToggle publicKey={(await vapidKeys()).publicKey} active={pushActive} />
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
          const { title, detail, href } = notificationContent(t, locale, business, item);
          return (
            <li key={item.id}>
              <Link href={href} className={`${look} hover:border-forest`}>
                <span className="block font-semibold">{title}</span>
                {detail && <span className="block">{detail}</span>}
                <span className="text-xs">{when}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
