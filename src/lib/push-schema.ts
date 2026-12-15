/**
 * What a browser sends to receive push. The server later calls `endpoint`, so
 * only the push services of the browsers are accepted: never an arbitrary URL.
 */
import { z } from "zod";

// `fcm.googleapis.com` exactly: other `googleapis.com` hosts, such as public storage, are not push services.
const pushHosts = [
  "fcm.googleapis.com", // Chrome, Edge on Android, Opera
  ".push.services.mozilla.com", // Firefox
  ".push.apple.com", // Safari
  ".notify.windows.com", // Edge on Windows
];

export function isPushEndpoint(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    pushHosts.some((host) => (host.startsWith(".") ? url.hostname.endsWith(host) : url.hostname === host))
  );
}

const base64url = /^[A-Za-z0-9_-]+={0,2}$/;

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushEndpoint),
  keys: z.object({
    p256dh: z.string().min(80).max(100).regex(base64url),
    auth: z.string().min(16).max(40).regex(base64url),
  }),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
