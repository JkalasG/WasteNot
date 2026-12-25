/**
 * Judge mode: a guided tour of the demo. Each stop signs in as one fictional
 * business and lands on the screen where that scenario starts.
 * The browser sends only the stop's key, never an account or a path.
 */
export const judgeStops = [
  { key: "post", account: "espiga", to: "/seller/new", icon: "cam" },
  { key: "refuse", account: "espiga", to: "/seller/new", icon: "shield" },
  { key: "reserve", account: "sabor-de-casa", to: "/buyer", icon: "pin" },
  { key: "handover", account: "espiga", to: "/seller", icon: "store" },
  { key: "donate", account: "manos-unidas", to: "/buyer", icon: "bell" },
  { key: "ai", account: "admin", to: "/ia", icon: "spark" },
] as const;

export type JudgeStopKey = (typeof judgeStops)[number]["key"];

export function findJudgeStop(key: string) {
  return judgeStops.find((stop) => stop.key === key);
}

export const demoEmailOf = (slug: string) => `${slug}@demo.wastenot.test`;

/** Figures measured by the model tests (ml/RESULTADOS.md). Kept here so the page and the docs agree. */
export const testedFigures = {
  photos: 13667,
  predictions: 41001,
  medianMs: 45,
  unitTests: 81,
  freshFishBlocked: { before: 73.5, after: 0 },
  spoiledChickenCaught: { before: 7.7, after: 84.6 },
} as const;
