// Steam's own install wizard, driven through the same calls its dialogs use.
import { fetchNoCors } from "@decky/api";
import type { Game } from "../../library";
import { plainTerms } from "./markup";

export const glob = () => globalThis as any, installs = () => glob().SteamClient?.Installs;
export const attempt = <T,>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } };

// ───────────── Steam's wizard ─────────────
export const S = { None: 0, Config: 7, Terms: 8, Complete: 14, Failed: 15, Canceled: 16 };
/** What this page has no counterpart for (product keys, discs, passwords): Steam's own dialog is shown then. */
export const THEIRS = new Set([4, 6, 10, 11, 12, 13]);
export interface Request { eInstallState: number; currentAppID: number; nDiskSpaceRequired: number; nDiskSpaceAvailable: number; iInstallFolder: number; iUnmountedFolder?: number; bCanChangeInstallFolder?: boolean; eAppError?: number }
export interface Terms { id: string; url: string; version: number }

/** Steam's dialog stays open below this page. When its licence dialog goes away it cancels the whole installation, unless its own button was
 *  used: while this page is in charge, only this page may cancel. */
let held: { api: any; own: boolean; original: any; mine: any; cancel: () => void; timer?: ReturnType<typeof setTimeout> } | null = null;
export function hold(): (() => void) | null {
  notLate();
  if (held) { clearTimeout(held.timer); return held.cancel; }
  const api = installs(), original = api?.CancelInstall;
  if (typeof original !== "function") return null;
  const mine = () => undefined;
  const own = Object.prototype.hasOwnProperty.call(api, "CancelInstall");
  try { api.CancelInstall = mine; } catch { /* checked below */ }
  if (api.CancelInstall !== mine) return null;
  held = { api, own, original, mine, cancel: () => { attempt(() => original.call(api)); } };
  return held.cancel;
}
export function release() {
  if (!held) return;
  const h = held; held = null; clearTimeout(h.timer);
  if (h.api.CancelInstall === h.mine) attempt(() => { if (h.own) h.api.CancelInstall = h.original; else delete h.api.CancelInstall; });
}
export const releaseLater = (ms: number) => { if (held) { clearTimeout(held.timer); held.timer = setTimeout(release, ms); } };

let notLate = () => {};
/** Left before Steam had answered: its wizard may still open a moment later, and is cancelled then. */
export function cancelLate(appid: number) {
  notLate();
  let t = setTimeout(() => notLate(), 20_000), first = true;
  const reg = attempt(() => installs().RegisterForShowInstallWizard((e: Request) => {
    if (!e?.eInstallState || e.eInstallState >= S.Complete || (e.currentAppID && e.currentAppID !== appid)) return;
    if (first) { first = false; clearTimeout(t); t = setTimeout(() => notLate(), 3000); } // (it may go on for a step or two)
    release(); attempt(() => installs().CancelInstall());
  }));
  notLate = () => { notLate = () => {}; clearTimeout(t); attempt(() => reg?.unregister?.()); };
}

/** Steam's games that are not on this device, in a Steam (and browser) that can do it; otherwise Steam's own way is taken. */
export function canInstall(g: Game): boolean {
  const i = installs();
  return !g.shortcut && ["OpenInstallWizard", "RegisterForShowInstallWizard", "ContinueInstall", "CancelInstall", "SetInstallFolder"].every((k) => typeof i?.[k] === "function")
    && typeof HTMLElement !== "undefined" && typeof (HTMLElement.prototype as any).showPopover === "function";
}

export async function readTerms(t: Terms): Promise<string> {
  const lang = String((await Promise.resolve(attempt(() => glob().SteamClient.Settings.GetCurrentLanguage())).catch(() => "")) || "english");
  const url = new URL(t.url.replace(/^http:/, "https:")); url.searchParams.append("eulaLang", lang); url.searchParams.append("json", "1");
  const get = async (f: (u: string, o: any) => Promise<Response>, o: any) => { const r = await f(url.href, o); if (!r.ok) throw new Error(`HTTP ${r.status}`); const text = plainTerms(String((await r.json())?.content ?? "")); if (!text) throw new Error("no text"); return text; };
  try { return await get((u, o) => fetch(u, o), { credentials: "include" }); } catch { return await get(fetchNoCors as any, { method: "GET" }); }
}
