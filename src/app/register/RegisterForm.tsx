"use client";

import { startTransition, useActionState, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { useTranslations } from "next-intl";
import { LocationPicker } from "@/components/LocationPicker";
import { businessTypes } from "@/lib/registration-schema";
import { signUp, type RegisterState } from "./actions";

type Props = { countries: { value: string; label: string }[]; defaultCountry: string };

/** Where the map starts before the business says where it is. */
const starting: Record<string, { latitude: number; longitude: number }> = {
  BO: { latitude: -16.5103, longitude: -68.1295 },
  US: { latitude: 30.2672, longitude: -97.7431 },
};

export function RegisterForm({ countries, defaultCountry }: Props) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(signUp, {});
  const [position, setPosition] = useState(starting[defaultCountry] ?? starting.BO!);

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

  const input = (name: "name" | "email" | "password" | "sanitaryLicense" | "taxId" | "address" | "phone", props?: InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block text-sm font-semibold">
      {t(`register.${name}`)}
      <input name={name} className="field" {...props} />
      {error(name)}
    </label>
  );

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      <fieldset className="card space-y-4">
        <legend className="sr-only">{t("register.account")}</legend>
        <div>
          <span className="text-sm font-semibold">{t("register.role")}</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {(["SELLER", "BUYER"] as const).map((role) => (
              <label key={role} className="chip">
                <input type="radio" name="role" value={role} defaultChecked={role === "SELLER"} className="sr-only" />
                {t(`register.roles.${role}`)}
              </label>
            ))}
          </div>
          {error("role")}
        </div>
        {input("name")}
        <label className="block text-sm font-semibold">
          {t("register.type")}
          <select name="type" defaultValue="RESTAURANT" className="field">
            {businessTypes.map((type) => (
              <option key={type} value={type}>
                {t(`enums.BusinessType.${type}`)}
              </option>
            ))}
          </select>
          {error("type")}
        </label>
        {input("email", { type: "email", autoComplete: "username" })}
        {input("password", { type: "password", autoComplete: "new-password" })}
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="sr-only">{t("register.papers")}</legend>
        <label className="block text-sm font-semibold">
          {t("profile.country")}
          <select
            name="country"
            defaultValue={defaultCountry}
            onChange={(event) => setPosition((current) => starting[event.target.value] ?? current)}
            className="field"
          >
            {countries.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {error("country")}
        </label>
        {input("sanitaryLicense")}
        {input("taxId")}
      </fieldset>

      <fieldset className="card space-y-3">
        <legend className="sr-only">{t("profile.location")}</legend>
        <h2 className="font-bold text-forest">{t("profile.location")}</h2>
        {input("address")}
        {input("phone", { type: "tel" })}
        <LocationPicker value={position} onChange={setPosition} />
        <input type="hidden" name="latitude" value={position.latitude} />
        <input type="hidden" name="longitude" value={position.longitude} />
        {error("latitude")}
      </fieldset>

      {error("form")}
      {state.errors && !state.errors.form && !pending && (
        <p role="alert" className="notice-error">
          {t("errors.checkFields")}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("register.submit")}
      </button>
    </form>
  );
}
