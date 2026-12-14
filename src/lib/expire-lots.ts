import { getDb } from "./db";
import { removeFromGeoIndex } from "./geo-index";
import { publishEvent } from "./live-feed";

/** Unsold lots whose pickup window closed. */
export async function expireLots(now: Date) {
  const db = getDb();
  const due = await db.flashLot.findMany({
    where: { status: "AVAILABLE", pickupEnd: { lte: now } },
    select: { id: true },
  });

  for (const { id } of due) {
    // Conditional: a reservation started just now wins.
    const { count } = await db.flashLot.updateMany({ where: { id, status: "AVAILABLE" }, data: { status: "EXPIRED" } });
    if (!count) continue;
    await removeFromGeoIndex(id);
    await publishEvent({ type: "LOT_REMOVED", lotId: id });
  }
}
