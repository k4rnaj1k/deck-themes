// Other Decky plugins in the menu: one that brings a page of its own gets a row under the PlayStation Store, and its downloads are
// listed with Steam's. They share this window, so a plugin only puts itself into the map and says so with an event:
//   (globalThis.__pspXmbPartners ??= new Map()).set("my-plugin", partner); dispatchEvent(new Event("psp-xmb-partners"));
// The event is sent again whenever one of its downloads has changed.
import { useEffect, useState } from "react";
import { fmtBytes, fmtLeft } from "../../downloads";

export interface PartnerDownload {
  id: string;
  name: string;
  state: "active" | "waiting" | "done" | "failed" | "cancelled";
  step?: string; // what is being done, "Copying to the Deck"
  error?: string;
  progress: number; // 0…1
  bytes?: number;
  total?: number;
  rate?: number; // bytes per second
  secondsLeft?: number;
  images?: string[]; // the first one that loads is shown
  elsewhere?: boolean; // another machine is at it: the menu does not turn its busy sign for that
}
/** Said under "Are you sure you want to delete this game?". `run` is called once Steam has let go of the game; it answers with what went wrong. */
export interface Deletion { text: string; run?: () => Promise<string> }
export interface Partner {
  label: string;
  sub?: string;
  open: () => void;
  downloads?: () => PartnerDownload[];
  openDownloads?: () => void;
  /** Both answer with what went wrong, "" when nothing did. */
  cancel?: (id: string) => Promise<string>;
  retry?: (id: string) => Promise<string>;
  /** For a non-Steam game that is about to be deleted: what the plugin does with its files; null when it is not one of its games. */
  onDelete?: (appid: number) => Promise<Deletion | null>;
}
export interface Fetched extends PartnerDownload { key: string; from: Partner }

const EVENT = "psp-xmb-partners";
const map = (): Map<string, Partner> => ((globalThis as any).__pspXmbPartners ??= new Map());
const text = (v: unknown) => (typeof v === "string" ? v : ""), num = (v: unknown) => (Number.isFinite(v) ? Math.max(0, v as number) : 0);
const STATES = ["active", "waiting", "done", "failed", "cancelled"];

/** What the plugins say, made safe to draw: a mistake of theirs must not take the menu with it. */
function read(): { partners: [string, Partner][]; downloads: Fetched[] } {
  const partners: [string, Partner][] = [], downloads: Fetched[] = [];
  try {
    for (const [id, p] of map()) {
      if (!text(p?.label) || typeof p.open !== "function") continue;
      partners.push([id, p]);
      try {
        for (const d of p.downloads?.() ?? []) if (d && text(d.id) && STATES.includes(d.state))
          downloads.push({ id: d.id, key: `${id}/${d.id}`, from: p, name: text(d.name) || "Unknown", state: d.state, step: text(d.step), error: text(d.error), progress: Math.min(1, num(d.progress)), bytes: num(d.bytes), total: num(d.total), rate: num(d.rate), secondsLeft: num(d.secondsLeft), elsewhere: d.elsewhere === true, images: (Array.isArray(d.images) ? d.images : []).filter((x) => /^https:\/\//.test(text(x))) });
      } catch (e) { console.error("[psp-xmb] downloads of", id, e); }
    }
  } catch (e) { console.error("[psp-xmb] partners", e); }
  const rank = (d: Fetched) => STATES.indexOf(d.state === "failed" ? "waiting" : d.state);
  return { partners, downloads: downloads.sort((a, b) => rank(a) - rank(b)) };
}
const NONE: ReturnType<typeof read> = { partners: [], downloads: [] };
export function usePartners(on: boolean) {
  const [now, set] = useState(() => (on ? read() : NONE));
  useEffect(() => {
    if (!on) { set(NONE); return; }
    const again = () => set(read());
    again();
    globalThis.addEventListener?.(EVENT, again);
    return () => globalThis.removeEventListener?.(EVENT, again);
  }, [on]);
  return now;
}

/** The first plugin that knows the game answers; one that takes too long is not waited for, and then deletes nothing. */
export async function deletionOf(appid: number): Promise<Deletion | null> {
  const ask = async (p: Partner) => { try { const d = await p?.onDelete?.(appid); return d && text(d.text) ? { text: d.text, run: typeof d.run === "function" ? d.run : undefined } : null; } catch (e) { console.error("[psp-xmb] deletion", e); return null; } };
  const late = new Promise<null>((r) => setTimeout(() => r(null), 5000));
  return Promise.race([late, Promise.all([...map().values()].map(ask)).then((all) => all.find(Boolean) ?? null)]);
}

/** Listed while there is something to wait for or to decide; Steam's finished ones are not listed either. */
export const isListed = (d: Fetched) => d.state === "active" || d.state === "waiting" || d.state === "failed";
export function partnerLine(d: Fetched): string {
  const pct = d.progress > 0 ? `${Math.floor(d.progress * 100)}%` : "";
  if (d.state === "failed") return d.error || "The download has stopped.";
  return [`${d.step || (d.state === "active" ? "Downloading" : "Waiting")}${d.state === "active" ? "…" : ""} ${pct}`.trim(), d.rate ? `${fmtBytes(d.rate)}/s` : "", fmtLeft(d.secondsLeft ?? 0)].filter(Boolean).join(" · ");
}
/** What the menu announces: what has begun, ended or stopped since `before` (null: the first look, which announces nothing). */
export function partnerNews(before: Map<string, string> | null, now: Fetched[]): string {
  if (!before) return "";
  for (const d of now) {
    const was = before.get(d.key);
    if (was === d.state) continue;
    if (d.state === "failed") return `${d.name}: ${d.error || "The download has stopped."}`;
    if (d.state === "done" && was) return `Download complete: ${d.name}`;
    if (!was && isListed(d)) return `Downloading: ${d.name}`;
  }
  return "";
}
