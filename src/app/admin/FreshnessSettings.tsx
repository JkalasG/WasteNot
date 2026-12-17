import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { thresholdRange } from "@/lib/freshness";
import { freshnessModelInfo, gateModelInfo } from "@/lib/freshness-model";
import { getFreshnessSettings } from "@/lib/freshness-settings";
import { saveFreshness } from "./actions";

/** The administrator decides how much the photo models count. */
export async function FreshnessSettings({ result }: { result?: string }) {
  const t = await getTranslations("admin.freshness");
  const [settings, model, gate] = await Promise.all([
    getFreshnessSettings(getDb()),
    freshnessModelInfo(),
    gateModelInfo(),
  ]);

  return (
    <section className="card space-y-3 text-sm">
      <h2 className="text-base font-bold text-forest">{t("title")}</h2>
      <p>{t("text")}</p>
      {!model ? (
        <p role="alert" className="notice-error">
          {t("noModel")}
        </p>
      ) : (
        <p className="font-semibold">{t("model", { name: model.name })}</p>
      )}
      <p className={gate ? "font-semibold" : undefined}>
        {gate ? t("gateModel", { name: gate.name }) : t("noGateModel")}
      </p>
      {model?.placeholder && (
        <p role="alert" className="notice-error">
          {t("placeholder")}
        </p>
      )}
      {result === "saved" && (
        <p role="status" className="notice-success">
          {t("saved")}
        </p>
      )}
      {result === "invalid" && (
        <p role="alert" className="notice-error">
          {t("invalid")}
        </p>
      )}
      <form action={saveFreshness} className="space-y-3">
        <label className="flex items-start gap-2">
          <input type="checkbox" name="blockNotFood" defaultChecked={settings.blockNotFood} className="mt-1" />
          <span>
            <span className="font-semibold">{t("blockNotFood")}</span>
            <span className="block">{t("blockNotFoodHint")}</span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="urgency" defaultChecked={settings.urgency} className="mt-1" />
          <span>
            <span className="font-semibold">{t("urgency")}</span>
            <span className="block">{t("urgencyHint")}</span>
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="blockSpoiled" defaultChecked={settings.blockSpoiled} className="mt-1" />
          <span>
            <span className="font-semibold">{t("block")}</span>
            <span className="block">{t("blockHint")}</span>
          </span>
        </label>
        <label className="block">
          <span className="font-semibold">{t("threshold")}</span>
          <input
            type="number"
            name="blockThreshold"
            min={thresholdRange.min * 100}
            max={thresholdRange.max * 100}
            step="1"
            defaultValue={Math.round(settings.blockThreshold * 100)}
            className="field mt-1 w-28"
          />
          <span className="ml-1">{"%"}</span>
        </label>
        <button type="submit" className="btn-primary">
          {t("save")}
        </button>
      </form>
    </section>
  );
}
