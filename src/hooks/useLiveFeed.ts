import { useEffect, useEffectEvent } from "react";
import { parseLiveEvent, type LiveEvent } from "@/lib/events";

type Listener = { event: (event: LiveEvent) => void; resync: () => void };

// Browsers allow few open connections, so every component shares one.
const listeners = new Set<Listener>();
let source: EventSource | null = null;

function connect() {
  source = new EventSource("/api/events/stream");
  // Runs on the first connection too: what happened between drawing the screen
  // and connecting was not heard, and Pub/Sub does not keep it.
  source.onopen = () => listeners.forEach((listener) => listener.resync());
  source.onmessage = (message) => {
    const event = parseLiveEvent(message.data);
    if (event) listeners.forEach((listener) => listener.event(event));
  };
}

/**
 * Listens to the live stream. `onResync` runs each time the connection opens,
 * including after a drop: the screen asks the server again.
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
