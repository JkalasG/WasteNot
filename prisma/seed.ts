/**
 * Fictional demo businesses, close to each other, in two countries.
 * Re-running keeps existing rows (and whatever was edited in them).
 */
import { demoPassword, isDemoMode } from "../src/lib/demo";
import { getDb } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
import type { Prisma } from "../src/generated/prisma/client";

type DemoBusiness = Omit<Prisma.BusinessCreateInput, "passwordHash" | "isDemo" | "email" | "taxId"> & {
  slug: string;
};

const bolivia = {
  country: "BO",
  currency: "BOB",
  timezone: "America/La_Paz",
  language: "es",
  unitSystem: "METRIC",
} as const;

const unitedStates = {
  country: "US",
  currency: "USD",
  timezone: "America/Chicago",
  language: "en",
  unitSystem: "IMPERIAL",
} as const;

const paymentBo = "Transferencia — Banco Demo, cuenta 000-000000 (ficticia).";
const paymentUs = "Zelle: payments@example.com (demo account).";

const businesses: DemoBusiness[] = [
  // La Paz, Sopocachi
  {
    ...bolivia, slug: "espiga", name: "Panadería La Espiga", type: "BAKERY", role: "SELLER", verified: true,
    address: "Sopocachi, La Paz (demo)", latitude: -16.5103, longitude: -68.1295,
    paymentInstructions: paymentBo, offersDelivery: true, deliveryRadiusKm: 3, deliveryFee: 10,
  },
  {
    ...bolivia, slug: "mesa-andina", name: "Restaurante Mesa Andina", type: "RESTAURANT", role: "SELLER", verified: true,
    address: "Av. 20 de Octubre, La Paz (demo)", latitude: -16.5068, longitude: -68.1262,
    paymentInstructions: paymentBo,
  },
  {
    ...bolivia, slug: "cafe-nuevo", name: "Café Nuevo", type: "CAFE", role: "SELLER", verified: false,
    address: "Plaza Abaroa, La Paz (demo)", latitude: -16.5117, longitude: -68.1258,
  },
  {
    ...bolivia, slug: "sabor-de-casa", name: "Comedor Sabor de Casa", type: "DINER", role: "BUYER", verified: true,
    address: "San Pedro, La Paz (demo)", latitude: -16.503, longitude: -68.1352,
  },
  {
    ...bolivia, slug: "manos-unidas", name: "Comedor comunitario Manos Unidas", type: "COMMUNITY_KITCHEN",
    role: "BUYER", verified: true, address: "San Jorge, La Paz (demo)", latitude: -16.5145, longitude: -68.1219,
  },
  {
    ...bolivia, slug: "admin", name: "Administración WasteNot", type: "DISTRIBUTOR", role: "ADMIN", verified: true,
    address: "Sopocachi, La Paz (demo)", latitude: -16.5103, longitude: -68.1295,
  },
  // Austin, Texas
  {
    ...unitedStates, slug: "sunrise", name: "Sunrise Bakery", type: "BAKERY", role: "SELLER", verified: true,
    address: "East 6th St, Austin (demo)", latitude: 30.2642, longitude: -97.7297,
    paymentInstructions: paymentUs, offersDelivery: true, deliveryRadiusKm: 4.8, deliveryFee: 4,
  },
  {
    ...unitedStates, slug: "green-fork", name: "Green Fork Café", type: "CAFE", role: "SELLER", verified: true,
    address: "South Congress Ave, Austin (demo)", latitude: 30.252, longitude: -97.7487,
    paymentInstructions: paymentUs,
  },
  {
    ...unitedStates, slug: "eastside", name: "Eastside Diner", type: "DINER", role: "BUYER", verified: true,
    address: "East 11th St, Austin (demo)", latitude: 30.2697, longitude: -97.727,
  },
  {
    ...unitedStates, slug: "community-table", name: "Community Table Kitchen", type: "COMMUNITY_KITCHEN",
    role: "BUYER", verified: true, address: "Rainey St, Austin (demo)", latitude: 30.2591, longitude: -97.7384,
  },
];

async function main() {
  if (!isDemoMode()) {
    console.log("[seed] DEMO_MODE is off: nothing to do.");
    return;
  }

  const db = getDb();
  const passwordHash = await hashPassword(demoPassword);

  for (const { slug, ...business } of businesses) {
    const email = `${slug}@demo.wastenot.test`;
    await db.business.upsert({
      where: { email },
      update: {},
      create: { ...business, email, passwordHash, isDemo: true, taxId: `DEMO-${slug.toUpperCase()}` },
    });
  }

  console.log(`[seed] ${businesses.length} demo businesses ready.`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
