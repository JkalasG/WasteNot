"use server";

import { clientAddress } from "@/lib/client-address";
import { reportOnPhoto } from "@/lib/photo-report";
import { allowAttempt } from "@/lib/rate-limit";

/** Public on purpose: the results page lets anyone try the models. Nothing is saved. */
export async function labPhoto(formData: FormData) {
  if (!(await allowAttempt(`lab:${await clientAddress()}`, 40, 600))) return null;
  return reportOnPhoto(formData);
}
