import { getRedis } from "./redis";

/** Fixed window counter. Returns false once `limit` attempts were used. */
export async function allowAttempt(key: string, limit: number, windowSeconds: number) {
  const redisKey = `wastenot:rate:${key}`;
  const [[, count]] = (await getRedis()
    .multi()
    .incr(redisKey)
    .expire(redisKey, windowSeconds, "NX")
    .exec()) as [[Error | null, number], unknown];

  return count <= limit;
}

export async function resetAttempts(key: string) {
  await getRedis().del(`wastenot:rate:${key}`);
}
