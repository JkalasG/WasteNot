/**
 * Runs the ONNX models on a lot photo. Each one is a file with a `.json` beside it
 * that says how to feed it, so replacing them changes the models without touching
 * code. `models/gatekeeper.onnx` (optional) says what the photo shows, and
 * `models/freshness.onnx` how fresh open food looks.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "./db";
import {
  decideFreshness,
  decideKind,
  freshnessLabels,
  gateLabels,
  toProbabilities,
  type FreshnessScores,
  type FreshnessSettings,
  type FreshnessVerdict,
  type GateScores,
  type PhotoKind,
} from "./freshness";
import { getFreshnessSettings } from "./freshness-settings";

const baseManifest = z.object({
  name: z.string().min(1),
  /** A stand-in that does not look at food: the administrator is told. */
  placeholder: z.boolean().default(false),
  size: z.number().int().min(32).max(1024),
  mean: z.tuple([z.number(), z.number(), z.number()]),
  std: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  input: z.string(),
  output: z.string(),
});

export type FreshnessManifest = z.infer<typeof baseManifest>;

/** A model read from disk the first time a photo needs it. */
function lazyModel<L extends string>(file: () => string, labels: readonly L[]) {
  const schema = baseManifest.extend({
    labels: z
      .array(z.string())
      .refine((list) => list.join() === labels.join(), `labels must be ${labels.join()}`),
  });
  let loading: Promise<{ manifest: FreshnessManifest; session: ort.InferenceSession }> | undefined;

  const load = () =>
    (loading ??= (async () => {
      const model = path.resolve(/* turbopackIgnore: true */ file());
      const manifest = schema.parse(JSON.parse(await readFile(model.replace(/\.onnx$/, ".json"), "utf8")));
      const session = await ort.InferenceSession.create(model, { executionProviders: ["cpu"] });
      return { manifest, session };
    })().catch((error) => {
      // A missing file is retried on the next photo, not remembered.
      loading = undefined;
      throw error;
    }));

  return {
    async info() {
      try {
        const { manifest } = await load();
        return { name: manifest.name, placeholder: manifest.placeholder };
      } catch {
        return null;
      }
    },
    async run(bytes: Uint8Array) {
      const { manifest, session } = await load();
      const pixels = await preprocess(bytes, manifest);
      const output = await session.run({
        [manifest.input]: new ort.Tensor("float32", pixels, [1, 3, manifest.size, manifest.size]),
      });
      const probabilities = toProbabilities(output[manifest.output]!.data as Float32Array);
      if (probabilities.length !== labels.length) throw new Error("the model returned an unexpected number of scores");

      const scores = Object.fromEntries(labels.map((label, i) => [label, probabilities[i]!])) as Record<L, number>;
      return { scores, model: manifest.name };
    },
  };
}

const freshnessModel = lazyModel(() => process.env.FRESHNESS_MODEL || "models/freshness.onnx", freshnessLabels);
const gateModel = lazyModel(() => process.env.GATEKEEPER_MODEL || "models/gatekeeper.onnx", gateLabels);

/** Who is reading the photos: shown to the administrator. */
export const freshnessModelInfo = () => freshnessModel.info();
export const gateModelInfo = () => gateModel.info();

