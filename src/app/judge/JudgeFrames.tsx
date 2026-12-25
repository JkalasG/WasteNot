"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/icons";
import type { JudgeStopKey } from "@/lib/judge";
import { canShowPhones, phoneHostname } from "@/lib/judge-hosts";

type Frame = { key: JudgeStopKey; role: string; name: string };

const noop = () => () => {};
const hosts = { post: "seller", reserve: "buyer", donate: "kitchen", handover: "seller", refuse: "seller", ai: "admin" } as const satisfies Record<JudgeStopKey, string>;

/** The address of one phone: same port and protocol as this page, its own host (`seller.localhost`, or `seller.<domain>`). */
function phoneAddress(key: JudgeStopKey, lang: string, domain: string | null) {
  const { protocol, port, hostname } = window.location;
  return `${protocol}//${phoneHostname(hosts[key], hostname, domain)}${port ? `:${port}` : ""}/judge/enter/${key}?lang=${lang}`;
}

/**
 * One phone: the app in a frame, behind a launch screen like the one of an installed app.
 * The frame loads at once; the launch screen leaves a moment after it has loaded, so the
 * judge sees the interface when it is ready instead of watching it build itself.
 */
function Phone({ frame, lang, domain }: { frame: Frame; lang: string; domain: string | null }) {
  const t = useTranslations("judge");
  const [phase, setPhase] = useState<"loading" | "leaving" | "gone">("loading");

  const started = useRef(false);

  function leave(after: number) {
    if (started.current) return;
    started.current = true;
    setTimeout(() => setPhase("leaving"), after);
    setTimeout(() => setPhase("gone"), after + 600);
  }

  // A page that never finishes loading must not keep the launch screen up for good.
  useEffect(() => {
    const limit = setTimeout(() => leave(0), 8000);
    return () => clearTimeout(limit);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-[32px] bg-paper">
      <iframe
        title={`${frame.role}: ${frame.name}`}
        src={phoneAddress(frame.key, lang, domain)}
        allow="camera; geolocation; clipboard-write"
        // Maps and photos finish a little after the page does.
        onLoad={() => leave(900)}
        className="block h-[max(560px,calc(100dvh-11.5rem))] w-full"
      />
      {phase !== "gone" && (
        <div
          role="status"
          className={`phone-splash absolute inset-0 grid place-items-center ${phase === "leaving" ? "phone-splash-out" : ""}`}
        >
          <div className="text-center text-white">
            <span className="phone-splash-logo mx-auto grid size-24 place-items-center rounded-[28px] bg-white/10 ring-1 ring-white/20">
              <Logo className="size-14" />
            </span>
            <p className="mt-5 text-2xl font-extrabold tracking-tight">WasteNot</p>
            <p className="mt-1 text-sm font-semibold text-[#9fd3b5]">{t("opening", { name: frame.name })}</p>
            <span className="phone-splash-bar mx-auto mt-5 block h-1 w-28 overflow-hidden rounded-full bg-white/15" aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Three phones side by side, each one signed in as a different business.
 * Cookies belong to a host name, and the frames of one page would share them, so each
 * phone lives on its own host (`seller.localhost`, `buyer.localhost`, ...). Browsers
 * resolve every `*.localhost` to this computer, so the three sign-ins stay apart.
 * On a public server the same hosts are subdomains of `domain` (`seller.<domain>`), which
 * the server's DNS and proxy have to answer. Any other host name gets the tour instead.
 */
export function JudgeFrames({ frames, lang, highlight, domain }: { frames: Frame[]; lang: string; highlight?: JudgeStopKey; domain: string | null }) {
  const t = useTranslations("judge");
  const supported = useSyncExternalStore(noop, () => canShowPhones(window.location.hostname, domain), () => null);

  if (supported === null) return <div className="h-[max(560px,calc(100dvh-8rem))]" aria-hidden="true" />;

  if (!supported) {
    return (
      <div role="note" className="mx-auto max-w-xl rounded-2xl bg-amber/15 p-4 text-sm text-white">
        <p className="font-extrabold">{t("unsupportedTitle")}</p>
        <p className="mt-1 text-white/85">{t("unsupportedText")}</p>
      </div>
    );
  }

  return (
    <ul className="flex gap-5 overflow-x-auto pb-2 min-[1280px]:overflow-visible">
      {frames.map((frame) => (
        <li key={`${frame.key}-${lang}`} className="w-[370px] shrink-0 min-[1280px]:w-auto min-[1280px]:max-w-[430px] min-[1280px]:min-w-0 min-[1280px]:flex-1">
          <div className="mb-2 flex items-end justify-between gap-3 text-white">
            <p className="leading-tight">
              <span className="block text-xs font-extrabold tracking-widest text-fresh uppercase">{frame.role}</span>
              <span className="block text-base font-extrabold">{frame.name}</span>
            </p>
            <a
              href={phoneAddress(frame.key, lang, domain)}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-xs font-bold text-white/70 underline hover:text-white"
            >
              {t("openFull")}
            </a>
          </div>
          <div className={`rounded-[40px] bg-[#071a12] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] ring-1 ring-white/15 ${highlight === frame.key ? "phone-hint" : ""}`}>
            <Phone frame={frame} lang={lang} domain={domain} />
          </div>
        </li>
      ))}
    </ul>
  );
}
