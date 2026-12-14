import { getTranslations } from "next-intl/server";
import type { FulfillmentMethod, PaymentStatus, ReservationStatus } from "@/generated/prisma/enums";
import { isPaid } from "@/lib/payments";

type Props = { status: ReservationStatus; paymentStatus: PaymentStatus; method: FulfillmentMethod };

export async function Tracking({ status, paymentStatus, method }: Props) {
  const t = await getTranslations("handover.steps");
  const delivered = status === "COMPLETED";
  const steps = [
    { key: "reserved", done: true },
    // A donation has no payment step.
    ...(paymentStatus === "NOT_REQUIRED" ? [] : [{ key: "paid", done: isPaid(paymentStatus) } as const]),
    ...(method === "DELIVERY" ? [{ key: "onWay", done: status === "IN_TRANSIT" || delivered } as const] : []),
    { key: "delivered", done: delivered },
  ] as const;

  return (
    <ol className="flex justify-between gap-1 text-center text-xs font-semibold">
      {steps.map((step) => (
        <li key={step.key} className={`flex-1 border-t-4 pt-1 ${step.done ? "border-fresh text-forest" : "border-forest/15"}`}>
          <span aria-hidden="true">{step.done ? "✓ " : ""}</span>
          {t(step.key)}
        </li>
      ))}
    </ol>
  );
}
