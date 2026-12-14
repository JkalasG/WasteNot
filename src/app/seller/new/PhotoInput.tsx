"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";

const maxSide = 1280;

/** A phone photo weighs several MB: it is shrunk before sending, which also drops its GPS data. */
async function shrink(file: File): Promise<Blob> {
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    return blob ?? file;
  } catch {
    // The server rejects what it cannot accept.
    return file;
  }
}

export function PhotoInput({ photo, onChange }: { photo: Blob | null; onChange: (photo: Blob | null) => void }) {
  const t = useTranslations("lot");
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    onChange(await shrink(file));
    setBusy(false);
  }

  return (
    <label className="block cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-forest/30 bg-white text-center has-focus-visible:outline-3 has-focus-visible:outline-amber">
      {preview && (
        // A local blob preview: next/image cannot optimise it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={t("photoAlt")} className="h-48 w-full object-cover" />
      )}
      <span className="block px-4 py-4 font-semibold text-forest">
        {t(busy ? "photoBusy" : preview ? "photoRetake" : "photoTake")}
      </span>
      {/* `capture` opens the camera directly on phones. */}
      <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
    </label>
  );
}
