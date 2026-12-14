"use client";

import { useEffect } from "react";
import { markAllRead } from "./actions";

/** Seeing the list reads it. */
export function MarkRead({ unread }: { unread: number }) {
  useEffect(() => {
    if (unread > 0) void markAllRead();
  }, [unread]);
  return null;
}
