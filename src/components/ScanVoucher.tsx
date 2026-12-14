"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { voucherToken } from "@/lib/voucher";

/** Longest side given to the reader: enough for a QR, quick on a phone. */
const scanSize = 1200;

async function readQr(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, scanSize / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  const { default: jsQR } = await import("jsqr");
  return jsQR(data, width, height)?.data ?? null;
}

/** A photo of the buyer's QR. Unlike a live camera, it also works without HTTPS. */
export function ScanVoucher() {
  const t = useTranslations("handover");
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);

  async function scan(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setReading(true);
    setFailed(false);
    const token = await readQr(file)
      .then((text) => text && voucherToken(text))
      .catch(() => null);
    // The same photo can be chosen again.
    input.value = "";
    setReading(false);
    if (token) router.push(`/handover/${token}`);
    else setFailed(true);
  }

  return (
    <div className="space-y-2">
      <label className="btn-primary block cursor-pointer text-center">
        {t(reading ? "reading" : "scan")}
        <input type="file" accept="image/*" capture="environment" onChange={scan} disabled={reading} className="sr-only" />
      </label>
      {failed && (
        <p role="alert" className="notice-error">
          {t("scanFailed")}
        </p>
      )}
    </div>
  );
}
