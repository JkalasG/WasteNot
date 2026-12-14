"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useTranslations } from "next-intl";
import { subscribePush, unsubscribePush } from "./actions";

/** Push needs a secure page (HTTPS or localhost) and a browser that has it. */
const supported = () => window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window;
const never = () => () => {};

export function PushToggle({ publicKey, active }: { publicKey: string; active: boolean }) {
  const t = useTranslations("push");
  // Unknown while rendering on the server.
  const available = useSyncExternalStore(never, supported, () => null);
  const [error, setError] = useState<"denied" | "failed" | null>(null);
  const [pending, start] = useTransition();

  if (available === null) return null;
  if (!available) return <p className="text-sm">{t("unsupported")}</p>;

  async function subscribed() {
    await navigator.serviceWorker.register("/sw.js");
    const { pushManager } = await navigator.serviceWorker.ready;
    return { pushManager, current: await pushManager.getSubscription() };
  }

  function activate() {
    setError(null);
    start(async () => {
      try {
        if ((await Notification.requestPermission()) !== "granted") return setError("denied");
        const { pushManager, current } = await subscribed();
        // A subscription made with other keys would never receive anything.
        await current?.unsubscribe();
        const fresh = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
        if (!(await subscribePush(fresh.toJSON()))) setError("failed");
      } catch {
        setError("failed");
      }
    });
  }

  function deactivate() {
    setError(null);
    start(async () => {
      try {
        const { current } = await subscribed();
        await current?.unsubscribe();
      } finally {
        await unsubscribePush();
      }
    });
  }

  return (
    <div className="card space-y-2 !p-4 text-sm">
      {active && <p className="font-semibold text-forest">{t("active")}</p>}
      <button type="button" className={active ? "py-1 underline" : "btn-primary"} disabled={pending} onClick={active ? deactivate : activate}>
        {t(active ? "deactivate" : pending ? "activating" : "activate")}
      </button>
      {!active && <p>{t("hint")}</p>}
      {error && (
        <p role="alert" className="font-semibold">
          {t(error)}
        </p>
      )}
    </div>
  );
}
