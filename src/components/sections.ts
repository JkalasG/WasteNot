import type { Role } from "@/generated/prisma/enums";

/** A signed-in business only sees its own panel; visitors see both. */
export function sectionsFor(role: Role | undefined) {
  if (role === "SELLER") return ["seller", "impact"] as const;
  if (role === "BUYER") return ["buyer", "impact"] as const;
  if (role === "ADMIN") return ["admin", "impact"] as const;
  return ["seller", "buyer", "impact"] as const;
}
