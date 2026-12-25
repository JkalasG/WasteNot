import { headers } from "next/headers";
import { isDemoMode } from "./demo";
import { isJudgePhoneHost, judgeDomain } from "./judge-hosts";

/**
 * True for the phones of judge mode: the demo app loaded in a frame on its own
 * own host (`*.localhost`, or `seller.<domain>` on a public server). A browser drops SameSite=Lax cookies written inside a frame of
 * another site, so those phones need SameSite=None (and Secure, which browsers accept
 * on localhost even without https). Never true outside the demo.
 */
export async function isJudgePhone() {
  if (!isDemoMode()) return false;
  const h = await headers();
  // Behind a proxy the original host travels in x-forwarded-host (maybe a list: the first one is the browser's).
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0] ?? "";
  return isJudgePhoneHost(host.trim(), judgeDomain());
}
