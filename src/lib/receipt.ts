/**
 * The purchase note issued at the handover. It is a copy of the facts as they
 * were: editing a lot or a profile later changes nothing on it. Screen and PDF
 * are both built from `describeReceipt`, so they cannot disagree.
 */
import type { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import type { Prisma } from "@/generated/prisma/client";
import type { FulfillmentMethod, LotCategory, PaymentStatus, QuantityUnit } from "@/generated/prisma/enums";
import { formatDateTime, formatMoney, formatWeight, type UnitSystem } from "./format";
import { celsiusToFahrenheit } from "./units";

type Party = { name: string; taxId: string | null; address: string | null; phone: string | null };

export type ReceiptSnapshot = {
  seller: Party & { country: string; timezone: string; unitSystem: UnitSystem };
  buyer: Party;
  lot: {
    title: string;
    category: LotCategory;
    quantity: number;
    unit: QuantityUnit;
    quantityKg: number;
    storage: string;
    storageTempC: number;
    preparedAt: string;
    expiresAt: string;
  };
  method: FulfillmentMethod;
  currency: string;
  price: number;
  referencePrice: number;
  deliveryFee: number;
  paymentStatus: PaymentStatus;
  isDonation: boolean;
  reservedAt: string;
  handedAt: string;
  handoverTempC: number | null;
};

type Handed = Prisma.ReservationGetPayload<{ include: { buyer: true; lot: { include: { seller: true } } } }>;

const party = ({ name, taxId, address, phone }: Party): Party => ({ name, taxId, address, phone });

export function buildSnapshot(reservation: Handed, handedAt: Date, handoverTempC: number | null): ReceiptSnapshot {
  const { lot, buyer } = reservation;
  const { seller } = lot;
  return {
    seller: { ...party(seller), country: seller.country, timezone: seller.timezone, unitSystem: seller.unitSystem },
    buyer: party(buyer),
    lot: {
      title: lot.title,
      category: lot.category,
      quantity: lot.quantity.toNumber(),
      unit: lot.unit,
      quantityKg: lot.quantityKg.toNumber(),
      storage: lot.storage,
      storageTempC: lot.storageTempC.toNumber(),
      preparedAt: lot.preparedAt.toISOString(),
      expiresAt: lot.expiresAt.toISOString(),
    },
    method: reservation.method,
    currency: reservation.currency,
    price: reservation.agreedPrice.toNumber(),
    referencePrice: lot.referencePrice.toNumber(),
    deliveryFee: reservation.deliveryFee.toNumber(),
    paymentStatus: reservation.paymentStatus,
    isDonation: reservation.isDonation,
    reservedAt: reservation.createdAt.toISOString(),
    handedAt: handedAt.toISOString(),
    handoverTempC,
  };
}

export const receiptNumber = (number: number) => `WN-${String(number).padStart(6, "0")}`;

export type ReceiptSection = { heading: string; rows: [label: string, value: string][] };
type Translator = Awaited<ReturnType<typeof getTranslations<never>>>;

export function describeReceipt(t: Translator, locale: Locale, snapshot: ReceiptSnapshot) {
  const { seller, buyer, lot, currency } = snapshot;
  // The seller's zone, units and currency format: only the language follows the reader.
  const money = (amount: number) => formatMoney(amount, currency, locale, seller.country);
  const time = (iso: string) => formatDateTime(new Date(iso), seller.timezone, locale);
  const degrees = (celsius: number) =>
    seller.unitSystem === "IMPERIAL" ? `${celsiusToFahrenheit(celsius)} °F` : `${celsius} °C`;

  const who = (side: Party): ReceiptSection["rows"] => [
    [t("receipt.name"), side.name],
    [t("receipt.taxId"), side.taxId || t("receipt.notGiven")],
    ...(side.address ? [[t("profile.address"), side.address] as [string, string]] : []),
    ...(side.phone ? [[t("profile.phone"), side.phone] as [string, string]] : []),
  ];

  const units = t(`enums.QuantityUnit.${lot.unit}`).toLowerCase();
  const amount = lot.unit === "KG" ? "" : `${lot.quantity} ${units} · `;

  const title = t(snapshot.isDonation ? "receipt.donationTitle" : "receipt.title");

  const sections: ReceiptSection[] = [
    { heading: t("reservation.seller"), rows: who(seller) },
    { heading: t("reservation.buyer"), rows: who(buyer) },
    {
      heading: t("receipt.product"),
      rows: [
        [t("receipt.description"), lot.title],
        [t("receipt.category"), t(`enums.LotCategory.${lot.category}`)],
        [t("market.quantity"), `${amount}${formatWeight(lot.quantityKg, seller.unitSystem, locale)}`],
        [t("lot.prepared"), time(lot.preparedAt)],
        [t("lot.limit"), time(lot.expiresAt)],
        [t("receipt.offeredTemperature"), degrees(lot.storageTempC)],
        ...(snapshot.handoverTempC === null
          ? []
          : [[t("handover.temperatureRecorded"), degrees(snapshot.handoverTempC)] as [string, string]]),
      ],
    },
    {
      heading: t("payment.title"),
      rows: [
        ...(snapshot.isDonation ? [[t("donation.type"), t("donation.label")] as [string, string]] : []),
        [t("receipt.referenceValue"), money(snapshot.referencePrice)],
        [t("reservation.price"), money(snapshot.price)],
        ...(snapshot.method === "DELIVERY"
          ? [[t("reservation.fee"), money(snapshot.deliveryFee)] as [string, string]]
          : []),
        [t("reservation.total"), money(snapshot.price + snapshot.deliveryFee)],
        [
          t("receipt.paymentState"),
          t(`enums.PaymentStatus.${snapshot.paymentStatus}`),
        ],
      ],
    },
    {
      heading: t("receipt.dates"),
      rows: [
        [
          t("reservation.how"),
          t(`enums.FulfillmentMethod.${snapshot.method}`),
        ],
        [t("reservation.createdAt"), time(snapshot.reservedAt)],
        [t("handover.deliveredAt"), time(snapshot.handedAt)],
      ],
    },
  ];

  return { title, sections, total: money(snapshot.price + snapshot.deliveryFee), date: time(snapshot.handedAt) };
}
