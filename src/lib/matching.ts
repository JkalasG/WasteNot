/**
 * How much a lot is worth telling one buyer about: distance, what it usually
 * buys, how soon the lot closes and whether it already knows the seller.
 * The reasons travel with the alert so the buyer sees why it arrived.
 */
export const maxMatchKm = 8;
export const matchThreshold = 35;

const nearKm = 1.5;
const urgentMs = 3 * 3_600_000;

export type MatchReason = "near" | "often" | "urgent" | "known";

export type MatchInput = {
  distanceKm: number;
  /** Past purchases of this buyer: all of them, and those of the lot's category. */
  purchases: number;
  purchasesOfCategory: number;
  boughtFromSeller: boolean;
  msLeft: number;
};

/** Too far is never a match, whatever else it has in favour. */
export function matchScore({ distanceKm, purchases, purchasesOfCategory, boughtFromSeller, msLeft }: MatchInput) {
  if (distanceKm > maxMatchKm) return { score: 0, reasons: [] as MatchReason[] };

  const affinity = purchases > 0 ? purchasesOfCategory / purchases : 0;
  const urgent = msLeft <= urgentMs;
  const reasons: MatchReason[] = [];
  if (distanceKm <= nearKm) reasons.push("near");
  if (purchasesOfCategory >= 2 && affinity >= 0.4) reasons.push("often");
  if (boughtFromSeller) reasons.push("known");
  if (urgent) reasons.push("urgent");

  const score = 40 * (1 - distanceKm / maxMatchKm) + 30 * affinity + (urgent ? 15 : 0) + (boughtFromSeller ? 15 : 0);
  return { score: Math.round(score), reasons };
}
