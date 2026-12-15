/**
 * How much a lot is worth telling one buyer about: distance, its kind of
 * kitchen, what it usually buys, how soon the lot closes and whether it already knows the seller.
 * The reasons travel with the alert so the buyer sees why it arrived.
 */
import type { BusinessType, LotCategory } from "@/generated/prisma/enums";

/** Distance points run out here; each buyer picks a shorter radius for its alerts. */
export const maxMatchKm = 8;
export const matchThreshold = 35;

const nearKm = 1.5;
const urgentMs = 3 * 3_600_000;

export type MatchReason = "near" | "often" | "urgent" | "ripe" | "known" | "kind";

/** What each kind of kitchen usually cooks with, before it has bought anything. */
export const typeAffinity: Record<BusinessType, readonly LotCategory[]> = {
  RESTAURANT: ["VEGETABLES", "PROTEINS", "DAIRY"],
  BAKERY: ["BAKERY", "DAIRY"],
  CAFE: ["BAKERY", "DAIRY"],
  HOTEL: ["VEGETABLES", "PROTEINS", "DAIRY", "BAKERY"],
  DINER: ["VEGETABLES", "PROTEINS", "PREPARED_BASES"],
  CATERING: ["VEGETABLES", "PROTEINS", "DAIRY", "PREPARED_BASES"],
  DARK_KITCHEN: ["VEGETABLES", "PROTEINS", "PREPARED_BASES"],
  COMMUNITY_KITCHEN: ["VEGETABLES", "PROTEINS", "BAKERY", "PREPARED_BASES"],
  DISTRIBUTOR: [],
};

export type MatchInput = {
  distanceKm: number;
  /** Past purchases of this buyer: all of them, and those of the lot's category. */
  purchases: number;
  purchasesOfCategory: number;
  boughtFromSeller: boolean;
  msLeft: number;
  /** Radius this buyer asked to hear about. */
  radiusKm?: number;
  /** The category suits this kind of business. */
  suitsType?: boolean;
  /** The photo classifier saw the food ageing: it is worth using soon. */
  ripe?: boolean;
};

/** Too far is never a match, whatever else it has in favour. */
export function matchScore({ distanceKm, purchases, purchasesOfCategory, boughtFromSeller, msLeft, ...buyer }: MatchInput) {
  if (distanceKm > (buyer.radiusKm ?? maxMatchKm)) return { score: 0, reasons: [] as MatchReason[] };

  const affinity = purchases > 0 ? purchasesOfCategory / purchases : 0;
  const urgent = msLeft <= urgentMs || buyer.ripe === true;
  const reasons: MatchReason[] = [];
  if (distanceKm <= nearKm) reasons.push("near");
  if (purchasesOfCategory >= 2 && affinity >= 0.4) reasons.push("often");
  if (boughtFromSeller) reasons.push("known");
  if (buyer.suitsType) reasons.push("kind");
  if (msLeft <= urgentMs) reasons.push("urgent");
  else if (buyer.ripe) reasons.push("ripe");

  const score = 40 * (1 - distanceKm / maxMatchKm) + 30 * affinity + (urgent ? 15 : 0) + (boughtFromSeller ? 15 : 0) + (buyer.suitsType ? 10 : 0);
  return { score: Math.round(score), reasons };
}
