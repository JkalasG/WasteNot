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
        <Link href="/seller/new" className="btn-primary mt-4 block text-center sm:inline-block">
          {t("publish")}
        </Link>
      )}
      {seller.verified && (
        <div className="mt-3 sm:max-w-xs">
          <ScanVoucher />
        </div>
      )}
      <h2 className="mt-6 mb-3 text-lg font-bold text-forest">{t("title")}</h2>
      <LotList seller={seller} />
    </BusinessPanel>
  );
}
