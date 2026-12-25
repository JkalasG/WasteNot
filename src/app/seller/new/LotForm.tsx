"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import type {
  Allergen,
  ItemState,
  LotCategory,
  PriceMode,
  QuantityUnit,
  StorageType,
} from "@/generated/prisma/enums";
import { PhotoScores } from "@/components/PhotoScores";
import { PhotoVerdict } from "@/components/PhotoVerdict";
import { sendPhotoToJudge } from "@/lib/judge-bridge";
import { PriceAdvice } from "@/components/PriceAdvice";
import { PriceModeFields } from "@/components/PriceModeFields";
import { useServerNow } from "@/hooks/useServerNow";
import { suggestFields, type PhotoFields } from "@/lib/freshness";
import type { PhotoReport } from "@/lib/freshness-model";
import {
  defaultStorage,
  limitHourChoices,
  preparedAgoChoices,
} from "@/lib/lot-rules";
import type { SalesHistory } from "@/lib/pricing";
import { fromZonedInput } from "@/lib/time";
import { parseDecimal } from "@/lib/units";
import { inspectLotPhoto, publishLot, type PublishState } from "./actions";
import { PhotoInput } from "./PhotoInput";

const categories: LotCategory[] = [
  "VEGETABLES",
  "PROTEINS",
  "DAIRY",
  "BAKERY",
  "PREPARED_BASES",
];
const units: QuantityUnit[] = ["KG", "LITER", "UNIT"];
const storages: StorageType[] = ["REFRIGERATED", "FROZEN", "AMBIENT"];
const states: ItemState[] = ["RAW", "PRE_PREPARED", "FACTORY_SEALED"];
const allergenList: Allergen[] = [
  "GLUTEN",
  "MILK",
  "EGGS",
  "FISH",
  "SHELLFISH",
  "TREE_NUTS",
  "PEANUTS",
  "SOY",
  "SESAME",
];

export type LotDefaults = {
  title: string;
  category: LotCategory | null;
  unit: QuantityUnit;
  quantity: string;
  weight: string;
  referencePrice: string;
  price: string;
  priceMode: PriceMode;
  minPrice: string;
  itemState: ItemState | null;
  storage: StorageType;
  allergens: Allergen[];
  noAllergens: boolean;
  offersDelivery: boolean;
  donationAllowed: boolean;
  pickupStart: string;
  pickupEnd: string;
};

type Props = {
  defaults: LotDefaults;
  currency: string;
  country: string;
  timeZone: string;
  imperial: boolean;
  sellerDelivers: boolean;
  history: SalesHistory;
  serverNow: number;
  withSamples?: boolean;
};

