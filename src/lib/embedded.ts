import { headers } from "next/headers";
import { isDemoMode } from "./demo";

/**
 * True for the phones of judge mode: the demo app loaded in a frame on its own
 * `*.localhost` host. A browser drops SameSite=Lax cookies written inside a frame of
 * another site, so those phones need SameSite=None (and Secure, which browsers accept
 * on localhost even without https). Never true outside the demo.
 */
export async function isJudgePhone() {
  if (!isDemoMode()) return false;
  const host = ((await headers()).get("host") ?? "").split(":")[0] ?? "";
  return host.endsWith(".localhost");
}
