import { headers } from "next/headers";

/** Address written into QR codes: the configured one, or the one being browsed. */
export async function baseUrl() {
  const request = await headers();
  return process.env.APP_URL || `${request.get("x-forwarded-proto") ?? "http"}://${request.get("host")}`;
}
