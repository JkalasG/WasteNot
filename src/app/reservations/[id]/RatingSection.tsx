import { getTranslations } from "next-intl/server";
import { maxScore } from "@/lib/ratings";
import { rate } from "../actions";

type Props = { reservationId: string; buying: boolean; done: boolean };

export async function RatingSection({ reservationId, buying, done }: Props) {
  const t = await getTranslations("rating");
  const questions = buying ? (["weightAccuracy", "sanitaryState", "punctuality"] as const) : (["punctuality"] as const);
  const options = Array.from({ length: maxScore }, (_, index) => index + 1);

  return (
    <section className="card space-y-3 text-sm">
      <h2 className="text-base font-bold text-forest">{t(buying ? "rateSeller" : "rateBuyer")}</h2>
      {done ? (
        <p role="status" className="notice-success">
          {t("thanks")}
        </p>
      ) : (
        <form action={rate.bind(null, reservationId)} className="space-y-3">
          <p>{t("scale", { max: maxScore })}</p>
          {questions.map((question) => (
            <fieldset key={question}>
              <legend className="font-semibold">{t(question)}</legend>
              <div className="mt-1 flex gap-2">
                {options.map((score) => (
                  <label key={score} className="chip">
                    <input type="radio" name={question} value={score} required className="sr-only" />
                    {score}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" className="btn-primary w-full">
            {t("send")}
          </button>
        </form>
      )}
    </section>
  );
}
