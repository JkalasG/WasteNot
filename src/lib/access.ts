import type { BusinessType, Role } from "@/generated/prisma/enums";

/** Where each role lands. */
export function homePathFor(role: Role) {
  // A seller comes to publish: the photo and what the models see come first.
  if (role === "SELLER") return "/seller/new";
  if (role === "BUYER") return "/buyer";
  return "/admin";
}

/** Only verified businesses may publish or reserve. */
export function canPublish(business: { role: Role; verified: boolean }) {
  return business.role === "SELLER" && business.verified;
}

export function canReserve(business: { role: Role; verified: boolean }) {
  return business.role === "BUYER" && business.verified;
}

/** Donations are only for community kitchens. */
export function canReceiveDonations(business: { role: Role; verified: boolean; type: BusinessType }) {
  return canReserve(business) && business.type === "COMMUNITY_KITCHEN";
}
