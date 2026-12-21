import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BusinessPanel } from "@/components/BusinessPanel";
import { ScanVoucher } from "@/components/ScanVoucher";
import { requireRole } from "@/lib/auth";
import { LotList } from "./LotList";
import { LiveList } from "../reservations/LiveList";

export default async function SellerPage({ searchParams }: { searchParams: Promise<{ published?: string; updated?: string }> }) {
  const seller = await requireRole("SELLER");
  const t = await getTranslations("myLots");
  const { published, updated } = await searchParams;

  return (
    <BusinessPanel business={seller}>
      <LiveList />
      {(published || updated) && (
        <p role="status" className="notice-success mt-4">
          {t(published ? "published" : "updated")}
        </p>
      )}
      {seller.verified && (
        <div className="seller-actions mt-4 space-y-3">
          <Link href="/seller/new" className="btn-primary block text-center">
            {t("publish")}
          </Link>
          <ScanVoucher />
        </div>
      )}
      <h2 className="mt-6 mb-3 text-lg font-bold text-forest">{t("title")}</h2>
      <LotList seller={seller} />
    </BusinessPanel>
  );
}
