/**
 * Totals of the impact screen. Everything comes from the database: an exchange
 * counts once it is handed over, and delivery fees are never counted.
 */
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import { mealsFrom } from "./impact";

/** One business looking at its own numbers, or `null` for the whole network. */
export type Scope = { sellerId: string } | { buyerId: string } | null;

type Group = {
  currency: string;
  donated: boolean;
  exchanges: number;
  kg: number;
  co2Kg: number;
  sellerRecovered: number;
  buyerSaved: number;
};

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

/** Money is never added across currencies. */
export function totalsOf(groups: Group[]) {
  const money = new Map<string, { currency: string; sellerRecovered: number; buyerSaved: number }>();
  const totals = { soldKg: 0, donatedKg: 0, co2Kg: 0, exchanges: 0 };

  for (const group of groups) {
    totals[group.donated ? "donatedKg" : "soldKg"] += group.kg;
    totals.co2Kg += group.co2Kg;
    totals.exchanges += group.exchanges;
    const sum = money.get(group.currency) ?? { currency: group.currency, sellerRecovered: 0, buyerSaved: 0 };
    sum.sellerRecovered = round(sum.sellerRecovered + group.sellerRecovered, 2);
    sum.buyerSaved = round(sum.buyerSaved + group.buyerSaved, 2);
    money.set(group.currency, sum);
  }

  const soldKg = round(totals.soldKg, 3);
  const donatedKg = round(totals.donatedKg, 3);
  return {
    soldKg,
    donatedKg,
    rescuedKg: round(soldKg + donatedKg, 3),
    co2Kg: round(totals.co2Kg, 3),
    meals: mealsFrom(soldKg + donatedKg),
    exchanges: totals.exchanges,
    money: [...money.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}

/** Of what was published and already closed, the share that did not go to waste. */
export function rescueRate(rescuedKg: number, expiredKg: number) {
  const closed = rescuedKg + expiredKg;
  return closed > 0 ? rescuedKg / closed : null;
}

const reservationsOf = (scope: Scope): Prisma.ReservationWhereInput =>
  !scope ? {} : "sellerId" in scope ? { lot: { sellerId: scope.sellerId } } : { buyerId: scope.buyerId };

export async function impactSummary(scope: Scope, range?: { from: Date; to: Date }) {
  const db = getDb();
  const groups = await db.impactLog.groupBy({
    by: ["currency", "donated"],
    where: {
      reservation: reservationsOf(scope),
      ...(range && { recordedAt: { gte: range.from, lt: range.to } }),
    },
    _count: { _all: true },
    _sum: { foodSavedKg: true, co2AvoidedKg: true, sellerRecovered: true, buyerSaved: true },
  });

  return totalsOf(
    groups.map(({ currency, donated, _count, _sum }) => ({
      currency,
      donated,
      exchanges: _count._all,
      kg: _sum.foodSavedKg?.toNumber() ?? 0,
      co2Kg: _sum.co2AvoidedKg?.toNumber() ?? 0,
      sellerRecovered: _sum.sellerRecovered?.toNumber() ?? 0,
      buyerSaved: _sum.buyerSaved?.toNumber() ?? 0,
    })),
  );
}

/**
 * How well published food finds someone. A buyer publishes nothing, so these
 * only make sense for a seller and for the whole network.
 */
export async function rescueIndicators(scope: { sellerId: string } | null) {
  const db = getDb();
  const [closed, reservations] = await Promise.all([
    db.flashLot.groupBy({
      by: ["status"],
      where: { ...scope, status: { in: ["COMPLETED", "EXPIRED"] } },
      _sum: { quantityKg: true },
    }),
    db.reservation.findMany({
      where: { ...reservationsOf(scope), status: { notIn: ["CANCELLED", "REJECTED", "NO_SHOW"] } },
      select: { createdAt: true, lot: { select: { publishedAt: true } } },
    }),
  ]);
  const kg = (status: "COMPLETED" | "EXPIRED") =>
    closed.find((group) => group.status === status)?._sum.quantityKg?.toNumber() ?? 0;
  const waits = reservations.map((each) => each.createdAt.getTime() - each.lot.publishedAt.getTime());

  return {
    rescueRate: rescueRate(kg("COMPLETED"), kg("EXPIRED")),
    msToReservation: waits.length ? waits.reduce((sum, wait) => sum + wait, 0) / waits.length : null,
  };
}
