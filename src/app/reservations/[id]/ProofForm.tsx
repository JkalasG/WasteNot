"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { shrinkImage } from "@/lib/shrink-image";
import { sendProof, type ProofState } from "../actions";

/** Matches the limit the server enforces. */
const maxBytes = 3 * 1024 * 1024;

export function ProofForm({ reservationId }: { reservationId: string }) {
  const t = useTranslations("payment");
  const [state, formAction, pending] = useActionState<ProofState, FormData>(sendProof.bind(null, reservationId), {});
  const [file, setFile] = useState<File | null>(null);
  const [tooBig, setTooBig] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const ready = file.type.startsWith("image/") ? await shrinkImage(file, 2000) : file;
    setTooBig(ready.size > maxBytes);
    if (ready.size > maxBytes) return;
    const data = new FormData();
    data.set("proof", ready, file.name);
    startTransition(() => formAction(data));
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-3">
      <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-forest/30 bg-white px-4 py-4 text-center font-semibold text-forest has-focus-visible:outline-3 has-focus-visible:outline-amber">
        <span className="block truncate">{file ? file.name : t("choose")}</span>
        <span className="block text-xs font-normal">{t("formats")}</span>
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setTooBig(false);
          }}
          className="sr-only"
        />
      </label>
      {(tooBig || state.error) && (
        <p role="alert" className="notice-error">
          {t(`errors.${tooBig ? "invalidFile" : state.error!}`)}
        </p>
      )}
      <button type="submit" disabled={!file || pending} className="btn-primary w-full">
        {t(pending ? "sending" : "send")}
      </button>
    </form>
  );
}
