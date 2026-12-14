/** After a handover each party scores the other, once. */
import { getDb } from "./db";
import { isUuid } from "./ids";

export const maxScore = 5;

export type Scores = { weightAccuracy: number | null; sanitaryState: number | null; punctuality: number | null };
export type Reputation = { average: number; count: number };

const valid = (score: number | null): score is number =>
  score !== null && Number.isInteger(score) && score >= 1 && score <= maxScore;

/**
 * The buyer scores what it received and how punctual the seller was; the seller
 * only the punctuality, since it handed over the food itself.
 */
export async function rateExchange(raterId: string, reservationId: string, scores: Scores) {
  if (!isUuid(reservationId)) return false;
  const db = getDb();
  const found = await db.reservation.findFirst({
    where: { id: reservationId, status: "COMPLETED", OR: [{ buyerId: raterId }, { lot: { sellerId: raterId } }] },
    select: { buyerId: true, lot: { select: { sellerId: true } } },
  });
  if (!found) return false;

  const buying = found.buyerId === raterId;
  const { weightAccuracy, sanitaryState, punctuality } = scores;
  if (!valid(punctuality) || (buying && (!valid(weightAccuracy) || !valid(sanitaryState)))) return false;

  const { count } = await db.rating.createMany({
    data: [
      {
        reservationId,
        raterId,
        rateeId: buying ? found.lot.sellerId : found.buyerId,
        weightAccuracy: buying ? weightAccuracy : null,
        sanitaryState: buying ? sanitaryState : null,
        punctuality,
      },
    ],
    skipDuplicates: true,
  });
  return count > 0;
}

export async function reputationOf(businessIds: string[]) {
  const groups = await getDb().rating.groupBy({
    by: ["rateeId"],
    where: { rateeId: { in: businessIds } },
    _avg: { weightAccuracy: true, sanitaryState: true, punctuality: true },
    _count: { _all: true },
  });

  return new Map<string, Reputation>(
    groups.map(({ rateeId, _avg, _count }) => {
      const averages = [_avg.weightAccuracy, _avg.sanitaryState, _avg.punctuality].filter((value) => value !== null);
      return [rateeId, { average: averages.reduce((sum, value) => sum + value, 0) / averages.length, count: _count._all }];
    }),
  );
}
