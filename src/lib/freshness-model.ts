/**
 * Runs the ONNX classifier on a lot photo. The model is a file: replacing
 * `models/freshness.onnx` (and its `freshness.json`, which says how to feed it)
 * changes the classifier without touching code.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { z } from "zod";
import { getDb } from "./db";
import { decideFreshness, freshnessLabels, toProbabilities, type FreshnessScores, type FreshnessVerdict } from "./freshness";
import { getFreshnessSettings } from "./freshness-settings";

const manifestSchema = z.object({
  name: z.string().min(1),
  /** A stand-in that does not look at food: the administrator is told. */
  placeholder: z.boolean().default(false),
  size: z.number().int().min(32).max(1024),
  mean: z.tuple([z.number(), z.number(), z.number()]),
  std: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  input: z.string(),
  output: z.string(),
  labels: z.tuple([z.literal("FRESH"), z.literal("AGING"), z.literal("SPOILED")]),
});

export type FreshnessManifest = z.infer<typeof manifestSchema>;

function modelFile() {
  return path.resolve(/* turbopackIgnore: true */ process.env.FRESHNESS_MODEL || "models/freshness.onnx");
}

let loading: Promise<{ manifest: FreshnessManifest; session: ort.InferenceSession }> | undefined;

function load() {
  return (loading ??= (async () => {
    const file = modelFile();
    const manifest = manifestSchema.parse(JSON.parse(await readFile(file.replace(/\.onnx$/, ".json"), "utf8")));
    const session = await ort.InferenceSession.create(file, { executionProviders: ["cpu"] });
    return { manifest, session };
  })().catch((error) => {
    // A missing file is retried on the next photo, not remembered.
    loading = undefined;
    throw error;
  }));
}

/** Who is reading the photos: shown to the administrator. */
export async function freshnessModelInfo() {
  try {
    const { manifest } = await load();
    return { name: manifest.name, placeholder: manifest.placeholder };
  } catch {
    return null;
  }
}

/** Pixels the way the model was trained: square, RGB, normalised, channels first. */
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

export async function classifyPhoto(bytes: Uint8Array) {
  const { manifest, session } = await load();
  const pixels = await preprocess(bytes, manifest);
  const output = await session.run({
    [manifest.input]: new ort.Tensor("float32", pixels, [1, 3, manifest.size, manifest.size]),
  });
  const probabilities = toProbabilities(output[manifest.output]!.data as Float32Array);
  if (probabilities.length !== freshnessLabels.length) throw new Error("the model returned an unexpected number of scores");

  const scores = Object.fromEntries(manifest.labels.map((label, i) => [label, probabilities[i]!])) as FreshnessScores;
  return { scores, model: manifest.name };
}

export type PhotoAnalysis = FreshnessVerdict & { model: string };

/**
 * Looks at a photo for the sake of a lot being published. A model that fails never
 * stops a seller: the lot goes up without a reading, and the failure is logged.
 */
export async function analyzePhoto(bytes: Uint8Array): Promise<PhotoAnalysis | null> {
  try {
    const [{ scores, model }, settings] = await Promise.all([classifyPhoto(bytes), getFreshnessSettings(getDb())]);
    return { ...decideFreshness(scores, settings), model };
  } catch (error) {
    console.error("[freshness]", (error as Error).message);
    return null;
  }
}
