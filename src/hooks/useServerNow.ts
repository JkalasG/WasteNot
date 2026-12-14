import { useEffect, useState } from "react";

/**
 * A clock that follows the server's: a phone with the wrong time must not show
 * a different price. The first render uses `serverNow`, so it matches the HTML.
 */
export function useServerNow(serverNow: number, intervalMs = 1000) {
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    const offset = serverNow - Date.now();
    const id = setInterval(() => setNow(Date.now() + offset), intervalMs);
    return () => clearInterval(id);
  }, [serverNow, intervalMs]);

  return new Date(now);
}
