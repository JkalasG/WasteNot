/** A new business starts unverified: it cannot publish or reserve until approved. */
import { getDb } from "./db";
import { hashPassword } from "./password";
import { countryDefaults } from "./regions";
import type { Registration } from "./registration-schema";

/** Returns null when the email already has an account. */
export async function register({ password, ...business }: Registration) {
  const passwordHash = await hashPassword(password);
  const [created] = await getDb().business.createManyAndReturn({
    data: [{ ...business, ...countryDefaults(business.country), passwordHash, verified: false }],
    skipDuplicates: true,
    select: { id: true, role: true, language: true },
  });
  return created ?? null;
}

export function listForReview() {
  return getDb().business.findMany({
    where: { role: { not: "ADMIN" } },
    omit: { passwordHash: true },
    orderBy: [{ verified: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function approve(businessId: string) {
  const { count } = await getDb().business.updateMany({
    where: { id: businessId, verified: false, role: { not: "ADMIN" } },
    data: { verified: true },
  });
  return count > 0;
}
