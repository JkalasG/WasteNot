import { cookies } from "next/headers";
import { isJudgePhone } from "@/lib/embedded";
import { localeCookie, type Locale } from "./config";

export async function saveLocaleCookie(locale: Locale) {
  // The phones of judge mode live in frames: see isJudgePhone.
  const embedded = await isJudgePhone();
  (await cookies()).set(localeCookie, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: embedded ? "none" : "lax",
    secure: embedded,
  });
}
