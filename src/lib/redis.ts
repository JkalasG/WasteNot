import { Redis } from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis };

function createClient() {
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL is not set");
  const client = new Redis(url, { maxRetriesPerRequest: 2 });
  // Without a listener, a lost connection is reported as an unhandled error.
  client.on("error", (error) => console.error("[redis]", error.message));
  return client;
}

/** One client per process. Pub/Sub subscribers must use `getRedis().duplicate()`. */
export function getRedis() {
  return (globalForRedis.redis ??= createClient());
}