export function LotForm({
  defaults,
  currency,
  country,
  timeZone,
  imperial,
  sellerDelivers,
  history,
  serverNow,
  withSamples,
}: Props) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<PublishState, FormData>(
    publishLot,
    {},
  );
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [unit, setUnit] = useState(defaults.unit);
  const [storage, setStorage] = useState(defaults.storage);
  const [allergens, setAllergens] = useState(defaults.allergens);
  const [noAllergens, setNoAllergens] = useState(defaults.noAllergens);
  const [preparedAgo, setPreparedAgo] = useState("");
  const [limitHours, setLimitHours] = useState("");
  const [category, setCategory] = useState(defaults.category);
  const [referencePrice, setReferencePrice] = useState(defaults.referencePrice);
  const [price, setPrice] = useState(defaults.price);
  const [priceMode, setPriceMode] = useState(defaults.priceMode);
  const [minPrice, setMinPrice] = useState(defaults.minPrice);
  const [pickupEnd, setPickupEnd] = useState(defaults.pickupEnd);
  const [title, setTitle] = useState(defaults.title);
  const [quantity, setQuantity] = useState(defaults.quantity);
  const [sampleValues, setSampleValues] = useState(false);
  const [itemState, setItemState] = useState(defaults.itemState);
  const [report, setReport] = useState<PhotoReport | null>(null);
  const [analysis, setAnalysis] = useState<
    "idle" | "running" | "done" | "failed"
  >("idle");
  const [filled, setFilled] = useState<PhotoFields>({
    category: null,
    itemState: null,
  });
  const latest = useRef(0);
  // What the seller chose, or copied from an earlier lot, is never overwritten.
  const touched = useRef(
    new Set<string>([
      ...(defaults.title ? ["title"] : []),
      ...(defaults.quantity ? ["quantity"] : []),
      ...(defaults.referencePrice ? ["referencePrice"] : []),
      ...(defaults.price ? ["price"] : []),
      ...(defaults.category ? ["category", "storage"] : []),
      ...(defaults.itemState ? ["itemState"] : []),
    ]),
  );
  const now = useServerNow(serverNow, 30_000);

  const weightUnit = imperial ? "lb" : "kg";

  // On a phone the first mistake is usually off screen.
  useEffect(() => {
    if (state.errors)
      form.current
        ?.querySelector("[role=alert]")
        ?.scrollIntoView({ block: "center" });
  }, [state]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (photo) data.set("photo", photo, "lot.jpg");
    startTransition(() => formAction(data));
  }

  async function choosePhoto(next: Blob | null, sampleId?: string) {
    const request = ++latest.current;
    setPhoto(next);
    setReport(null);
    setSampleValues(false);
    if (!next) return setAnalysis("idle");
    setAnalysis("running");
    const data = new FormData();
    data.set("photo", next, "lot.jpg");
    const result = await inspectLotPhoto(data).catch(() => null);
    // A newer photo was chosen while this one was being read.
    if (request !== latest.current) return;
    setReport(result);
    setAnalysis(result ? "done" : "failed");
    if (result) sendPhotoToJudge(result);
    fill(suggestFields(result?.gate ?? null));
    // Demo: any photo, test or uploaded, also brings example amounts and prices.
    if (withSamples) fillSample(sampleId ?? null);
  }

  /** Demo only: the test photos also bring example amounts, so the whole flow takes a few taps. */
  function fillSample(id: string | null) {
    const free = (name: string) => !touched.current.has(name);
    let any = false;
    if (id && free("title")) {
      setTitle(
        (t as unknown as (key: string) => string)(`ia.samples.${id}.title`),
      );
      any = true;
    }
    if (free("quantity")) {
      setQuantity("5");
      any = true;
    }
    if (free("referencePrice")) {
      setReferencePrice("50");
      any = true;
    }
    if (free("price")) {
      setPrice("20");
      any = true;
    }
    setSampleValues(any);
  }

  function fill(fields: PhotoFields) {
    const free = (name: string) => !touched.current.has(name);
    setFilled({
      category: free("category") ? fields.category : null,
      itemState: free("itemState") ? fields.itemState : null,
    });
    if (free("category")) {
      setCategory(fields.category);
      if (fields.category && free("storage"))
        setStorage(defaultStorage[fields.category]);
    }
    if (free("itemState")) setItemState(fields.itemState);
    if (free("title"))
      setTitle(fields.category ? t(`photoAi.titles.${fields.category}`) : "");
  }

  function pickCategory(category: LotCategory) {
    touched.current.add("category");
    setCategory(category);
    setStorage(defaultStorage[category]);
    // Dairy always carries milk; the seller can still untick it.
    if (category === "DAIRY" && !allergens.includes("MILK")) {
      setAllergens([...allergens, "MILK"]);
      setNoAllergens(false);
    }
  }

  const error = (field: string) => {
    const key = state.errors?.[field];
    return (
      key && (
        <span
          role="alert"
          className="mt-1 block text-sm font-medium text-red-800"
        >
          {t(`errors.${key as "required"}`)}
        </span>
      )
    );
  };

  const tag = (label: string) => (
    <span className="ml-2 rounded-full bg-fresh/20 px-2 py-0.5 align-middle text-[11px] font-extrabold text-forest">
      {label}
    </span>
  );
  const auto = (on: boolean) => on && tag(t("photoAi.autoTag"));
  const example = (field: string) =>
    sampleValues && !touched.current.has(field) && tag(t("photoAi.sampleTag"));

  const input = (
    name: keyof LotDefaults | "temperature",
    label: ReactNode,
    props: React.InputHTMLAttributes<HTMLInputElement>,
  ) => (
    <label className="block text-sm font-semibold">
      {label}
      <input name={name} {...props} className="field" />
      {error(name)}
    </label>
  );

  const group = (field: string, legend: ReactNode, children: ReactNode) => (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-2">{children}</div>
      {error(field)}
    </fieldset>
  );

  const chip = (
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement>,
  ) => (
    <label key={String(props.value ?? props.name)} className="chip">
      <input type="radio" {...props} className="sr-only" />
      {label}
    </label>
  );

  return (
    <form
      ref={form}
      method="post"
      onSubmit={submit}
      noValidate
      className="web-split space-y-5"
    >
      <div className="web-split-left space-y-5">
        <div>
          <PhotoInput
            photo={photo}
            onChange={choosePhoto}
            withSamples={withSamples}
          />
          {error("photo")}
        </div>

        {analysis !== "idle" && (
          <section aria-live="polite" className="card space-y-3 text-sm">
            <h2 className="text-base font-bold text-forest">
              {t("photoAi.title")}
            </h2>
            {analysis === "running" && <p>{t("photoAi.analyzing")}</p>}
            {analysis === "failed" && <p>{t("photoAi.failed")}</p>}
            {report && (
              <>
                <PhotoVerdict report={report} />
                <PhotoScores report={report} hideVerdict />
                <p className="font-semibold">
                  {filled.category || filled.itemState
                    ? t("photoAi.filled", {
                        values: [
                          filled.category &&
                            t(`enums.LotCategory.${filled.category}`),
                          filled.itemState &&
                            t(`enums.ItemState.${filled.itemState}`),
                        ]
                          .filter(Boolean)
                          .join(", "),
                      })
                    : t("photoAi.unsure")}
                </p>
                {sampleValues && (
                  <p className="font-semibold">{t("photoAi.sampleFilled")}</p>
                )}
                <p>{t("photoAi.manual")}</p>
              </>
            )}
          </section>
        )}
      </div>

      <div className="space-y-5">
        <div className="card space-y-4">
          {group(
            "category",
            <>
              {t("lot.category")}
              {auto(Boolean(filled.category))}
            </>,
            categories.map((option) =>
              chip(t(`enums.LotCategory.${option}`), {
                name: "category",
                value: option,
                checked: category === option,
                onChange: () => pickCategory(option),
              }),
            ),
          )}
          {input(
            "title",
            <>
              {t("lot.title")}
              {auto(Boolean(filled.category) && !sampleValues)}
              {example("title")}
            </>,
            {
              value: title,
              onChange: (e) => {
                touched.current.add("title");
                setTitle(e.target.value);
              },
              placeholder: t("lot.titlePlaceholder"),
              maxLength: 80,
            },
          )}
          <div className="grid grid-cols-2 gap-3">
            {input(
              "quantity",
              <>
                {t("lot.quantity")}
                {example("quantity")}
              </>,
              {
                value: quantity,
                onChange: (e) => {
                  touched.current.add("quantity");
                  setQuantity(e.target.value);
                },
                inputMode: "decimal",
              },
            )}
            <label className="block text-sm font-semibold">
              {t("lot.unit")}
              <select
                name="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as QuantityUnit)}
                className="field"
              >
                {units.map((option) => (
                  <option key={option} value={option}>
                    {option === "KG"
                      ? weightUnit
                      : t(`enums.QuantityUnit.${option}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {unit !== "KG" &&
            input("weight", t("lot.weight", { unit: weightUnit }), {
              defaultValue: defaults.weight,
              inputMode: "decimal",
            })}
          <div className="grid grid-cols-2 gap-3">
            {input(
              "referencePrice",
              <>
                {t("lot.referencePrice", { currency })}
                {example("referencePrice")}
              </>,
              {
                value: referencePrice,
                onChange: (e) => {
                  touched.current.add("referencePrice");
                  setReferencePrice(e.target.value);
                },
                inputMode: "decimal",
              },
            )}
            {input(
              "price",
              <>
                {t("lot.price", { currency })}
                {example("price")}
              </>,
              {
                value: price,
                onChange: (e) => {
                  touched.current.add("price");
                  setPrice(e.target.value);
                },
                inputMode: "decimal",
              },
            )}
          </div>
          <PriceAdvice
            category={category}
            referencePrice={parseDecimal(referencePrice)}
            price={parseDecimal(price)}
            pickupEnd={fromZonedInput(pickupEnd, timeZone)}
            now={now}
            currency={currency}
            country={country}
            history={history}
            onUse={(value) => setPrice(String(value))}
          />
          <PriceModeFields
            mode={priceMode}
            onMode={setPriceMode}
            minPrice={minPrice}
            onMinPrice={setMinPrice}
            currency={currency}
            error={error("minPrice")}
          />
        </div>

        <div className="card space-y-4">
          <h2 className="font-bold text-forest">{t("lot.safety")}</h2>
          <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
            <label className="block text-sm font-semibold">
              {t("lot.storage")}
              <select
                name="storage"
                value={storage}
                onChange={(e) => {
                  touched.current.add("storage");
                  setStorage(e.target.value as StorageType);
                }}
                className="field"
              >
                {storages.map((option) => (
                  <option key={option} value={option}>
                    {t(`enums.StorageType.${option}`)}
                  </option>
                ))}
              </select>
              {error("storage")}
            </label>
            {/* Signed values need the full keyboard: many numeric ones lack "-". */}
            {input(
              "temperature",
              t("lot.temperature", { unit: imperial ? "°F" : "°C" }),
              {
                inputMode: storage === "FROZEN" ? "text" : "decimal",
              },
            )}
          </div>
          {group(
            "itemState",
            <>
              {t("lot.itemState")}
              {auto(Boolean(filled.itemState))}
            </>,
            states.map((option) =>
              chip(t(`enums.ItemState.${option}`), {
                name: "itemState",
                value: option,
                checked: itemState === option,
                onChange: () => {
                  touched.current.add("itemState");
                  setItemState(option);
                },
              }),
            ),
          )}
          {group(
            "preparedAgo",
            t("lot.prepared"),
            [...preparedAgoChoices, "custom" as const].map((option) =>
              chip(
                option === "custom"
                  ? t("lot.otherTime")
                  : t("lot.hoursAgo", { hours: Number(option) }),
                {
                  name: "preparedAgo",
                  value: option,
                  onChange: () => setPreparedAgo(option),
                },
              ),
            ),
          )}
          {preparedAgo === "custom" &&
            input("preparedAt" as keyof LotDefaults, t("lot.preparedAt"), {
              type: "datetime-local",
            })}
          {group(
            "allergens",
            t("lot.allergens"),
            <>
              {allergenList.map((allergen) =>
                chip(t(`enums.Allergen.${allergen}`), {
                  type: "checkbox",
                  name: "allergens",
                  value: allergen,
                  checked: allergens.includes(allergen),
                  onChange: (e) => {
                    setAllergens(
                      e.target.checked
                        ? [...allergens, allergen]
                        : allergens.filter((a) => a !== allergen),
                    );
                    if (e.target.checked) setNoAllergens(false);
                  },
                }),
              )}
              {chip(t("lot.noAllergens"), {
                type: "checkbox",
                name: "noAllergens",
                checked: noAllergens,
                onChange: (e) => {
                  setNoAllergens(e.target.checked);
                  if (e.target.checked) setAllergens([]);
                },
              })}
            </>,
          )}
        </div>

        <div className="card space-y-4">
          <h2 className="font-bold text-forest">{t("lot.window")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {input("pickupStart", t("lot.pickupStart"), {
              type: "datetime-local",
              defaultValue: defaults.pickupStart,
            })}
            {input("pickupEnd", t("lot.pickupEnd"), {
              type: "datetime-local",
              value: pickupEnd,
              onChange: (e) => setPickupEnd(e.target.value),
            })}
          </div>
          {group(
            "limitHours",
            t("lot.limit"),
            [...limitHourChoices, "custom" as const].map((option) =>
              chip(
                option === "custom"
                  ? t("lot.otherTime")
                  : t("lot.inHours", { hours: Number(option) }),
                {
                  name: "limitHours",
                  value: option,
                  onChange: () => setLimitHours(option),
                },
              ),
            ),
          )}
          {limitHours === "custom" &&
            input("expiresAt" as keyof LotDefaults, t("lot.expiresAt"), {
              type: "datetime-local",
            })}
          {error("expiresAt")}
        </div>

        <div className="card space-y-3 text-sm font-semibold">
          {sellerDelivers && (
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                name="offersDelivery"
                defaultChecked={defaults.offersDelivery}
                className="size-5 accent-forest"
              />
              {t("lot.delivery")}
            </label>
          )}
          {error("offersDelivery")}
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="donationAllowed"
              defaultChecked={defaults.donationAllowed}
              className="size-5 accent-forest"
            />
            {t("lot.donation")}
          </label>
        </div>

        {state.errors && !pending && (
          <p role="alert" className="notice-error">
            {t(
              state.errors.form ? "errors.cannotPublish" : "errors.checkFields",
            )}
          </p>
        )}
        <button
          type="submit"
          disabled={pending || Boolean(report?.rejection)}
          className="btn-primary w-full"
        >
          {t(pending ? "lot.publishing" : "lot.publish")}
        </button>
      </div>
    </form>
  );
}
