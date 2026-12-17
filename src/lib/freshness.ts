/**
 * What the photo models say about a lot, and what the platform does with it.
 * Pure: the models that produce the scores live in `freshness-model.ts`, and the
 * administrator decides here how much weight they carry.
 */
export const freshnessLabels = ["FRESH", "AGING", "SPOILED"] as const;
export type Freshness = (typeof freshnessLabels)[number];

/** Probability of each label; they add up to 1. */
export type FreshnessScores = Record<Freshness, number>;

/** What the first model sees in the photo, before anyone asks how fresh it is. */
export const gateLabels = ["PRODUCE", "PROTEIN", "BAKERY", "PACKAGED", "NOT_FOOD"] as const;
export type GateScores = Record<(typeof gateLabels)[number], number>;

/** How sure the first model must be before the photo leaves the normal path. */
export const gateThresholds = { notFood: 0.85, packaged: 0.7 } as const;

export type PhotoKind = "OPEN_FOOD" | "PACKAGED" | "NOT_FOOD";

/**
 * Only open food can be judged by eye: a closed package is ruled by its expiry
 * date. Without a first model, the seller's word about the seal is all there is.
 */
export function decideKind(scores: GateScores | null, sealed: boolean): PhotoKind {
  if (scores && scores.NOT_FOOD >= gateThresholds.notFood) return "NOT_FOOD";
  if (sealed || (scores && scores.PACKAGED >= gateThresholds.packaged)) return "PACKAGED";
  return "OPEN_FOOD";
}

/** How sure the first model must be before it fills a field in for the seller. */
export const suggestAt = 0.6;

export type PhotoFields = {
  category: "VEGETABLES" | "PROTEINS" | "BAKERY" | null;
  itemState: "RAW" | "PRE_PREPARED" | "FACTORY_SEALED" | null;
};

/**
 * What the publish form can take from the photo. Only what a model can see:
 * never allergens, quantities, prices or dates.
 */
export function suggestFields(scores: GateScores | null): PhotoFields {
  if (scores) {
    if (scores.PRODUCE >= suggestAt) return { category: "VEGETABLES", itemState: "RAW" };
    if (scores.PROTEIN >= suggestAt) return { category: "PROTEINS", itemState: "RAW" };
    if (scores.BAKERY >= suggestAt) return { category: "BAKERY", itemState: "PRE_PREPARED" };
    if (scores.PACKAGED >= gateThresholds.packaged) return { category: null, itemState: "FACTORY_SEALED" };
  }
  return { category: null, itemState: null };
}

/** Set by the administrator. Everything is off until they turn it on. */
export type FreshnessSettings = {
  /** Refuse to publish a photo that clearly shows spoiled food. */
  blockSpoiled: boolean;
  /** How sure the model must be of "spoiled" before refusing. */
  blockThreshold: number;
  /** Advance the price level of lots that are ageing or spoiled. */
  urgency: boolean;
  /** Refuse to publish a photo that clearly does not show food. */
  blockNotFood: boolean;
};

export const defaultFreshnessSettings: FreshnessSettings = { blockSpoiled: false, blockThreshold: 0.9, urgency: false, blockNotFood: false };

export const thresholdRange = { min: 0.5, max: 0.99 } as const;

/** Price levels a lot advances, as if it had less time left. */
const boostOf: Record<Freshness, number> = { FRESH: 0, AGING: 1, SPOILED: 2 };

export type FreshnessVerdict = {
  freshness: Freshness;
  /** Probability of that label. */
  score: number;
  /** The photo must not be published. */
  block: boolean;
  urgencyBoost: number;
};

export function decideFreshness(scores: FreshnessScores, settings: FreshnessSettings): FreshnessVerdict {
  const [freshness] = [...freshnessLabels].sort((a, b) => scores[b] - scores[a]) as [Freshness];
  const block = settings.blockSpoiled && scores.SPOILED >= settings.blockThreshold;
  return {
    freshness,
    score: scores[freshness],
    block,
    urgencyBoost: settings.urgency && !block ? boostOf[freshness] : 0,
  };
}

/** Turns raw model outputs into probabilities. Those that already are, stay. */
export function toProbabilities(values: ArrayLike<number>): number[] {
  const list = Array.from(values);
  const sum = list.reduce((total, value) => total + value, 0);
  if (list.every((value) => value >= 0 && value <= 1) && Math.abs(sum - 1) < 1e-3) return list;

  const top = Math.max(...list);
  const exps = list.map((value) => Math.exp(value - top));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((value) => value / total);
}
