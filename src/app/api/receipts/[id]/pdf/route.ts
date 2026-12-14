import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentBusiness } from "@/lib/auth";
import { baseUrl } from "@/lib/base-url";
import { describeReceipt, receiptNumber } from "@/lib/receipt";
import { renderReceiptPdf } from "@/lib/receipt-pdf";
import { findReceipt } from "@/lib/receipts";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const business = await getCurrentBusiness();
  if (!business) return new Response(null, { status: 401 });
  const receipt = await findReceipt((await params).id, business.id);
  if (!receipt) return new Response(null, { status: 404 });

  const t = await getTranslations();
  const { sections, date } = describeReceipt(t, await getLocale(), receipt.snapshot);
  const number = receiptNumber(receipt.number);
  const pdf = await renderReceiptPdf({
    title: t("receipt.title"),
    disclaimer: t("receipt.disclaimer"),
    number,
    issued: date,
    sections,
    verifyText: t("receipt.scanToCheck"),
    verifyUrl: `${await baseUrl()}/verify/${receipt.verificationToken}`,
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
