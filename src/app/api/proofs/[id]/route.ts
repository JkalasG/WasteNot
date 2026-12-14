import { getCurrentBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { readProof } from "@/lib/uploads";

/** A payment proof: only the buyer and the seller of that exchange. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const business = await getCurrentBusiness();
  if (!business) return new Response(null, { status: 401 });

  const { id } = await params;
  const proof = isUuid(id)
    ? await getDb().paymentProof.findFirst({
        where: {
          id,
          reservation: { OR: [{ buyerId: business.id }, { lot: { sellerId: business.id } }] },
        },
      })
    : null;
  const file = proof && (await readProof(proof.filePath));
  // Someone else's proof looks the same as one that does not exist.
  if (!file) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
