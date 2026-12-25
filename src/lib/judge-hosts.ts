/**
 * Where the phones of judge mode live. Cookies belong to a host name, so each phone gets
 * its own: `seller.localhost` on a computer, `seller.<domain>` on a public server (the
 * domain is `JUDGE_DOMAIN`, or the host of `APP_URL`). Pure functions: the judge page
 * (browser) and the server use the same rules.
 */
export const phoneHostLabels = ["seller", "buyer", "kitchen", "admin"] as const;
export type PhoneHostLabel = (typeof phoneHostLabels)[number];

function hostnameOf(value: string | undefined) {
  const text = (value ?? "").trim().toLowerCase();
  if (!text) return null;
  try {
    return new URL(text.includes("://") ? text : `https://${text}`).hostname || null;
  } catch {
    return null;
  }
}

const isLocalName = (host: string) => host === "localhost" || host.endsWith(".localhost");

/** The domain whose subdomains host the phones on a public server, or null when there is none to use. */
export function judgeDomain(env: Record<string, string | undefined> = process.env): string | null {
  const host = hostnameOf(env.JUDGE_DOMAIN) ?? hostnameOf(env.APP_URL);
  // An IP address or localhost has no subdomains to give out.
  if (!host || isLocalName(host) || host.startsWith("[") || /^[\d.]+$/.test(host)) return null;
  return host;
}

const withoutPort = (host: string) => host.toLowerCase().split(":")[0] ?? "";

/** True for the host of one phone: `<anything>.localhost`, or `<seller|buyer|kitchen|admin>.<domain>`. */
export function isJudgePhoneHost(host: string, domain: string | null) {
  const name = withoutPort(host);
  if (name.endsWith(".localhost")) return true;
  return domain !== null && phoneHostLabels.some((label) => name === `${label}.${domain}`);
}

/** True when a page at this host name can show the three phones. */
export function canShowPhones(hostname: string, domain: string | null) {
  const name = hostname.toLowerCase();
  if (isLocalName(name)) return true;
  return domain !== null && (name === domain || name.endsWith(`.${domain}`));
}

/** The host name of one phone, seen from a page at `hostname`. */
export function phoneHostname(label: PhoneHostLabel, hostname: string, domain: string | null) {
  return isLocalName(hostname.toLowerCase()) || domain === null ? `${label}.localhost` : `${label}.${domain}`;
}
