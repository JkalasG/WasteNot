"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { bridgeSource } from "@/lib/judge-bridge";

/** Tells the judge page which screen this phone just opened. Only does anything inside a frame. */
export function FrameBridge() {
  const path = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (window.parent !== window) {
      // The judge page sits on the parent origin: the phone has nothing private to say, but
      // it still names that origin when the browser tells it.
      const target = window.location.ancestorOrigins?.[0] ?? "*";
      window.parent.postMessage({ source: bridgeSource, type: "nav", path, prev: previous.current }, target);
    }
    previous.current = path;
  }, [path]);

  return null;
}
