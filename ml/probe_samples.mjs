// Runs both ONNX models in models/ over every image of a folder and writes what they answer.
//   node ml/probe_samples.mjs <folder with .jpg/.png> <output.json>
// It repeats the preprocessing of src/lib/freshness-model.ts (cover resize, ImageNet mean/std).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ort from "onnxruntime-node";
import sharp from "sharp";

const models = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "models");
const [dir, output] = process.argv.slice(2);
if (!dir || !output) throw new Error("usage: node ml/probe_samples.mjs <folder> <output.json>");

async function load(name) {
  const manifest = JSON.parse(fs.readFileSync(path.join(models, `${name}.json`), "utf8"));
  return { manifest, session: await ort.InferenceSession.create(path.join(models, `${name}.onnx`)) };
}

async function preprocess(buffer, { size, mean, std }) {
  const { data } = await sharp(buffer)
    .rotate()
    .resize(size, size, { fit: "cover" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const plane = size * size;
  const pixels = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) pixels[c * plane + i] = (data[i * 3 + c] / 255 - mean[c]) / std[c];
  return pixels;
}

function probabilities(values) {
  const v = Array.from(values);
  const sum = v.reduce((a, b) => a + b, 0);
  if (v.every((x) => x >= 0 && x <= 1) && Math.abs(sum - 1) < 1e-3) return v;
  const top = Math.max(...v);
  const e = v.map((x) => Math.exp(x - top));
  const total = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / total);
}

const freshness = await load("freshness");
const gate = await load("gatekeeper");
const result = {};
for (const file of fs.readdirSync(dir).filter((name) => /\.(jpg|jpeg|png)$/i.test(name))) {
  const buffer = fs.readFileSync(path.join(dir, file));
  const run = async ({ manifest, session }) => {
    const pixels = await preprocess(buffer, manifest);
    const out = await session.run({ [manifest.input]: new ort.Tensor("float32", pixels, [1, 3, manifest.size, manifest.size]) });
    const scores = probabilities(out[manifest.output].data);
    return Object.fromEntries(manifest.labels.map((label, i) => [label, +scores[i].toFixed(3)]));
  };
  result[file] = { gate: await run(gate), fresh: await run(freshness) };
}
fs.writeFileSync(output, JSON.stringify(result, null, 1));
console.log("done", Object.keys(result).length);
