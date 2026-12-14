import { cookies } from "next/headers";
import { localeCookie, type Locale } from "./config";

export async function saveLocaleCookie(locale: Locale) {
  (await cookies()).set(localeCookie, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
