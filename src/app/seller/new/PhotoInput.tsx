"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { shrinkImage } from "@/lib/shrink-image";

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
    onChange(await shrinkImage(file, 1280));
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
