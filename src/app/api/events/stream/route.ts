import { getCurrentBusiness } from "@/lib/auth";
import { parseLiveEvent } from "@/lib/events";
import { subscribe } from "@/lib/live-feed";

const keepAliveMs = 25_000;

/** Server-Sent Events: one open response per screen. */
export async function GET(request: Request) {
  const business = await getCurrentBusiness();
  if (!business) return new Response(null, { status: 401 });

  const encoder = new TextEncoder();
  let close = () => {};

  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (text: string) => {
        if (open) controller.enqueue(encoder.encode(text));
      };
      const unsubscribe = await subscribe((message) => {
        const to = parseLiveEvent(message)?.to;
        if (!to || to.includes(business.id)) send(`data: ${message}\n\n`);
      });
      // Comments keep proxies from closing a quiet connection.
      const keepAlive = setInterval(() => send(": keep-alive\n\n"), keepAliveMs);

      close = () => {
        if (!open) return;
        open = false;
        clearInterval(keepAlive);
        unsubscribe();
        controller.close();
      };
      // The browser may have left while we were subscribing.
      if (request.signal.aborted) return close();
      request.signal.addEventListener("abort", close);

      send("retry: 3000\n\n");
    },
    cancel() {
      close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // `no-transform` stops compression, which would hold events back.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
