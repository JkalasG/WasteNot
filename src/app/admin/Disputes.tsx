import { getLocale, getTranslations } from "next-intl/server";
import { listDisputes, maxResolutionLength } from "@/lib/disputes";
import { formatDateTime } from "@/lib/format";
import { settleDispute } from "./actions";

export async function Disputes({ timeZone }: { timeZone: string }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const disputes = await listDisputes();

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-forest">{t("admin.disputes")}</h2>
      {disputes.length === 0 && <p className="card text-sm">{t("admin.noDisputes")}</p>}
      <ul className="space-y-3">
        {disputes.map(({ reservationId, weightOk, conditionOk, note, photoPath, createdAt, resolution, resolvedAt, reservation }) => (
          <li key={reservationId} className={`card space-y-2 !p-4 text-sm ${resolvedAt ? "" : "!border-amber"}`}>
            <h3 className="font-bold text-forest">{reservation.lot.title}</h3>
            <p>{`${reservation.buyer.name} → ${reservation.lot.seller.name} · ${formatDateTime(createdAt, timeZone, locale)}`}</p>
            {!weightOk && <p>{t("reception.weightBad")}</p>}
            {!conditionOk && <p>{t("reception.conditionBad")}</p>}
            {note && <p className="whitespace-pre-wrap">{note}</p>}
            {photoPath && (
              <a
                href={`/api/reception/${reservationId}/photo`}
                target="_blank"
                rel="noreferrer"
                className="block font-semibold underline"
              >
                {t("reception.viewPhoto")}
              </a>
            )}
            {resolvedAt ? (
              <p className="notice-success whitespace-pre-wrap">{`${t("reception.resolved")} ${resolution}`}</p>
            ) : (
              <form action={settleDispute.bind(null, reservationId)} className="space-y-2">
                <label className="block font-semibold">
                  {t("admin.resolution")}
                  <textarea name="resolution" required maxLength={maxResolutionLength} rows={2} className="field" />
                </label>
                <button type="submit" className="btn-primary">
                  {t("admin.settle")}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
