import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import QRCode from "qrcode";
import { requireBusiness } from "@/lib/auth";
import { baseUrl } from "@/lib/base-url";
import { describeReceipt, receiptNumber } from "@/lib/receipt";
import { findReceipt } from "@/lib/receipts";
import { ShareReceipt } from "./ShareReceipt";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const business = await requireBusiness();
  const receipt = await findReceipt((await params).id, business.id);
  if (!receipt) notFound();

  const t = await getTranslations();
  const locale = await getLocale();
  const { sections } = describeReceipt(t, locale, receipt.snapshot);
  const number = receiptNumber(receipt.number);
  const checkUrl = `${await baseUrl()}/verify/${receipt.verificationToken}`;
  const qr = await QRCode.toDataURL(checkUrl, { margin: 1, width: 320 });

  return (
    <article className="mx-auto max-w-xl space-y-4">
      <Link href="/receipts" className="text-sm font-semibold underline">
        {t("receipt.backToList")}
      </Link>
      <header>
        <h1 className="text-2xl font-bold text-forest">{`${t("receipt.title")} ${number}`}</h1>
        <p className="font-semibold">{t("receipt.disclaimer")}</p>
      </header>

      {sections.map((section) => (
        <section key={section.heading} className="card">
          <h2 className="font-bold text-forest">{section.heading}</h2>
          <dl className="mt-2 divide-y divide-forest/10 text-sm tabular-nums">
            {section.rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-1.5">
                <dt>{label}</dt>
                <dd className="text-right font-semibold break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <figure className="card text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={t("receipt.qrAlt")} className="mx-auto size-40" />
        <figcaption className="text-sm font-semibold">{t("receipt.scanToCheck")}</figcaption>
      </figure>

      <a href={`/api/receipts/${receipt.id}/pdf`} className="btn-primary block text-center">
        {t("receipt.download")}
      </a>
      <ShareReceipt url={checkUrl} title={`${t("receipt.title")} ${number}`} />
    </article>
  );
}
