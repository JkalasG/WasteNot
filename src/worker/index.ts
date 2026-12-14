/**
 * Background process for everything that depends on the clock:
 * lot expiry, scheduled prices and "no sales yet" alerts (later phases).
 */
import { applyAutoPrices } from "@/lib/auto-prices";
import { getDb } from "@/lib/db";
import { expireLots } from "@/lib/expire-lots";
import { syncGeoIndex } from "@/lib/geo-index";
import { rejectUnansweredDeliveries, releaseExpiredLocks } from "@/lib/reservations";
import { getRedis } from "@/lib/redis";
import { heartbeatKey, heartbeatTtlSeconds, tickSeconds } from "@/lib/worker-heartbeat";

type Job = { name: string; run: (now: Date) => Promise<void> };

const jobs: Job[] = [
  { name: "reservation-locks", run: releaseExpiredLocks },
  { name: "unanswered-deliveries", run: rejectUnansweredDeliveries },
  { name: "expire-lots", run: expireLots },
  { name: "auto-prices", run: applyAutoPrices },
  { name: "geo-index", run: syncGeoIndex },
];

let stopping = false;
let timer: NodeJS.Timeout | undefined;

async function tick() {
  const now = new Date();
  for (const job of jobs) {
    // One failing job must not stop the others.
    await job.run(now).catch((error) => console.error(`[worker] ${job.name}:`, error));
  }
  await getRedis()
    .set(heartbeatKey, now.toISOString(), "EX", heartbeatTtlSeconds)
    .catch((error: Error) => console.error("[worker] heartbeat:", error.message));
}

async function loop() {
  await tick();
  // Scheduling after the tick finishes prevents overlapping runs.
  if (!stopping) timer = setTimeout(loop, tickSeconds * 1000);
}

async function stop() {
  stopping = true;
  clearTimeout(timer);
  await Promise.allSettled([getDb().$disconnect(), getRedis().quit()]);
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log(`[worker] started, every ${tickSeconds}s`);
void loop();