/** Pixels the way the models were trained: square, RGB, normalised, channels first. */
export async function preprocess(bytes: Uint8Array, { size, mean, std }: Pick<FreshnessManifest, "size" | "mean" | "std">) {
  const { data } = await sharp(bytes, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(size, size, { fit: "cover" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  const plane = size * size;
  const pixels = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    for (let channel = 0; channel < 3; channel++) {
      pixels[channel * plane + i] = (data[i * 3 + channel]! / 255 - mean[channel]!) / std[channel]!;
    }
  }
  return pixels;
}

export const classifyPhoto = (bytes: Uint8Array): Promise<{ scores: FreshnessScores; model: string }> =>
  freshnessModel.run(bytes);

export const identifyPhoto = (bytes: Uint8Array): Promise<{ scores: GateScores; model: string }> => gateModel.run(bytes);

export type PhotoAnalysis = {
  /** Why the photo cannot be published: the key of the message the seller reads. */
  rejection: "photoSpoiled" | "photoNotFood" | null;
  /** How fresh it looks. Absent when the photo is not open food, or nothing could read it. */
  reading: (FreshnessVerdict & { model: string }) | null;
};

/**
 * First what the photo shows, then, only for open food, how fresh it looks. A
 * model that fails never stops a seller: the failure is logged and skipped.
 */
export async function readPhoto(
  bytes: Uint8Array,
  { sealed, settings }: { sealed: boolean; settings: FreshnessSettings },
): Promise<PhotoAnalysis> {
  const gate = await identifyPhoto(bytes).catch((error: NodeJS.ErrnoException) => {
    // Not having a first model is normal; having a broken one is not.
    if (error.code !== "ENOENT") console.error("[gatekeeper]", error.message);
    return null;
  });

  const kind = decideKind(gate?.scores ?? null, sealed);
  if (kind === "NOT_FOOD") return { rejection: settings.blockNotFood ? "photoNotFood" : null, reading: null };
  if (kind === "PACKAGED") return { rejection: null, reading: null };

  try {
    const { scores, model } = await classifyPhoto(bytes);
    const verdict = decideFreshness(scores, settings);
    return { rejection: verdict.block ? "photoSpoiled" : null, reading: { ...verdict, model } };
  } catch (error) {
    console.error("[freshness]", (error as Error).message);
    return { rejection: null, reading: null };
  }
}

/** Everything both models say about a photo, to show it on screen. */
export type PhotoReport = {
  gate: GateScores | null;
  freshness: FreshnessScores | null;
  kind: PhotoKind;
  /** What publishing this photo would answer. */
  rejection: PhotoAnalysis["rejection"];
  /** What it would answer with both blocks on, to show what the administrator's switches do. */
  strictRejection: PhotoAnalysis["rejection"];
  /** Price levels the lot would advance for looking less fresh (0 when urgency is off). */
  urgencyBoost: number;
  milliseconds: number;
};

export async function inspectPhoto(bytes: Uint8Array, settings: FreshnessSettings): Promise<PhotoReport> {
  const started = performance.now();
  const failed = (model: string) => (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") console.error(`[${model}]`, error.message);
    return null;
  };
  const [gate, freshness] = await Promise.all([
    identifyPhoto(bytes).then((result) => result.scores, failed("gatekeeper")),
    classifyPhoto(bytes).then((result) => result.scores, failed("freshness")),
  ]);

  const kind = decideKind(gate, false);
  const rejectionUnder = (rules: FreshnessSettings): PhotoReport["rejection"] => {
    if (kind === "NOT_FOOD" && rules.blockNotFood) return "photoNotFood";
    if (kind === "OPEN_FOOD" && freshness && decideFreshness(freshness, rules).block) return "photoSpoiled";
    return null;
  };
  const strict = { ...settings, blockSpoiled: true, blockNotFood: true };
  const urgencyBoost = kind === "OPEN_FOOD" && freshness ? decideFreshness(freshness, settings).urgencyBoost : 0;

  return {
    gate,
    freshness,
    kind,
    rejection: rejectionUnder(settings),
    strictRejection: rejectionUnder(strict),
    urgencyBoost,
    milliseconds: Math.round(performance.now() - started),
  };
}

/** `readPhoto` with what the administrator has chosen, for a lot being published. */
export async function analyzePhoto(bytes: Uint8Array, { sealed }: { sealed: boolean }): Promise<PhotoAnalysis> {
  try {
    return await readPhoto(bytes, { sealed, settings: await getFreshnessSettings(getDb()) });
  } catch (error) {
    console.error("[freshness]", (error as Error).message);
    return { rejection: null, reading: null };
  }
}
