"use client";

import { useRouter } from "next/navigation";
import { useLiveFeed } from "@/hooks/useLiveFeed";

/** The counters move as soon as a handover is validated anywhere. */
export function LiveImpact() {
  const router = useRouter();
  useLiveFeed(
    (event) => {
      if (event.type === "IMPACT_UPDATED") router.refresh();
    },
    () => router.refresh(),
  );
  return null;
}
