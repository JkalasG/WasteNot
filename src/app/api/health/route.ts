import { getDb } from "@/lib/db";
import { getRedis } from "@/lib/redis";
import { heartbeatKey } from "@/lib/worker-heartbeat";

async function isOk(check: () => Promise<unknown>) {
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000));
  try {
    await Promise.race([check(), timeout]);
    return true;
  } catch {
    return false;
  }
}

/** The app is healthy with database and Redis; the worker is reported apart. */
export async function GET() {
  const [database, redis, worker] = await Promise.all([
    isOk(() => getDb().$queryRaw`SELECT 1`),
    isOk(() => getRedis().ping()),
    isOk(async () => {
      if (!(await getRedis().exists(heartbeatKey))) throw new Error("no heartbeat");
    }),
  ]);

  return Response.json({ database, redis, worker }, { status: database && redis ? 200 : 503 });
}
