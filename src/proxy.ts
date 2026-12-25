import { NextResponse } from "next/server";
import { judgeDomain } from "@/lib/judge-hosts";

/**
 * Only this app may show itself in a frame: the three phones of judge mode, which live on
 * `*.localhost` hosts of the page that frames them or, on a public server, on subdomains of
 * `JUDGE_DOMAIN`. No other site can frame it. The domain is read on every request because
 * a Docker image is built once and configured when it starts.
 */
export function proxy() {
  const domain = judgeDomain();
  const sources = ["'self'", "http://localhost:*", "http://*.localhost:*"];
  if (domain) sources.push(`https://${domain}`, `https://*.${domain}`);

  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", `frame-ancestors ${sources.join(" ")}`);
  return response;
}

// Pages and API routes; not the build's files nor anything with an extension (images, the service worker).
export const config = { matcher: ["/((?!_next/|.*\\..*).*)"] };
