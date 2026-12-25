import type { NextRequest } from "next/server";
import { pickLocale } from "@/i18n/config";
import { saveLocaleCookie } from "@/i18n/cookie";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/demo";
import { demoEmailOf, findJudgeStop } from "@/lib/judge";
import { createSession } from "@/lib/session";

/**
 * Judge mode: each phone of the judge page loads this address inside its own iframe.
 * It signs that frame in as one fictional business and sends it to the screen where
 * its scenario starts. Only the stops listed in `judgeStops` can be entered, and only
 * while the demo is on.
 */
// A relative Location keeps the host the phone was opened on (`seller.localhost`, ...):
// the sign-in cookie belongs to that host, so the next page has to load from it too.
const redirectTo = (path: string) => new Response(null, { status: 307, headers: { Location: path } });

export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  if (!isDemoMode()) return redirectTo("/");

  const stop = findJudgeStop((await params).key);
  if (!stop) return redirectTo("/judge");

  const business = await getDb().business.findFirst({ where: { email: demoEmailOf(stop.account), isDemo: true } });
  if (!business) return redirectTo("/judge");

  await saveLocaleCookie(pickLocale(request.nextUrl.searchParams.get("lang") ?? undefined));
  await createSession(business.id, { embedded: true });
  return redirectTo(stop.to);
}
