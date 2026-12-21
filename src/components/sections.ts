import type { Role } from "@/generated/prisma/enums";
import type { IconName } from "./icons";

/** A signed-in business only sees its own panel; visitors see both. */
export function sectionsFor(role: Role | undefined) {
  if (role === "SELLER") return ["seller", "impact"] as const;
  if (role === "BUYER") return ["buyer", "impact"] as const;
  if (role === "ADMIN") return ["admin", "impact"] as const;
  return ["seller", "buyer", "impact"] as const;
}

export type TabKey = "home" | "seller" | "buyer" | "admin" | "reservations" | "impact" | "model" | "profile" | "signIn";

type TabSpec = { key: TabKey; href: string; icon: IconName; also?: string[] };

const spec: Record<TabKey, TabSpec> = {
  home: { key: "home", href: "/", icon: "home" },
  seller: { key: "seller", href: "/seller/new", icon: "store", also: ["/seller"] },
  buyer: { key: "buyer", href: "/buyer", icon: "home" },
  admin: { key: "admin", href: "/admin", icon: "shield" },
  reservations: { key: "reservations", href: "/reservations", icon: "qr", also: ["/receipts", "/handover"] },
  impact: { key: "impact", href: "/impact", icon: "chart" },
  model: { key: "model", href: "/ia", icon: "spark" },
  profile: { key: "profile", href: "/profile", icon: "user", also: ["/notifications"] },
  signIn: { key: "signIn", href: "/login", icon: "login", also: ["/register"] },
};

/** The bottom bar of the app: what each kind of visitor can open from any page. */
export function tabsFor(role: Role | undefined): TabSpec[] {
  const keys: TabKey[] =
    role === "SELLER"
      ? ["seller", "reservations", "impact", "model", "profile"]
      : role === "BUYER"
        ? ["buyer", "reservations", "impact", "model", "profile"]
        : role === "ADMIN"
          ? ["admin", "impact", "model", "profile"]
          : ["home", "impact", "model", "signIn"];
  return keys.map((key) => spec[key]);
}
