"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Inside the phone frame the page scrolls in a box, not the window: a new page starts at the top. */
export function ScrollReset() {
  const pathname = usePathname();
  useEffect(() => {
    document.querySelector(".scroller")?.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}
