import { headers } from "next/headers";
import { isDemoMode } from "./demo";

/**
 * Address written into QR codes and PDFs: the configured one. The `Host` header
 * comes from the caller, so it is only trusted while trying the app out.
 */
export async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production" && !isDemoMode()) {
    throw new Error("APP_URL is not set: it is needed to write addresses into QR codes and PDFs");
  }
  const request = await headers();
  return `${request.get("x-forwarded-proto") ?? "http"}://${request.get("host")}`;
}
