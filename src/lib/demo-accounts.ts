/** Fictional businesses, close to each other, in two countries. */
import type { Prisma } from "@/generated/prisma/client";

export type DemoBusiness = Omit<Prisma.BusinessCreateInput, "passwordHash" | "isDemo" | "email" | "taxId"> & {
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

export const demoBusinesses: DemoBusiness[] = [
  // La Paz, Sopocachi
  {
    ...bolivia, slug: "espiga", name: "Panadería La Espiga", type: "BAKERY", role: "SELLER", verified: true,
    address: "Sopocachi, La Paz (demo)", latitude: -16.5103, longitude: -68.1295,
    paymentInstructions: paymentBo, offersDelivery: true, deliveryRadiusKm: 3, deliveryFee: 10,
    wasteBaselineKgWeek: 30,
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
    ...bolivia, slug: "dulce-luna", name: "Pastelería Dulce Luna", type: "BAKERY", role: "SELLER", verified: true,
    address: "Miraflores, La Paz (demo)", latitude: -16.5033, longitude: -68.1189,
    paymentInstructions: paymentBo, offersDelivery: true, deliveryRadiusKm: 2.5, deliveryFee: 8,
    wasteBaselineKgWeek: 18,
  },
  {
    ...bolivia, slug: "hotel-plaza", name: "Hotel Plaza Andino", type: "HOTEL", role: "SELLER", verified: true,
    address: "Av. Mariscal Santa Cruz, La Paz (demo)", latitude: -16.4968, longitude: -68.1336,
    paymentInstructions: paymentBo, wasteBaselineKgWeek: 60,
  },
  {
    ...bolivia, slug: "altiplano", name: "Catering Altiplano", type: "CATERING", role: "SELLER", verified: true,
    address: "Obrajes, La Paz (demo)", latitude: -16.5262, longitude: -68.1065,
    paymentInstructions: paymentBo, offersDelivery: true, deliveryRadiusKm: 6, deliveryFee: 15,
    wasteBaselineKgWeek: 45,
  },
  {
    ...bolivia, slug: "wayra", name: "Cocina Oculta Wayra", type: "DARK_KITCHEN", role: "SELLER", verified: true,
    address: "Calacoto, La Paz (demo)", latitude: -16.5395, longitude: -68.0838,
    paymentInstructions: paymentBo, offersDelivery: true, deliveryRadiusKm: 5, deliveryFee: 12,
  },
  {
    ...bolivia, slug: "sabores-valle", name: "Restaurante Sabores del Valle", type: "RESTAURANT", role: "SELLER",
    verified: true, address: "Av. Busch, La Paz (demo)", latitude: -16.5039, longitude: -68.1215,
    paymentInstructions: paymentBo, wasteBaselineKgWeek: 35,
  },
  {
    ...bolivia, slug: "illimani-cafe", name: "Café Illimani", type: "CAFE", role: "SELLER", verified: true,
    address: "Calle Jaén, La Paz (demo)", latitude: -16.5089, longitude: -68.1317,
    paymentInstructions: paymentBo,
  },
  {
    ...bolivia, slug: "los-pinos", name: "Comedor Los Pinos", type: "DINER", role: "BUYER", verified: true,
    address: "Villa Fátima, La Paz (demo)", latitude: -16.4946, longitude: -68.1215,
  },
  {
    ...bolivia, slug: "santa-rita", name: "Comedor Santa Rita", type: "DINER", role: "BUYER", verified: true,
    address: "Obrajes, La Paz (demo)", latitude: -16.5231, longitude: -68.1031,
  },
  {
    ...bolivia, slug: "alto-solidario", name: "Cocina Solidaria Alto Obrajes", type: "COMMUNITY_KITCHEN",
    role: "BUYER", verified: true, address: "Alto Obrajes, La Paz (demo)", latitude: -16.5311, longitude: -68.0987,
  },
  {
    ...bolivia, slug: "dona-rosa", name: "Fonda Doña Rosa", type: "DINER", role: "BUYER", verified: true,
    address: "Sopocachi, La Paz (demo)", latitude: -16.5122, longitude: -68.1301,
  },
  {
    ...bolivia, slug: "nuevo-amanecer", name: "Comedor Nuevo Amanecer", type: "DINER", role: "BUYER", verified: false,
    address: "San Pedro, La Paz (demo)", latitude: -16.5008, longitude: -68.1379,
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
    wasteBaselineKgWeek: 25,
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
  {
    ...unitedStates, slug: "bluebonnet", name: "Bluebonnet Bistro", type: "RESTAURANT", role: "SELLER", verified: true,
    address: "2nd St, Austin (demo)", latitude: 30.2653, longitude: -97.7467,
    paymentInstructions: paymentUs, wasteBaselineKgWeek: 40,
  },
  {
    ...unitedStates, slug: "capitol-view", name: "Capitol View Hotel", type: "HOTEL", role: "SELLER", verified: true,
    address: "Congress Ave, Austin (demo)", latitude: 30.2672, longitude: -97.7431,
    paymentInstructions: paymentUs, wasteBaselineKgWeek: 70,
  },
  {
    ...unitedStates, slug: "lone-star", name: "Lone Star Catering", type: "CATERING", role: "SELLER", verified: true,
    address: "South Lamar, Austin (demo)", latitude: 30.241, longitude: -97.76,
    paymentInstructions: paymentUs, offersDelivery: true, deliveryRadiusKm: 8, deliveryFee: 6,
    wasteBaselineKgWeek: 50,
  },
  {
    ...unitedStates, slug: "hill-country", name: "Hill Country Dark Kitchen", type: "DARK_KITCHEN", role: "SELLER",
    verified: true, address: "North Loop, Austin (demo)", latitude: 30.285, longitude: -97.735,
    paymentInstructions: paymentUs, offersDelivery: true, deliveryRadiusKm: 6, deliveryFee: 5,
  },
  {
    ...unitedStates, slug: "barton", name: "Barton Springs Bakehouse", type: "BAKERY", role: "SELLER", verified: true,
    address: "Barton Springs Rd, Austin (demo)", latitude: 30.264, longitude: -97.77,
    paymentInstructions: paymentUs, wasteBaselineKgWeek: 22,
  },
  {
    ...unitedStates, slug: "zilker-cafe", name: "Zilker Corner Café", type: "CAFE", role: "SELLER", verified: false,
    address: "Zilker Park Rd, Austin (demo)", latitude: 30.2672, longitude: -97.7731,
  },
  {
    ...unitedStates, slug: "hope-pantry", name: "Hope Meals Pantry", type: "COMMUNITY_KITCHEN", role: "BUYER",
    verified: true, address: "Airport Blvd, Austin (demo)", latitude: 30.29, longitude: -97.7,
  },
  {
    ...unitedStates, slug: "southside", name: "Southside Diner", type: "DINER", role: "BUYER", verified: true,
    address: "South 1st St, Austin (demo)", latitude: 30.2431, longitude: -97.7567,
  },
  {
    ...unitedStates, slug: "mueller-kitchen", name: "Mueller Family Kitchen", type: "COMMUNITY_KITCHEN", role: "BUYER",
    verified: true, address: "Mueller, Austin (demo)", latitude: 30.2989, longitude: -97.7058,
  },
];
