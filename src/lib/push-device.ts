/** Which subscription belongs to the browser making the request. */
import { cookies, headers } from "next/headers";
import type { Locale } from "@/i18n/config";
import { getDb } from "./db";
import { isUuid } from "./ids";

const cookieName = "wn_push";

export async function rememberPushDevice(id: string) {
  (await cookies()).set(cookieName, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function pushDeviceId() {
  const id = (await cookies()).get(cookieName)?.value;
  return id && isUuid(id) ? id : null;
}

/**
 * Stops the push to this browser: on signing out, so that the next person to use
 * it does not read someone else's alerts.
 */
export async function forgetPushDevice(keepFor?: string) {
  const id = await pushDeviceId();
  if (!id) return;

  const { count } = await getDb().pushSubscription.deleteMany({
    where: { id, ...(keepFor && { businessId: { not: keepFor } }) },
  });
  if (count || !keepFor) (await cookies()).delete(cookieName);
}

export async function setPushDeviceLocale(locale: Locale) {
  const id = await pushDeviceId();
  if (id) await getDb().pushSubscription.updateMany({ where: { id }, data: { locale } });
}
