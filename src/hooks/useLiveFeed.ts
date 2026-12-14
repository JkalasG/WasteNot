import { useEffect, useEffectEvent } from "react";
import { parseLiveEvent, type LiveEvent } from "@/lib/events";

type Listener = { event: (event: LiveEvent) => void; resync: () => void };

// Browsers allow few open connections, so every component shares one.
const listeners = new Set<Listener>();
let source: EventSource | null = null;

function connect() {
  let dropped = false;
  source = new EventSource("/api/events/stream");
  source.onopen = () => {
    if (dropped) listeners.forEach((listener) => listener.resync());
    dropped = false;
  };
  source.onerror = () => {
    dropped = true;
  };
  source.onmessage = (message) => {
    const event = parseLiveEvent(message.data);
    if (event) listeners.forEach((listener) => listener.event(event));
  };
}

/**
 * Listens to the live stream. `onResync` runs after a dropped connection comes
 * back: Pub/Sub does not keep what happened in between.
 */
export function useLiveFeed(onEvent: (event: LiveEvent) => void, onResync: () => void) {
  const handleEvent = useEffectEvent(onEvent);
  const handleResync = useEffectEvent(onResync);

  useEffect(() => {
    const listener: Listener = { event: (event) => handleEvent(event), resync: () => handleResync() };
    listeners.add(listener);
    if (!source) connect();

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        source?.close();
        source = null;
      }
    };
  }, []);
}
