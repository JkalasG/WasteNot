import { headers } from "next/headers";

/**
 * Who is calling, for rate limits. Behind a proxy the last `x-forwarded-for`
 * entry is the one the proxy itself appended; the first ones are written by the
 * caller and can be anything. Without a proxy there is no address to read.
 */
export async function clientAddress() {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",").at(-1)?.trim() || "direct";
}
