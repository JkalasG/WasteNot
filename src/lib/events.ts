/** Live events only say what changed; each screen then asks the server again. */
export const liveChannel = "wastenot:live-feed";

export const liveEventTypes = ["LOT_CREATED", "PRICE_UPDATED", "LOT_REMOVED"] as const;
export type LiveEvent = { type: (typeof liveEventTypes)[number]; lotId: string };

export function parseLiveEvent(raw: string): LiveEvent | null {
  try {
    const event = JSON.parse(raw) as Partial<LiveEvent>;
    return typeof event.lotId === "string" && liveEventTypes.includes(event.type!) ? (event as LiveEvent) : null;
  } catch {
    return null;
  }
}
