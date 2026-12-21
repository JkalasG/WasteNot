"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useTranslations } from "next-intl";
import { shrinkImage } from "@/lib/shrink-image";
import { samples } from "@/lib/samples";

export function PhotoInput({
  photo,
  onChange,
  withSamples = false,
}: {
  photo: Blob | null;
  onChange: (photo: Blob | null, sampleId?: string) => void;
  /** Demo only: a strip of test photos to load with one tap. */
  withSamples?: boolean;
}) {
  const t = useTranslations("lot");
  const tr = useTranslations() as unknown as (key: string) => string;
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [over, setOver] = useState(false);
  const preview = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo],
  );

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function take(file: File | undefined) {
    if (!file) return;
    setInvalid(false);
    // Some systems send no type for a photo: the server reads the content anyway.
    if (file.type && !file.type.startsWith("image/")) return setInvalid(true);
    setBusy(true);
    try {
      onChange(await shrinkImage(file, 1280));
    } finally {
      setBusy(false);
    }
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    await take(event.target.files?.[0]);
    // The same file can be chosen again.
    event.target.value = "";
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    void take(event.dataTransfer.files?.[0]);
  }

  async function pickSample(id: string, file: string) {
    setBusy(true);
    setInvalid(false);
    try {
      const response = await fetch(`/samples/${file}`);
      onChange(await response.blob(), id);
    } finally {
      setBusy(false);
    }
  }

  const button =
    "btn-primary flex-1 cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-amber";

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={`overflow-hidden rounded-2xl border-2 border-dashed bg-white text-center ${over ? "border-fresh bg-fresh/10" : "border-forest/30"}`}
      >
        {preview && (
          // A local blob preview: next/image cannot optimise it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={t("photoAlt")}
            className="h-48 w-full object-cover"
          />
        )}
        <div className="space-y-2 p-3">
          <div className="flex gap-2">
            <label className={button}>
              {t(busy ? "photoBusy" : preview ? "photoReplace" : "photoUpload")}
              <input
                type="file"
                accept="image/*"
                onChange={pick}
                className="sr-only"
              />
            </label>
            {/* `capture` opens the camera directly on phones. */}
            <label
              className={`${button} !bg-white !text-forest shadow-[inset_0_0_0_2px_var(--color-forest)]`}
            >
              {t("photoCamera")}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={pick}
                className="sr-only"
              />
            </label>
          </div>
          <p className="text-xs text-slate-500">{t("photoDrop")}</p>
          {invalid && (
            <p role="alert" className="notice-error">
              {t("photoNotImage")}
            </p>
          )}
        </div>
      </div>

      {withSamples && (
        <div>
          <p className="text-sm font-bold text-forest">
            {tr("ia.picker.title")}
          </p>
          <p className="text-xs text-slate-600">{tr("ia.picker.hint")}</p>
          <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
            {samples.map((sample) => (
              <li key={sample.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => pickSample(sample.id, sample.file)}
                  className="block w-20 overflow-hidden rounded-xl border border-forest/15 bg-white text-left"
                  aria-label={tr(`ia.samples.${sample.id}.title`)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/samples/${sample.file}`}
                    alt=""
                    className="size-20 object-cover"
                    loading="lazy"
                  />
                  <span className="block truncate px-1.5 py-1 text-[11px] font-bold text-forest">
                    {tr(`ia.kinds.${sample.kind}`)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
