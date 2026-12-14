"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LocationPicker } from "@/components/LocationPicker";
import { kmPerMile } from "@/lib/regions";
import { poundsPerKg } from "@/lib/units";
import { saveProfile, type ProfileState } from "./actions";

type Option = { value: string; label: string };
type UnitSystem = "METRIC" | "IMPERIAL";

export type ProfileValues = {
  name: string;
  address: string;
  phone: string;
  taxId: string;
  latitude: number;
  longitude: number;
  country: string;
  currency: string;
  timezone: string;
  unitSystem: UnitSystem;
  paymentInstructions: string;
  offersDelivery: boolean;
  deliveryRadiusKm: number | null;
  deliveryFee: number | null;
  noSaleAlertsEnabled: boolean;
  noSaleAlertPercents: number[];
  wasteBaselineKgWeek: number | null;
  alertRadiusKm: number;
};

type Props = {
  initial: ProfileValues;
  isSeller: boolean;
  isBuyer: boolean;
  countries: Option[];
  currencies: Option[];
  timezones: string[];
};

/** Alert radius options, in the buyer's own units. */
const alertChoices = [1, 3, 5];

export function ProfileForm({ initial, isSeller, isBuyer, countries, currencies, timezones }: Props) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const [position, setPosition] = useState({ latitude: initial.latitude, longitude: initial.longitude });
  const [units, setUnits] = useState<UnitSystem>(initial.unitSystem);
  const [currency, setCurrency] = useState(initial.currency);
  const [offersDelivery, setOffersDelivery] = useState(initial.offersDelivery);
  // The radius is kept in km; `draft` holds what is being typed in the chosen unit.
  const [radiusKm, setRadiusKm] = useState(initial.deliveryRadiusKm);
  const [draft, setDraft] = useState<string | null>(null);

  // Kept in kg, typed in the chosen unit.
  const [baselineKg, setBaselineKg] = useState(initial.wasteBaselineKgWeek);
  const [baselineDraft, setBaselineDraft] = useState<string | null>(null);
  const perWeight = units === "IMPERIAL" ? 1 / poundsPerKg : 1;
  const baselineText = baselineDraft ?? (baselineKg === null ? "" : String(Number((baselineKg / perWeight).toFixed(1))));

  const perUnit = units === "IMPERIAL" ? kmPerMile : 1;
  const radiusText = draft ?? (radiusKm === null ? "" : String(Number((radiusKm / perUnit).toFixed(1))));

  function submit(event: FormEvent<HTMLFormElement>) {
    // Submitting by hand keeps React from clearing the fields afterwards.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  const error = (field: string) => {
    const key = state.errors?.[field];
    return (
      key && (
        <span role="alert" className="mt-1 block text-sm font-medium text-red-800">
          {t(`errors.${key as "required"}`)}
        </span>
      )
    );
  };

  const field = (name: keyof ProfileValues, label: string, control: ReactNode) => (
    <label className="block text-sm font-semibold">
      {label}
      {control}
      {error(name)}
    </label>
  );

  const select = (name: keyof ProfileValues, options: Option[]) => (
    <select name={name} defaultValue={String(initial[name])} className="field">
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      <fieldset className="card space-y-4">
        <legend className="sr-only">{t("profile.business")}</legend>
        {field("name", t("profile.name"), <input name="name" defaultValue={initial.name} className="field" />)}
        {field("address", t("profile.address"), <input name="address" defaultValue={initial.address} className="field" />)}
        {field("phone", t("profile.phone"), <input name="phone" type="tel" defaultValue={initial.phone} className="field" />)}
        {field("taxId", t("profile.taxId"), <input name="taxId" defaultValue={initial.taxId} maxLength={30} className="field" />)}
      </fieldset>

      <fieldset className="card space-y-3">
        <legend className="sr-only">{t("profile.location")}</legend>
        <h2 className="font-bold text-forest">{t("profile.location")}</h2>
        <LocationPicker value={position} onChange={setPosition} />
        <input type="hidden" name="latitude" value={position.latitude} />
        <input type="hidden" name="longitude" value={position.longitude} />
        {error("latitude")}
        {error("longitude")}
      </fieldset>

      <fieldset className="card grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">{t("profile.region")}</legend>
        {field("country", t("profile.country"), select("country", countries))}
        {field(
          "currency",
          t("profile.currency"),
          <select name="currency" value={currency} onChange={(event) => setCurrency(event.target.value)} className="field">
            {currencies.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>,
        )}
        {field("timezone", t("profile.timezone"), select("timezone", timezones.map((zone) => ({ value: zone, label: zone }))))}
        {field(
          "unitSystem",
          t("profile.units"),
          <select
            name="unitSystem"
            value={units}
            onChange={(event) => {
              setUnits(event.target.value as UnitSystem);
              setDraft(null);
              setBaselineDraft(null);
            }}
            className="field"
          >
            <option value="METRIC">{t("enums.UnitSystem.METRIC")}</option>
            <option value="IMPERIAL">{t("enums.UnitSystem.IMPERIAL")}</option>
          </select>,
        )}
      </fieldset>

      {isBuyer && (
        <fieldset className="card space-y-2">
          <legend className="sr-only">{t("profile.alertRadius")}</legend>
          {field(
            "alertRadiusKm",
            t("profile.alertRadius"),
            <select
              name="alertRadiusKm"
              // The stored value is in km; a new list when the units change.
              key={units}
              defaultValue={String(
                alertChoices.map((choice) => Number((choice * perUnit).toFixed(3))).find((km) => km >= initial.alertRadiusKm - 0.01) ??
                  Number((5 * perUnit).toFixed(3)),
              )}
              className="field"
            >
              {alertChoices.map((choice) => (
                <option key={choice} value={String(Number((choice * perUnit).toFixed(3)))}>
                  {`${choice} ${units === "IMPERIAL" ? "mi" : "km"}`}
                </option>
              ))}
            </select>,
          )}
          <p className="text-xs">{t("profile.alertRadiusHint")}</p>
        </fieldset>
      )}

      {isSeller && (
        <fieldset className="card space-y-4">
          <legend className="sr-only">{t("profile.selling")}</legend>
          <h2 className="font-bold text-forest">{t("profile.selling")}</h2>
          {field(
            "paymentInstructions",
            t("profile.paymentInstructions"),
            <textarea
              name="paymentInstructions"
              rows={3}
              placeholder={t("profile.paymentPlaceholder")}
              defaultValue={initial.paymentInstructions}
              className="field"
            />,
          )}
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              name="offersDelivery"
              checked={offersDelivery}
              onChange={(event) => setOffersDelivery(event.target.checked)}
              className="size-5 accent-forest"
            />
            {t("profile.offersDelivery")}
          </label>
          {offersDelivery && (
            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                "deliveryRadiusKm",
                t("profile.radius", { unit: units === "IMPERIAL" ? "mi" : "km" }),
                <input
                  inputMode="decimal"
                  value={radiusText}
                  onChange={(event) => {
                    const text = event.target.value.replace(",", ".");
                    setDraft(text);
                    const value = Number(text);
                    setRadiusKm(text.trim() && Number.isFinite(value) ? Number((value * perUnit).toFixed(3)) : null);
                  }}
                  className="field"
                />,
              )}
              <input type="hidden" name="deliveryRadiusKm" value={radiusKm ?? ""} />
              {field(
                "deliveryFee",
                t("profile.fee", { currency }),
                <input name="deliveryFee" inputMode="decimal" defaultValue={initial.deliveryFee ?? ""} className="field" />,
              )}
            </div>
          )}
        </fieldset>
      )}

      {isSeller && (
        <fieldset className="card space-y-3">
          <legend className="sr-only">{t("profile.baseline", { unit: units === "IMPERIAL" ? "lb" : "kg" })}</legend>
          {field(
            "wasteBaselineKgWeek",
            t("profile.baseline", { unit: units === "IMPERIAL" ? "lb" : "kg" }),
            <input
              inputMode="decimal"
              value={baselineText}
              onChange={(event) => {
                const text = event.target.value.replace(",", ".");
                setBaselineDraft(text);
                const value = Number(text);
                // Something that is not a number is sent as typed, for the server to refuse.
                setBaselineKg(text.trim() ? (Number.isFinite(value) ? Number((value * perWeight).toFixed(1)) : -1) : null);
              }}
              className="field"
            />,
          )}
          <input type="hidden" name="wasteBaselineKgWeek" value={baselineKg ?? ""} />
          <p className="text-xs">{t("profile.baselineHint")}</p>
        </fieldset>
      )}

      {isSeller && (
        <fieldset className="card space-y-3">
          <legend className="sr-only">{t("profile.alerts")}</legend>
          <h2 className="font-bold text-forest">{t("profile.alerts")}</h2>
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              name="noSaleAlertsEnabled"
              defaultChecked={initial.noSaleAlertsEnabled}
              className="size-5 accent-forest"
            />
            {t("profile.alertsEnabled")}
          </label>
          <div className="grid grid-cols-2 gap-4">
            {(["noSaleFirst", "noSaleSecond"] as const).map((name, index) => (
              <label key={name} className="block text-sm font-semibold">
                {t(`profile.${name}`)}
                <input name={name} inputMode="numeric" defaultValue={initial.noSaleAlertPercents[index] ?? ""} className="field" />
              </label>
            ))}
          </div>
          <p className="text-xs">{t("profile.alertsHint")}</p>
          {error("noSaleAlertPercents")}
        </fieldset>
      )}

      {state.saved && !pending && (
        <p role="status" className="notice-success">
          {t("profile.saved")}
        </p>
      )}
      {state.errors && !pending && (
        <p role="alert" className="notice-error">
          {t("errors.checkFields")}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {t("profile.save")}
      </button>
    </form>
  );
}
