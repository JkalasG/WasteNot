import { getCurrentBusiness } from "@/lib/auth";
import { verifyHandover, type HandoverTarget } from "@/lib/handover";
import { isUuid } from "@/lib/ids";

/**
 * Validates a voucher: `{ token }` or `{ reservationId, code }`, plus
 * `temperatureC` for cold food. The session cookie is SameSite=Lax, and only
 * JSON is accepted, so another site cannot post here on the seller's behalf.
 */
export async function POST(request: Request) {
  const business = await getCurrentBusiness();
  if (!business) return Response.json({ ok: false }, { status: 401 });
  if (business.role !== "SELLER") return Response.json({ ok: false }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ ok: false }, { status: 415 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const target: HandoverTarget | null =
    typeof body?.token === "string"
      ? { token: body.token }
      : typeof body?.reservationId === "string" && isUuid(body.reservationId) && typeof body.code === "string"
        ? { reservationId: body.reservationId, code: body.code }
        : null;
  if (!target) return Response.json({ ok: false }, { status: 400 });

  const temperature = typeof body?.temperatureC === "number" ? body.temperatureC : null;
  const result = await verifyHandover(business.id, target, temperature);
  return Response.json(result, { status: result.ok ? 200 : result.error === "notFound" ? 404 : 409 });
}
