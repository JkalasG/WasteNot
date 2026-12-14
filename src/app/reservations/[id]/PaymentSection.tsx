import { getTranslations } from "next-intl/server";
import type { PaymentProof, PaymentStatus, ReservationStatus } from "@/generated/prisma/client";
import { awaitsProof, maxReasonLength } from "@/lib/payments";
import { ProofForm } from "./ProofForm";
import { ReviewForm } from "./ReviewForm";

type Props = {
  reservation: { id: string; status: ReservationStatus; paymentStatus: PaymentStatus };
  proof: PaymentProof | null;
  selling: boolean;
  total: string;
  instructions: string | null;
};

const tones: Record<PaymentStatus, string> = {
  PENDING: "bg-amber/20",
  IN_REVIEW: "bg-amber/20",
  CONFIRMED: "bg-fresh/20",
  REJECTED: "bg-red-800/10 text-red-800",
  NOT_REQUIRED: "bg-fresh/20",
};

export async function PaymentSection({ reservation, proof, selling, total, instructions }: Props) {
  const t = await getTranslations();
  const { status, paymentStatus } = reservation;
  const due = awaitsProof(reservation);

  return (
    <section className="card space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-forest">{t("payment.title")}</h2>
        <span className={`rounded-full px-3 py-0.5 font-semibold ${tones[paymentStatus]}`}>
          {t(`enums.PaymentStatus.${paymentStatus}`)}
        </span>
      </div>

      {paymentStatus === "NOT_REQUIRED" && <p>{t("payment.donation")}</p>}
      {status === "PENDING_SELLER" && !selling && <p>{t("payment.afterAccept")}</p>}
      {proof?.status === "REJECTED" && (
        <p className="notice-error">{t("payment.rejectedBecause", { reason: proof.rejectionReason ?? "" })}</p>
      )}

      {due && !selling && (
        <>
          <p>{t("payment.howTo", { total })}</p>
          <p className="rounded-xl bg-forest/5 p-3 whitespace-pre-wrap">{instructions || t("payment.noInstructions")}</p>
          <p className="text-xs">{t("payment.noMoney")}</p>
          <ProofForm reservationId={reservation.id} />
        </>
      )}
      {due && selling && <p>{t("payment.waitingBuyer")}</p>}

      {proof && (
        <a href={`/api/proofs/${proof.id}`} target="_blank" rel="noreferrer" className="block font-semibold underline">
          {t("payment.view")}
        </a>
      )}
      {selling && status === "CONFIRMED" && paymentStatus === "IN_REVIEW" && (
        <ReviewForm reservationId={reservation.id} maxLength={maxReasonLength} />
      )}
      {!selling && paymentStatus === "IN_REVIEW" && <p>{t("payment.waitingSeller")}</p>}
    </section>
  );
}
