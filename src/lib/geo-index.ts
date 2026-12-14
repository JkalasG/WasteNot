/**
 * Redis Geo index of available lots, placed at their seller. Postgres is the
 * truth: `syncGeoIndex` rebuilds the index, so losing Redis loses nothing.
 */
import { getDb } from "./db";
import { getRedis } from "./redis";

const key = "wastenot:geo:lots";

type Place = { latitude: number; longitude: number };

export async function addToGeoIndex(lotId: string, { latitude, longitude }: Place) {
  await getRedis()
    .geoadd(key, longitude, latitude, lotId)
    .catch((error: Error) => console.error("[geo]", error.message));
}

export async function removeFromGeoIndex(lotId: string) {
  await getRedis()
    .zrem(key, lotId)
    .catch((error: Error) => console.error("[geo]", error.message));
}

/** Lot ids within the radius, nearest first, with their distance in km. */
export async function lotsNear({ latitude, longitude }: Place, radiusKm: number) {
  const found = (await getRedis().call(
    "GEOSEARCH", key, "FROMLONLAT", longitude, latitude, "BYRADIUS", radiusKm, "km", "ASC", "WITHDIST",
  )) as [string, string][];
  return new Map(found.map(([lotId, km]) => [lotId, Number(km)]));
}

/** Adds what is missing, moves sellers that changed place and drops the rest. */
export async function syncGeoIndex(now: Date) {
  const lots = await getDb().flashLot.findMany({
    where: { status: { in: ["AVAILABLE", "LOCKED"] }, pickupEnd: { gt: now } },
    select: { id: true, seller: { select: { latitude: true, longitude: true } } },
  });
  const redis = getRedis();
  const current = new Set(lots.map((lot) => lot.id));
  const stale = (await redis.zrange(key, 0, -1)).filter((id) => !current.has(id));

  if (stale.length) await redis.zrem(key, ...stale);
  for (const lot of lots) await redis.geoadd(key, lot.seller.longitude, lot.seller.latitude, lot.id);
}
