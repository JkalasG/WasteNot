"use client";

import { useRouter } from "next/navigation";
import { useLiveFeed } from "@/hooks/useLiveFeed";

/** Keeps reservation screens current when the other side acts. */
export function LiveList() {
  const router = useRouter();
  useLiveFeed(
    (event) => {
      if (event.type === "RESERVATION_CHANGED" || event.type === "NOTIFICATION") router.refresh();
    },
    () => router.refresh(),
  );
  return null;
}
