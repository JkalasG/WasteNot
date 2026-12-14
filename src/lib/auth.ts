/**
 * Data access layer for identity. The business always comes from the session,
 * never from anything the browser sends. Use it in pages AND in server actions.
 */
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { homePathFor } from "./access";
import { getDb } from "./db";
import { readSessionBusinessId } from "./session";

export const getCurrentBusiness = cache(async () => {
  const id = await readSessionBusinessId();
  if (!id) return null;

  // The password hash never leaves this query.
  return getDb().business.findUnique({ where: { id }, omit: { passwordHash: true } });
});

export type CurrentBusiness = NonNullable<Awaited<ReturnType<typeof getCurrentBusiness>>>;

export async function requireBusiness() {
  return (await getCurrentBusiness()) ?? redirect("/login");
}

export async function requireRole(role: Role) {
  const business = await requireBusiness();
  if (business.role !== role) redirect(homePathFor(business.role));
  return business;
}
