"use server";

import { getDb } from "@/lib/db";
import { setPushDeviceLocale } from "@/lib/push-device";
import { readSessionBusinessId } from "@/lib/session";
import { isLocale } from "./config";
import { saveLocaleCookie } from "./cookie";

/** Saving the cookie re-renders the page in place, so client state is kept. */
export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;

  await saveLocaleCookie(locale);
  await setPushDeviceLocale(locale);

  // Also remembered on the account: background alerts are written in it.
  const id = await readSessionBusinessId();
  if (id) await getDb().business.updateMany({ where: { id }, data: { language: locale } });
}
