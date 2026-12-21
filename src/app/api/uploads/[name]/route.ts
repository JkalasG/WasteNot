import { readImage } from "@/lib/uploads";

/**
 * A lot photo. Public on purpose: lots are on a public market. Only names this app
 * generated are served (`readImage` checks them), and payment proofs live elsewhere.
 */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readImage(name);
  if (!file) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "X-Content-Type-Options": "nosniff",
      // The name is a random id and its content never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
