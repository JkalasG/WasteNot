"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { shrinkImage } from "@/lib/shrink-image";
import { sendReception, type ReceptionState } from "../actions";

const questions = ["weightOk", "conditionOk"] as const;

export function ReceptionForm({ reservationId, maxLength }: { reservationId: string; maxLength: number }) {
  const t = useTranslations("reception");
  const [state, formAction, pending] = useActionState<ReceptionState, FormData>(sendReception.bind(null, reservationId), {});
  const [answers, setAnswers] = useState<Partial<Record<(typeof questions)[number], boolean>>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const problem = Object.values(answers).includes(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (problem && photo) data.set("photo", await shrinkImage(photo, 1600), "photo.jpg");
    startTransition(() => formAction(data));
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-3">
      {questions.map((question) => (
        <fieldset key={question}>
          <legend className="font-semibold">{t(question)}</legend>
          <div className="mt-1 flex gap-2">
            {([true, false] as const).map((value) => (
              <label key={String(value)} className="chip">
                <input
                  type="radio"
                  name={question}
                  value={value ? "yes" : "no"}
                  required
                  onChange={() => setAnswers((current) => ({ ...current, [question]: value }))}
                  className="sr-only"
                />
                {t(value ? "yes" : "no")}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {problem && (
        <>
          <label className="block font-semibold">
            {t("note")}
            <textarea name="note" required rows={3} maxLength={maxLength} className="field" />
          </label>
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-forest/30 bg-white px-4 py-3 text-center font-semibold text-forest has-focus-visible:outline-3 has-focus-visible:outline-amber">
            <span className="block truncate">{photo ? photo.name : t("photo")}</span>
            <input type="file" accept="image/*" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} className="sr-only" />
          </label>
        </>
      )}

      {state.error && (
        <p role="alert" className="notice-error">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("send")}
      </button>
    </form>
  );
}
