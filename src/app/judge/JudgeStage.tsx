"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icons";
import {
  interpret,
  isBridgeMessage,
  phoneOfOrigin,
  startHint,
  type CardKey,
  type Hint,
  type PhoneName,
  type PhotoSummary,
} from "@/lib/judge-bridge";
import type { JudgeStopKey } from "@/lib/judge";
import { JudgeFrames } from "./JudgeFrames";

type Card = { id: number; key: CardKey; phone: PhoneName; photo?: PhotoSummary; at: number };
type Translate = (key: string, values?: Record<string, string | number>) => string;

// Which frame of JudgeFrames is which phone.
const frameOf: Record<PhoneName, JudgeStopKey> = { seller: "post", buyer: "reserve", kitchen: "donate" };

type Frame = { key: JudgeStopKey; role: string; name: string };

/**
 * The three phones and the guide beside them. The guide says nothing until the judge does
 * something on a phone: then it explains what happened, what the other phones see, and
 * what to do next, lighting up the phone where that happens.
 */
export function JudgeStage({ frames, lang, domain }: { frames: Frame[]; lang: string; domain: string | null }) {
  const t = useTranslations("judge");
  const [cards, setCards] = useState<Card[]>([]);
  const [hint, setHint] = useState<Hint>(startHint);

  useEffect(() => {
    let counter = 0;
    function onMessage(event: MessageEvent) {
      // Only our own phones, and only messages shaped like ours.
      const phone = phoneOfOrigin(event.origin, domain);
      if (!phone || !isBridgeMessage(event.data)) return;
      const result = interpret(phone, event.data);
      if (!result) return;

      setHint(result.hint);
      setCards((current) => {
        const last = current[0];
        // The same screen reported twice in a moment (a reload, a double render).
        if (last && last.key === result.card && !result.photo && Date.now() - last.at < 1500) return current;
        const next: Card = { id: ++counter + Date.now(), key: result.card, phone, photo: result.photo, at: Date.now() };
        return [next, ...current].slice(0, 12);
      });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [domain]);

  function clear() {
    setCards([]);
    setHint(startHint);
  }

  return (
    <div className="grid items-start gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_350px]">
      <JudgeFrames frames={frames} lang={lang} highlight={frameOf[hint.phone]} domain={domain} />
      <aside className="space-y-3 min-[1280px]:max-h-[calc(100dvh-6rem)] min-[1280px]:overflow-y-auto min-[1280px]:pr-1">
        <div className="rounded-[24px] border border-white/12 bg-white/6 p-5">
          <p className="text-xs font-extrabold tracking-widest text-fresh uppercase">{t("sideKicker")}</p>
          <h1 className="mt-1 text-2xl leading-tight font-extrabold tracking-tight">{t("title")}</h1>
          <p className="mt-2 text-sm text-[#c6dccf]">{t("intro")}</p>
        </div>

        <NextStep hint={hint} />

        {cards.length === 0 ? (
          <p className="px-2 text-sm text-[#9fc0ae]">{t("guide.empty")}</p>
        ) : (
          <>
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-extrabold tracking-wide text-fresh uppercase">{t("guide.happenedTitle")}</h2>
              <button type="button" onClick={clear} className="text-xs font-bold text-white/70 underline hover:text-white">
                {t("guide.clear")}
              </button>
            </div>
            <ol className="space-y-3" aria-live="polite">
              {cards.map((card, index) => (
                <GuideCard key={card.id} card={card} newest={index === 0} />
              ))}
            </ol>
          </>
        )}
      </aside>
    </div>
  );
}

function NextStep({ hint }: { hint: Hint }) {
  const t = useTranslations("judge");
  return (
    <div className="rounded-[22px] border-2 border-fresh bg-fresh/12 p-4">
      <p className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-fresh uppercase">
        <Icon name="arrow" className="size-4" />
        {t("guide.nextLabel")}
        <span className="ml-auto rounded-full bg-fresh px-2 py-0.5 text-[11px] text-forest">{t(`guide.phones.${hint.phone}`)}</span>
      </p>
      <p className="mt-2 font-bold">{t(`guide.hints.${hint.key}`)}</p>
    </div>
  );
}

function GuideCard({ card, newest }: { card: Card; newest: boolean }) {
  const t = useTranslations("judge");
  const root = useTranslations() as unknown as Translate;
  const own = t as unknown as Translate;
  const photo = card.photo;
  const reason = photo ? (photo.rejection ?? photo.strictRejection) : null;

  return (
    <li className={`rounded-[22px] border p-4 ${newest ? "border-white/30 bg-white/10" : "border-white/12 bg-white/6"}`}>
      <p className="text-[11px] font-extrabold tracking-wide text-[#9fc0ae] uppercase">{t(`guide.phones.${card.phone}`)}</p>
      <h3 className="mt-0.5 leading-tight font-extrabold">{t(`guide.cards.${card.key}.title`)}</h3>

      {photo && (
        <dl className="mt-3 space-y-1.5 rounded-xl bg-black/20 p-3 text-sm">
          {photo.gate && (
            <div className="flex justify-between gap-3">
              <dt className="text-[#9fc0ae]">{t("guide.photo.what")}</dt>
              <dd className="font-bold tabular-nums">
                {`${root(`photoAi.gate.${photo.gate.label}`)} · ${Math.round(photo.gate.score * 100)}%`}
              </dd>
            </div>
          )}
          {photo.kind === "OPEN_FOOD" && photo.freshness && (
            <div className="flex justify-between gap-3">
              <dt className="text-[#9fc0ae]">{t("guide.photo.fresh")}</dt>
              <dd className="font-bold tabular-nums">
                {`${root(`enums.Freshness.${photo.freshness.label}`)} · ${Math.round(photo.freshness.score * 100)}%`}
              </dd>
            </div>
          )}
          <p className="text-xs text-[#9fc0ae]">{t("guide.photo.time", { ms: Math.round(photo.milliseconds) })}</p>
          {photo.urgencyBoost > 0 && <p className="text-xs text-amber">{t("guide.photo.urgency", { levels: photo.urgencyBoost })}</p>}
        </dl>
      )}

      <p className="mt-3 text-sm text-[#d5eadf]">
        {own(`guide.cards.${card.key}.what`, { reason: reason ? root(`errors.${reason}`) : "" })}
      </p>
      <div className="mt-3 rounded-xl bg-white/8 p-2.5 text-sm">
        <p className="text-xs font-extrabold text-amber">{t("otherLabel")}</p>
        <p className="text-[#d5eadf]">{t(`guide.cards.${card.key}.others`)}</p>
      </div>
    </li>
  );
}
