"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { parseProfile, type FieldErrors } from "@/lib/profile-schema";

export type ProfileState = { saved?: boolean; errors?: FieldErrors };

export async function saveProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  // Who is edited comes from the session, never from the form.
  const business = await requireBusiness();
  const { data, errors } = parseProfile(Object.fromEntries(formData), business.role === "SELLER");
  if (errors) return { errors };

  await getDb().business.update({ where: { id: business.id }, data });
  revalidatePath("/", "layout");
  return { saved: true };
}
