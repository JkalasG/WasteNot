/** Live events only say what changed; each screen then asks the server again. */
export const liveChannel = "wastenot:live-feed";

export const liveEventTypes = [
  "LOT_CREATED",
  "PRICE_UPDATED",
  "LOT_LOCKED",
  "LOT_UNLOCKED",
  "LOT_REMOVED",
  "RESERVATION_CHANGED",
  "NOTIFICATION",
  "IMPACT_UPDATED",
] as const;

export type LiveEvent = {
  type: (typeof liveEventTypes)[number];
  lotId: string;
  /** Only these businesses receive it; without it, everyone does. */
  to?: string[];
};

export function parseLiveEvent(raw: string): LiveEvent | null {
  try {
    const event = JSON.parse(raw) as Partial<LiveEvent>;
    return typeof event.lotId === "string" && liveEventTypes.includes(event.type!) ? (event as LiveEvent) : null;
  } catch {
    return null;
  }
}
