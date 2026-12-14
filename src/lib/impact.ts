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

/**
 * One meal equivalent, the factor WRAP recommends for redistributed surplus food:
 * https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap
 * It is a single convention for any food, not one per category.
 */
export const kgPerMeal = 0.42;

export const mealsFrom = (kg: number) => Math.floor(Math.round(kg * 1000) / (kgPerMeal * 1000));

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
