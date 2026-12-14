import { getCurrentBusiness } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { readProof } from "@/lib/uploads";

/** The photo of a reception problem: the two parties, and the administrator who settles it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const business = await getCurrentBusiness();
  if (!business) return new Response(null, { status: 401 });

  const { id } = await params;
  const check = isUuid(id)
    ? await getDb().receptionCheck.findFirst({
        where: {
          reservationId: id,
          ...(business.role !== "ADMIN" && {
            reservation: { OR: [{ buyerId: business.id }, { lot: { sellerId: business.id } }] },
          }),
        },
      })
    : null;
  const file = check?.photoPath ? await readProof(check.photoPath) : null;
  if (!file) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
