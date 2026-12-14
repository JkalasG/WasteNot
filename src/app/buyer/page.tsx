import { BusinessPanel } from "@/components/BusinessPanel";
import { requireRole } from "@/lib/auth";

export default async function BuyerPage() {
  return <BusinessPanel business={await requireRole("BUYER")} />;
}
