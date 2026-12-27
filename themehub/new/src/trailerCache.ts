// Keeps the short, small trailers that play inside game icons on the device, so that they start at once and are downloaded only once.
// A quiet background job fetches their beginnings ahead of time; the rest comes while one watches and is the first to go when space runs out: one small piece after another, with pauses, only while the home is on the screen.
import type { Game } from "./library";

const STORE = "dht-trailers-v1", INDEX = "dht-trailer-index-v1", INFO = "dht-trailer-info-v1";
/** What it may take on the device, in MB; the background job fills two thirds of it. */
export const CACHE_LIMITS = [100, 300, 500, 1000];
const DAY = 86400_000;
const g = globalThis as any;
interface Entry { size: number; rest?: number /* of `size`: what comes after the beginning */; used: number; full?: boolean; none?: number }
const read = <T,>(k: string): Record<string, T> => { try { return JSON.parse(localStorage.getItem(k) ?? "{}") ?? {}; } catch { return {}; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full: only the speed is lost */ } };
let index = read<Entry>(INDEX);
const infos = read<{ at: number; v: unknown }>(INFO);
const name = (appid: number, url: string, rest = false) => `https://dht.invalid/${appid}/${rest ? "rest/" : ""}${encodeURIComponent(url.replace(/\?.*$/, ""))}`;
const box = () => (typeof caches === "undefined" ? Promise.reject(new Error("no storage")) : caches.open(STORE));
export const trailerCacheOn = () => { try { return localStorage.getItem("dht-trailer-cache") !== "off"; } catch { return false; } };
export function setTrailerCache(on: boolean) {
  try { if (on) localStorage.removeItem("dht-trailer-cache"); else localStorage.setItem("dht-trailer-cache", "off"); } catch { /* stays as it is */ }
  if (!on) clearTrailerCache();
}
export function clearTrailerCache() { index = {}; write(INDEX, index); if (typeof caches !== "undefined") void caches.delete(STORE).catch(() => {}); }
const saved = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* stays as it is */ } };
export const trailersAhead = () => saved("dht-trailer-ahead") !== "off";
export const setTrailersAhead = (on: boolean) => save("dht-trailer-ahead", on ? null : "off");
export const trailerLimit = () => { const n = Number(saved("dht-trailer-limit")); return CACHE_LIMITS.includes(n) ? n : 300; };
/** A smaller limit takes effect at once: what was not seen for the longest time goes. */
export function setTrailerLimit(mb: number): Promise<void> { save("dht-trailer-limit", mb === 300 ? null : String(mb)); return room(-1).then(() => write(INDEX, index)).catch(() => {}); }
export const trailerCacheSize = () => Object.values(index).reduce((n, e) => n + (e.size || 0), 0);

/** What Steam said about a game's trailer (its address, or that there is none), remembered for a while. */
export function trailerInfo<T>(appid: number): T | null | undefined {
  const i = infos[appid];
  return i && Date.now() - i.at < (i.v ? 30 : 7) * DAY ? (i.v as T | null) : undefined;
}
export function rememberTrailer(appid: number, v: unknown) { infos[appid] = { at: Date.now(), v }; write(INFO, infos); }

async function room(keep: number) {
  while (trailerCacheSize() > trailerLimit() * 1e6) { // the one not seen for the longest time goes first, and beginnings only when nothing else is left
    const others = Object.entries(index).filter(([k, e]) => +k !== keep && e.size).sort((a, b) => a[1].used - b[1].used);
    const long = others.find(([, e]) => e.rest), old = long ?? others[0];
    if (!old) return;
    const c = await box();
    for (const r of await c.keys()) if (r.url.startsWith(`https://dht.invalid/${old[0]}/${long ? "rest/" : ""}`)) await c.delete(r);
    if (long) { long[1].size -= long[1].rest!; delete long[1].rest; }
    else delete index[old[0]];
  }
}
/** Written down once a minute at most: the theme is loaded anew on every return to the home. */
function used(appid: number) {
  const e = index[appid], now = Date.now();
  if (e && now - e.used > 60_000) { e.used = now; write(INDEX, index); }
}
/** A piece of a trailer: from the device, otherwise from Steam (and then kept). `rest`: it comes after the beginning. */
export async function cachedPiece(appid: number, url: string, get: (url: string) => Promise<ArrayBuffer>, rest = false): Promise<ArrayBuffer> {
  if (!trailerCacheOn()) return get(url);
  const key = name(appid, url, rest);
  try {
    const hit = await (await box()).match(key);
    if (hit) { used(appid); return await hit.arrayBuffer(); }
  } catch { return get(url); }
  const data = await get(url);
  if (!trailerCacheOn()) return data;
  try {
    await (await box()).put(key, new Response(data.slice(0)));
    const e = (index[appid] ??= { size: 0, used: 0 });
    e.size += data.byteLength; if (rest) e.rest = (e.rest ?? 0) + data.byteLength;
    e.used = Date.now();
    await room(appid);
    write(INDEX, index);
  } catch { /* no space left on the device: play it anyway */ }
  return data;
}

let foreground = 0; // when a trailer last needed the connection itself
export const trailerWanted = () => { foreground = Date.now(); };
const speed = () => (g.__testTrailerPace ?? 1) as number;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms * speed()));
/**
 * The background job. `pieces` lists a game's addresses (it asks Steam for them, at most once every 20 seconds: a small part of what
 * the store allows). Returns the function that stops it.
 */
export function startTrailerJob(games: Game[], free: () => boolean, pieces: (appid: number) => Promise<string[] | null>, get: (url: string) => Promise<ArrayBuffer>): () => void {
  let on = true;
  const calm = async () => { while (on && (!free() || !trailerCacheOn() || !trailersAhead() || Date.now() - foreground < 8000 * speed())) await wait(5000); return on; };
  void (async () => {
    await wait(20_000); // the home comes first
    const line = games.filter((x) => !x.shortcut).sort((a, b) => Number(b.installed) - Number(a.installed) || b.lastPlayed - a.lastPlayed).slice(0, Math.max(100, Math.round(trailerLimit() / 3)));
    let errors = 0;
    for (const game of line) {
      const known = index[game.appid];
      if (known?.full || (known?.none && Date.now() - known.none < 7 * DAY)) continue;
      if (trailerCacheSize() > trailerLimit() * 1e6 * 2 / 3 || !(await calm())) return;
      try {
        const urls = await pieces(game.appid);
        if (!urls) { index[game.appid] = { size: 0, used: 0, none: Date.now() }; write(INDEX, index); }
        else {
          for (const u of urls) { if (!(await calm())) return; await cachedPiece(game.appid, u, get); await wait(1500); }
          if (index[game.appid]) { index[game.appid].full = true; write(INDEX, index); }
        }
        errors = 0;
      } catch {
        // Steam (or the connection) wants a break: a longer one each time, then no more until the home opens again
        if (++errors > 4) return;
        await wait(5 * 60_000 * 2 ** (errors - 1));
      }
      await wait(20_000);
      if (!on) return;
    }
  })().catch(() => {});
  return () => { on = false; };
}
