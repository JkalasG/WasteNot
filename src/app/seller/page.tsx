import { BusinessPanel } from "@/components/BusinessPanel";
import { requireRole } from "@/lib/auth";

export default async function SellerPage() {
  return <BusinessPanel business={await requireRole("SELLER")} />;
}
