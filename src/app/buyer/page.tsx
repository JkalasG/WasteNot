import { BusinessPanel } from "@/components/BusinessPanel";
import { requireRole } from "@/lib/auth";
import { marketFor, radiusChoices } from "@/lib/market";
import { MarketView } from "./MarketView";

export default async function BuyerPage() {
  const buyer = await requireRole("BUYER");
  const { lots, serverNow } = await marketFor(buyer);

  return (
    <BusinessPanel business={buyer}>
      <MarketView
        key={buyer.id}
        lots={lots}
        serverNow={serverNow}
        center={{ latitude: buyer.latitude, longitude: buyer.longitude }}
        units={buyer.unitSystem}
        currency={buyer.currency}
        radiusChoices={radiusChoices}
      />
    </BusinessPanel>
  );
}
