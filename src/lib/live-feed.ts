/** Redis Pub/Sub. One subscriber per process is shared by every open stream. */
import type { Redis } from "ioredis";
import { liveChannel, type LiveEvent } from "./events";
import { getRedis } from "./redis";

type Listener = (message: string) => void;

const globalForFeed = globalThis as unknown as { feed?: { subscriber: Redis; listeners: Set<Listener> } };

/** A lost notice must not undo the change that was already saved. */
export async function publishEvent(event: LiveEvent) {
  await getRedis()
    .publish(liveChannel, JSON.stringify(event))
    .catch((error: Error) => console.error("[live-feed]", error.message));
}

export async function subscribe(listener: Listener) {
  if (!globalForFeed.feed) {
    const subscriber = getRedis().duplicate();
    const listeners = new Set<Listener>();
    subscriber.on("error", (error) => console.error("[live-feed]", error.message));
    subscriber.on("message", (_, message) => listeners.forEach((each) => each(message)));
    globalForFeed.feed = { subscriber, listeners };
    await subscriber.subscribe(liveChannel);
  }

  const { listeners } = globalForFeed.feed;
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
