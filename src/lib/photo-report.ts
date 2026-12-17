/** Reads the photo of a form and reports what the models see, without saving it. */
import { getDb } from "./db";
import { inspectPhoto, type PhotoReport } from "./freshness-model";
import { getFreshnessSettings } from "./freshness-settings";
import { detectImage, maxImageBytes } from "./uploads";

export async function reportOnPhoto(formData: FormData): Promise<PhotoReport | null> {
  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0 || photo.size > maxImageBytes) return null;
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (!detectImage(bytes)) return null;
  return inspectPhoto(bytes, await getFreshnessSettings(getDb()));
}
