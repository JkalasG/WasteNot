import { useEffect, useEffectEvent } from "react";
import { parseLiveEvent, type LiveEvent } from "@/lib/events";

/**
 * Listens to the live stream. `onResync` runs after a dropped connection comes
 * back: Pub/Sub does not keep what happened in between.
 */
export function useLiveFeed(onEvent: (event: LiveEvent) => void, onResync: () => void) {
  const handleEvent = useEffectEvent(onEvent);
  const handleResync = useEffectEvent(onResync);

  useEffect(() => {
    const source = new EventSource("/api/events/stream");
    let dropped = false;

    source.onopen = () => {
      if (dropped) handleResync();
      dropped = false;
    };
    source.onerror = () => {
      dropped = true;
    };
    source.onmessage = (message) => {
      const event = parseLiveEvent(message.data);
      if (event) handleEvent(event);
    };

    return () => source.close();
  }, []);
}
