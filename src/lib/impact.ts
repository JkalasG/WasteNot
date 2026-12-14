/**
 * Estimated emissions avoided per kg of food rescued.
 *
 * Global averages from Poore & Nemecek (2018), "Reducing food's environmental
 * impacts through producers and consumers", Science, as published by
 * Our World in Data: https://ourworldindata.org/grapher/ghg-per-kg-poore
 * Each category uses one representative product; it is an estimate, not a measure.
 */
import type { LotCategory } from "@/generated/prisma/enums";

export const co2Factors: Record<LotCategory, { kgCo2ePerKg: number; product: string }> = {
  VEGETABLES: { kgCo2ePerKg: 0.53, product: "Other Vegetables" },
  // Far below beef (99) and above eggs (4.67): a middle choice for a mixed category.
  PROTEINS: { kgCo2ePerKg: 9.87, product: "Poultry Meat" },
  DAIRY: { kgCo2ePerKg: 3.15, product: "Milk" },
  BAKERY: { kgCo2ePerKg: 1.57, product: "Wheat & Rye" },
  PREPARED_BASES: { kgCo2ePerKg: 2.09, product: "Tomatoes" },
};

type Exchange = {
  category: LotCategory;
  quantityKg: number;
  referencePrice: number;
  agreedPrice: number;
};

/** Money excludes the delivery fee: it pays for transport, not for food. */
export function impactOf({ category, quantityKg, referencePrice, agreedPrice }: Exchange) {
  return {
    foodSavedKg: quantityKg,
    co2AvoidedKg: Math.round(quantityKg * co2Factors[category].kgCo2ePerKg * 1000) / 1000,
    sellerRecovered: agreedPrice,
    buyerSaved: Math.max(0, Math.round((referencePrice - agreedPrice) * 100) / 100),
  };
}
