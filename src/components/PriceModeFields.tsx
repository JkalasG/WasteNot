"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { PriceMode } from "@/generated/prisma/enums";

type Props = {
  mode: PriceMode;
  onMode: (mode: PriceMode) => void;
  minPrice: string;
  onMinPrice: (value: string) => void;
  currency: string;
  error?: ReactNode;
};

export function PriceModeFields({ mode, onMode, minPrice, onMinPrice, currency, error }: Props) {
  const t = useTranslations("price");

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{t("modeTitle")}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {(["MANUAL", "AUTO"] as const).map((option) => (
          <label key={option} className="chip">
            <input
              type="radio"
              name="priceMode"
              value={option}
              checked={mode === option}
              onChange={() => onMode(option)}
              className="sr-only"
            />
            {t(option === "AUTO" ? "modeAuto" : "modeManual")}
          </label>
        ))}
      </div>
      <p className="text-sm">{t(mode === "AUTO" ? "modeAutoHint" : "modeManualHint")}</p>
      {mode === "AUTO" && (
        <label className="block text-sm font-semibold">
          {t("minPrice", { currency })}
          <input
            name="minPrice"
            inputMode="decimal"
            value={minPrice}
            onChange={(event) => onMinPrice(event.target.value)}
            className="field"
          />
          {error}
        </label>
      )}
    </fieldset>
  );
}
