import { randomBytes, createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getRedis } from "./redis";

const cookieName = "wn_session";
const maxAgeSeconds = 60 * 60 * 24 * 7;

/** Redis keeps a hash of the token, so reading Redis does not hand out sessions. */
function keyFor(token: string) {
  return `wastenot:session:${createHash("sha256").update(token).digest("hex")}`;
}

/** Call from a Server Action. Always issues a new token. */
export async function createSession(businessId: string) {
  await destroySession();

  const token = randomBytes(32).toString("base64url");
  await getRedis().set(keyFor(token), businessId, "EX", maxAgeSeconds);

  // Plain http only happens on localhost or a phone testing over the LAN.
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function readSessionBusinessId() {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? getRedis().get(keyFor(token)) : null;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (!token) return;

  await getRedis().del(keyFor(token));
  store.delete(cookieName);
}
