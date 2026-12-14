import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";

/** The QR is a link: any phone camera opens the handover screen. */
export async function Voucher({ token, code }: { token: string; code: string }) {
  const t = await getTranslations("handover");
  const request = await headers();
  const base = process.env.APP_URL || `${request.get("x-forwarded-proto") ?? "http"}://${request.get("host")}`;
  const qr = await QRCode.toDataURL(`${base}/handover/${token}`, { margin: 1, width: 440 });

  return (
    <section className="card space-y-2 text-center">
      <h2 className="font-bold text-forest">{t("voucher")}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt={t("qrAlt")} className="mx-auto size-55" />
      <p data-testid="short-code" className="font-mono text-3xl font-bold tracking-[0.3em]">
        {code}
      </p>
      <p className="text-sm">{t("showIt")}</p>
    </section>
  );
}
