/**
 * Judge mode: what the three phones tell the judge page, and what the guide makes of it.
 * The phones post small messages (screens they open, what the models read in a photo);
 * the page turns them into explanations and a next step. Nothing here touches the server.
 */
import type { PhotoReport } from "./freshness-model";

export const bridgeSource = "wastenot-judge";

export type PhoneName = "seller" | "buyer" | "kitchen";
export const phoneNames: readonly PhoneName[] = ["seller", "buyer", "kitchen"];

export type Rejection = "photoNotFood" | "photoSpoiled" | null;

/** The part of a photo reading the guide explains. */
export type PhotoSummary = {
  kind: "OPEN_FOOD" | "PACKAGED" | "NOT_FOOD";
  gate: { label: string; score: number } | null;
  freshness: { label: string; score: number } | null;
  rejection: Rejection;
  strictRejection: Rejection;
  urgencyBoost: number;
  milliseconds: number;
};

/** What a phone sends up to the judge page. */
export type BridgeMessage =
  | { source: typeof bridgeSource; type: "nav"; path: string; prev: string | null }
  | { source: typeof bridgeSource; type: "photo"; photo: PhotoSummary };

const top = (scores: Record<string, number> | null) => {
  const best = scores ? Object.entries(scores).sort((a, b) => b[1] - a[1])[0] : undefined;
  return best ? { label: best[0], score: best[1] } : null;
};

export function summarizePhoto(report: PhotoReport): PhotoSummary {
  return {
    kind: report.kind,
    gate: top(report.gate),
    freshness: top(report.freshness),
    rejection: report.rejection,
    strictRejection: report.strictRejection,
    urgencyBoost: report.urgencyBoost,
    milliseconds: report.milliseconds,
  };
}

/** Called by a phone: passes what the models read in a photo up to the judge page, if there is one. */
export function sendPhotoToJudge(report: PhotoReport) {
  if (typeof window === "undefined" || window.parent === window) return;
  const target = window.location.ancestorOrigins?.[0] ?? "*";
  window.parent.postMessage({ source: bridgeSource, type: "photo", photo: summarizePhoto(report) } satisfies BridgeMessage, target);
}

export function isBridgeMessage(value: unknown): value is BridgeMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  if (message.source !== bridgeSource) return false;
  if (message.type === "nav") return typeof message.path === "string" && (message.prev === null || typeof message.prev === "string");
  return message.type === "photo" && typeof message.photo === "object" && message.photo !== null;
}

/** The phone a message came from: the first label of the host it was sent from (`seller.localhost`, or `seller.<domain>`). */
export function phoneOfOrigin(origin: string, domain: string | null = null): PhoneName | null {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const [label, ...rest] = url.hostname.split(".");
  const parent = rest.join(".");
  if (parent !== "localhost" && parent !== domain) return null;
  return phoneNames.find((phone) => phone === label) ?? null;
}

export type CardKey =
  | "photoOk"
  | "photoRefused"
  | "photoWarn"
  | "published"
  | "lotOpened"
  | "reserved"
  | "sellerReservation"
  | "done"
  | "impact"
  | "ai";

export type HintKey = "start" | "publish" | "retry" | "reserve" | "reserveNow" | "pay" | "confirm" | "impact" | "donate";

export type Hint = { key: HintKey; phone: PhoneName };
export const startHint: Hint = { key: "start", phone: "seller" };

export type Interpretation = { card: CardKey; hint: Hint; photo?: PhotoSummary };

/** What an event means for the guide, or null when it explains nothing. */
export function interpret(phone: PhoneName, message: BridgeMessage): Interpretation | null {
  if (message.type === "photo") {
    const { photo } = message;
    if (photo.rejection) return { card: "photoRefused", hint: { key: "retry", phone: "seller" }, photo };
    if (photo.strictRejection) return { card: "photoWarn", hint: { key: "publish", phone: "seller" }, photo };
    return { card: "photoOk", hint: { key: "publish", phone: "seller" }, photo };
  }

  const { path, prev } = message;
  const buying = phone !== "seller";

  if (phone === "seller" && (path === "/seller" || /^\/seller\/lots\/[^/]+$/.test(path)) && prev?.startsWith("/seller/new")) {
    return { card: "published", hint: { key: "reserve", phone: "buyer" } };
  }
  if (buying && /^\/buyer\/lots\/[^/]+$/.test(path)) return { card: "lotOpened", hint: { key: "reserveNow", phone } };
  if (/^\/reservations\/[^/]+$/.test(path)) {
    return buying
      ? { card: "reserved", hint: { key: "pay", phone } }
      : { card: "sellerReservation", hint: { key: "confirm", phone: "seller" } };
  }
  if (/^\/receipts\/[^/]+$/.test(path)) return { card: "done", hint: { key: "impact", phone: "kitchen" } };
  if (path === "/impact") return { card: "impact", hint: { key: "donate", phone: "kitchen" } };
  if (path === "/ia") return { card: "ai", hint: startHint };
  return null;
}
