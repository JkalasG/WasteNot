"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { homePathFor } from "@/lib/access";
import { allowAttempt } from "@/lib/rate-limit";
import { register } from "@/lib/registration";
import { parseRegistration } from "@/lib/registration-schema";
import { createSession } from "@/lib/session";
import { forgetPushDevice } from "@/lib/push-device";

export type RegisterState = { errors?: Partial<Record<string, string>> };

export async function signUp(_: RegisterState, formData: FormData): Promise<RegisterState> {
  const from = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "direct";
  if (!(await allowAttempt(`register:${from}`, 10, 3600))) return { errors: { form: "tooManyAttempts" } };

  const { data, errors } = parseRegistration(Object.fromEntries(formData));
  if (errors) return { errors };

  const business = await register(data);
  if (!business) return { errors: { email: "emailTaken" } };

  await createSession(business.id);
  await forgetPushDevice(business.id);
  redirect(homePathFor(business.role));
}
