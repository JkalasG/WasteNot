"use client";

import { useEffect, useState } from "react";

/** The clock of the phone frame on a desktop; hidden on a real phone. */
export function StatusBar() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="statusbar" aria-hidden="true">
      <span suppressHydrationWarning>{time}</span>
      <span>{"5G ▮▮▮"}</span>
    </div>
  );
}
