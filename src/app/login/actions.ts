"use server";

import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { saveLocaleCookie } from "@/i18n/cookie";
import { homePathFor } from "@/lib/access";
import { clientAddress } from "@/lib/client-address";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/demo";
import { demoEmailOf, findJudgeStop } from "@/lib/judge";
import { hashPassword, verifyPassword } from "@/lib/password";
import { forgetPushDevice } from "@/lib/push-device";
import { allowAttempt, resetAttempts } from "@/lib/rate-limit";
import { createSession, destroySession } from "@/lib/session";
import type { Role } from "@/generated/prisma/enums";

export type LoginState = { error?: "invalidCredentials" | "tooManyAttempts"; email?: string };

// Checked when the email does not exist, so both failures take as long.
let dummyHash: Promise<string> | undefined;

async function startSession(business: { id: string; role: Role; language: string }, to?: string) {
  await createSession(business.id);
  // Signing in as someone else on this browser ends the previous push.
  await forgetPushDevice(business.id);
  redirect(to ?? homePathFor(business.role));
}

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 254);
  const password = String(formData.get("password") ?? "").slice(0, 200);

  // Per caller and email, so that typing someone's email wrongly cannot lock them out;
  // per caller, against trying many emails; per email, against many callers.
  const from = await clientAddress();
  const attempt = `login:${from}:${email}`;
  const allowed =
    (await allowAttempt(attempt, 5, 300)) &&
    (await allowAttempt(`login-from:${from}`, 30, 300)) &&
    (await allowAttempt(`login-email:${email}`, 50, 3600));
  if (!allowed) return { error: "tooManyAttempts", email };

  const business = await getDb().business.findUnique({ where: { email } });
  const hash = business?.passwordHash ?? (await (dummyHash ??= hashPassword("unused")));
  const valid = await verifyPassword(password, hash);
  if (!business || !valid) return { error: "invalidCredentials", email };

  await resetAttempts(attempt);
  await startSession(business);
  return {};
}

export async function demoLogin(businessId: string) {
  if (!isDemoMode()) redirect("/login");

  // The id comes from the browser: only demo accounts can be entered this way.
  const business = await getDb().business.findFirst({ where: { id: businessId, isDemo: true } });
  if (!business) redirect("/login");

  // Whoever tries the demo keeps reading in the language they arrived with,
  // whatever the fictional business prefers.
  await saveLocaleCookie((await getLocale()) as Locale);
  await startSession(business);
}

/** Judge mode: sign in as the account of one stop of the tour and land where it starts. */
export async function judgeLogin(stopKey: string) {
  if (!isDemoMode()) redirect("/login");

  // The key comes from the browser: it only picks a stop from the fixed list.
  const stop = findJudgeStop(stopKey);
  if (!stop) redirect("/judge");
  const business = await getDb().business.findFirst({ where: { email: demoEmailOf(stop.account), isDemo: true } });
  if (!business) redirect("/judge");

  await saveLocaleCookie((await getLocale()) as Locale);
  await startSession(business, stop.to);
}

export async function logout() {
  await destroySession();
  await forgetPushDevice();
  redirect("/");
}
