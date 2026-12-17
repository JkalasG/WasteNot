/** The administrator's choices about the photo models, kept in `app_settings`. */
import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { defaultFreshnessSettings, thresholdRange, type FreshnessSettings } from "./freshness";

const key = "freshness";

const schema = z.object({
  blockSpoiled: z.boolean(),
  blockThreshold: z.number().min(thresholdRange.min).max(thresholdRange.max),
  urgency: z.boolean(),
  // Settings saved before the first model existed do not carry it.
  blockNotFood: z.boolean().default(false),
});

export async function getFreshnessSettings(db: Pick<PrismaClient, "appSetting">): Promise<FreshnessSettings> {
  const saved = await db.appSetting.findUnique({ where: { key } });
  const parsed = schema.safeParse(saved?.value);
  return parsed.success ? parsed.data : defaultFreshnessSettings;
}

/** From the admin form: a percentage between the limits, and three checkboxes. */
export function parseFreshnessForm(form: FormData): FreshnessSettings | null {
  const percent = Number(String(form.get("blockThreshold") ?? "").replace(",", "."));
  const parsed = schema.safeParse({
    blockSpoiled: form.get("blockSpoiled") === "on",
    blockThreshold: percent / 100,
    urgency: form.get("urgency") === "on",
    blockNotFood: form.get("blockNotFood") === "on",
  });
  return parsed.success ? parsed.data : null;
}

export async function saveFreshnessSettings(db: Pick<PrismaClient, "appSetting">, settings: FreshnessSettings) {
  await db.appSetting.upsert({ where: { key }, create: { key, value: settings }, update: { value: settings } });
}
