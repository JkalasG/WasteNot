"use client";

import { useRouter } from "next/navigation";
import { useLiveFeed } from "@/hooks/useLiveFeed";

/** Reloads the page data when this lot changes. */
export function LiveRefresh({ lotId }: { lotId: string }) {
  const router = useRouter();
  useLiveFeed(
    (event) => {
      if (event.lotId === lotId) router.refresh();
    },
    () => router.refresh(),
  );
  return null;
}
