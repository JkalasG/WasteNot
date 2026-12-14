/**
 * Images uploaded by users. Files live outside `public/`, so every read goes
 * through a route that can check who is asking.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const maxImageBytes = 3 * 1024 * 1024;

const types = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
type Extension = keyof typeof types;

const storedName = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$/;

function directory() {
  return path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR || "uploads");
}

/** The content decides the type, not the name or header the browser sends. */
export function detectImage(bytes: Uint8Array): Extension | null {
  const starts = (signature: number[], at = 0) => signature.every((byte, i) => bytes[at + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "jpg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

/** Returns the stored name, or null if it is not an acceptable image. */
export async function saveImage(file: File) {
  if (file.size === 0 || file.size > maxImageBytes) return null;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = detectImage(bytes);
  if (!extension) return null;

  const name = `${randomUUID()}.${extension}`;
  await mkdir(directory(), { recursive: true });
  await writeFile(path.join(directory(), name), bytes);
  return name;
}

export async function readImage(name: string) {
  // Only names this module generates, so no path can escape the folder.
  if (!storedName.test(name)) return null;
  try {
    const bytes = await readFile(path.join(directory(), name));
    return { bytes, type: types[name.split(".").pop() as Extension] };
  } catch {
    return null;
  }
}

export async function deleteImage(name: string) {
  if (storedName.test(name)) await rm(path.join(directory(), name), { force: true });
}
