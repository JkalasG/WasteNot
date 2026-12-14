/**
 * Files uploaded by users. They live outside `public/`, so every read goes
 * through a route that can check who is asking. Payment proofs have their own
 * folder: the lot photo route cannot reach them.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const maxImageBytes = 3 * 1024 * 1024;

const types = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" } as const;
type Extension = keyof typeof types;

const uuid = "[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const photoName = new RegExp(`^${uuid}\\.(jpg|png|webp)$`);
const proofName = new RegExp(`^${uuid}\\.(jpg|png|webp|pdf)$`);

function directory(folder: "" | "proofs") {
  return path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR || "uploads", folder);
}

function location(folder: "" | "proofs", name: string) {
  // The uploads folder is data: the build must not trace it.
  return path.join(/* turbopackIgnore: true */ directory(folder), name);
}

function startsWith(bytes: Uint8Array, signature: number[], at = 0) {
  return signature.every((byte, i) => bytes[at + i] === byte);
}

/** The content decides the type, not the name or header the browser sends. */
export function detectImage(bytes: Uint8Array): Exclude<Extension, "pdf"> | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

/** Banks hand out receipts as images or PDF. */
export function detectProof(bytes: Uint8Array): Extension | null {
  return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) ? "pdf" : detectImage(bytes);
}

async function store(file: File, detect: (bytes: Uint8Array) => Extension | null, folder: "" | "proofs") {
  if (file.size === 0 || file.size > maxImageBytes) return null;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = detect(bytes);
  if (!extension) return null;

  const name = `${randomUUID()}.${extension}`;
  await mkdir(directory(folder), { recursive: true });
  await writeFile(location(folder, name), bytes);
  return { name, type: types[extension] };
}

async function load(name: string, pattern: RegExp, folder: "" | "proofs") {
  // Only names this module generates, so no path can escape the folder.
  if (!pattern.test(name)) return null;
  try {
    const bytes = await readFile(location(folder, name));
    return { bytes, type: types[name.split(".").pop() as Extension] };
  } catch {
    return null;
  }
}

async function remove(name: string, pattern: RegExp, folder: "" | "proofs") {
  if (pattern.test(name)) await rm(location(folder, name), { force: true });
}

/** Returns the stored name, or null if it is not an acceptable image. */
export async function saveImage(file: File) {
  return (await store(file, detectImage, ""))?.name ?? null;
}
export const readImage = (name: string) => load(name, photoName, "");
export const deleteImage = (name: string) => remove(name, photoName, "");

export const saveProof = (file: File) => store(file, detectProof, "proofs");
/** Reception photos are as private as proofs and share their folder. */
export const saveReceptionPhoto = (file: File) => store(file, detectImage, "proofs");
export const readProof = (name: string) => load(name, proofName, "proofs");
export const deleteProof = (name: string) => remove(name, proofName, "proofs");
