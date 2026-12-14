/** Food safety and time rules for a flash lot. Temperatures in °C. */
import type { LotCategory, StorageType } from "@/generated/prisma/enums";

export const temperatureRanges: Record<StorageType, { min: number; max: number }> = {
  REFRIGERATED: { min: -1, max: 5 },
  // -17.5 leaves room for 0 °F, which is -17.8 °C.
  FROZEN: { min: -60, max: -17.5 },
  AMBIENT: { min: 5, max: 30 },
};

/** Only allowed at room temperature when factory sealed. */
export const perishableCategories: readonly LotCategory[] = ["PROTEINS", "DAIRY"];

export const defaultStorage: Record<LotCategory, StorageType> = {
  VEGETABLES: "REFRIGERATED",
  PROTEINS: "REFRIGERATED",
  DAIRY: "REFRIGERATED",
  BAKERY: "AMBIENT",
  PREPARED_BASES: "REFRIGERATED",
};

/** Lots are for today or tomorrow. */
export const maxPickupHoursAhead = 48;
export const minPickupWindowMinutes = 15;
export const maxPreparedDaysAgo = 30;
export const preparedAgoChoices = ["0", "1", "3"] as const;
export const limitHourChoices = ["4", "8", "24"] as const;

/** Past the pickup window an unsold lot can no longer be taken. */
export function effectiveStatus<S extends string>(lot: { status: S; pickupEnd: Date }, now: Date) {
  return lot.status === "AVAILABLE" && lot.pickupEnd <= now ? "EXPIRED" : lot.status;
}
