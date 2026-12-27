// SteamGridDB as a source of game pictures: icons in the PSP's wide shape, backgrounds and logos made by its community.
// Off until the user turns it on with a key of their own (free, steamgriddb.com → Preferences → API). The key stays on this device; only
// app ids (or the names of non-Steam games) are sent. Pictures the user chose in Steam, or with the SteamGridDB plugin, still come first.
import { fetchNoCors } from "@decky/api";
import type { Game } from "../../library";
import { life } from "./life";

const ON = "dht-psp-sgdb", KEY = "dht-psp-sgdb-key", STORE = "dht-psp-sgdb-v1", MONTH = 30 * 86400_000;
const g = globalThis as any;
/** icon, background, logo; "" = SteamGridDB has none, undefined = not asked yet */
export interface GridArt { i?: string; h?: string; l?: string; id?: string; at: number }
const get = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const put = (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* lasts until Steam restarts */ } };
let store: Record<string, GridArt> = (() => { try { return JSON.parse(get(STORE) || "{}") ?? {}; } catch { return {}; } })();
let key = get(KEY), on = get(ON) === "on", refused = false, epoch = 0;
let heard: (ids: number[]) => void = () => {};
/** Told which games have new pictures. */
export const onGrid = (f: typeof heard) => { heard = f; };

export const validKey = (k: string) => /^[0-9a-f]{32}$/i.test(k.trim());
export const gridOn = () => on && !!key;
export const gridKeySet = () => !!key;
export const gridRefused = () => refused;
const all = () => { epoch++; queue.length = 0; const ids = [...known]; known.clear(); heard(ids); };
export function setGrid(v: boolean) { on = v; put(ON, v ? "on" : ""); all(); }
export function setGridKey(k: string) { key = k.trim().toLowerCase(); refused = false; put(KEY, key); all(); }
export const gridArt = (appid: number): GridArt | undefined => { const a = gridOn() ? store[appid] : undefined; return a && Date.now() - a.at < MONTH ? a : undefined; };
/** Nothing more will come for this game. */
export const gridDone = (appid: number, full: boolean) => { if (!gridOn() || refused) return true; const a = gridArt(appid); return !!a && a.i !== undefined && (!full || (a.h !== undefined && a.l !== undefined)); };

const fine = (u: unknown): string => { try { const x = new URL(String(u)); return x.protocol === "https:" && /^cdn\d*\.steamgriddb\.com$/.test(x.hostname) ? x.href : ""; } catch { return ""; } };
class Refused extends Error {}
/** SteamGridDB's answer; null = it has nothing (404). */
async function ask(path: string): Promise<any[] | null> {
  const r: Response = g.__testGrid ? await g.__testGrid(path, key) : await fetchNoCors(`https://www.steamgriddb.com/api/v2/${path}`, { method: "GET", headers: { Authorization: `Bearer ${key}` } } as any);
  if (r.status === 401 || r.status === 403) throw new Refused();
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(String(r.status));
  const v = await r.json();
  return v?.success && Array.isArray(v.data) ? v.data : null;
}
/** Whether SteamGridDB accepts the key (Half-Life 2 is the question). */
export async function tryKey(): Promise<"ok" | "refused" | "offline"> {
  try { await ask("grids/steam/220?dimensions=460x215&types=static&nsfw=false&humor=false&limit=1"); refused = false; return "ok"; } catch (e) { refused = e instanceof Refused; return refused ? "refused" : "offline"; }
}
const plain = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
async function place(game: Game, a: GridArt): Promise<string> {
  if (!game.shortcut) return `steam/${game.appid}`;
  if (a.id === undefined) { // a non-Steam game is found by its name, and only taken when the name is the same
    const hit = (await ask(`search/autocomplete/${encodeURIComponent(game.name.slice(0, 120))}`))?.find((x) => plain(String(x?.name ?? "")) === plain(game.name));
    a.id = Number(hit?.id) > 0 ? String(Number(hit.id)) : "";
  }
  return a.id ? `game/${a.id}` : "";
}
const SAFE = "types=static&nsfw=false&humor=false";
const first = (l: any[] | null, small: boolean) => { for (const x of l ?? []) { const u = (small && fine(x?.thumb)) || fine(x?.url); if (u) return u; } return ""; };

const queue: { game: Game; full: boolean }[] = [], known = new Set<number>(), tries = new Map<number, number>();
let running = 0, saving: ReturnType<typeof setTimeout> | undefined;
function save() { clearTimeout(saving); saving = setTimeout(() => put(STORE, JSON.stringify(store)), 1500); }
async function work() {
  running++;
  try {
    for (let job = queue.shift(); job && life.on && gridOn() && !refused; job = queue.shift()) {
      const { game, full } = job, now = epoch, a: GridArt = { ...(gridArt(game.appid) ?? { at: Date.now() }) };
      try {
        const at = await place(game, a);
        if (!at) a.i = a.h = a.l = "";
        if (a.i === undefined) a.i = first(await ask(`grids/${at}?dimensions=460x215,920x430&${SAFE}`), true); // the small copy: icons are small
        if (full && a.h === undefined) a.h = first(await ask(`heroes/${at}?dimensions=1920x620&${SAFE}`), false);
        if (full && a.l === undefined) a.l = first(await ask(`logos/${at}?${SAFE}`), true);
        if (now !== epoch) continue;
        store[game.appid] = a; save(); heard([game.appid]);
      } catch (e) {
        if (e instanceof Refused) { refused = true; queue.length = 0; const ids = [...known]; heard(ids); break; }
        tries.set(game.appid, Date.now()); // offline or busy: later again
      }
      await new Promise((r) => setTimeout(r, 120)); // unhurried: it is a free service
    }
  } finally { running--; }
}
/** Looks a game's pictures up, two games at a time. `full`: background and logo too (a game one rests on, which goes first). */
export function wantGrid(game: Game, full: boolean) {
  known.add(game.appid);
  if (gridDone(game.appid, full) || Date.now() - (tries.get(game.appid) ?? 0) < 60_000) return;
  const i = queue.findIndex((x) => x.game.appid === game.appid), had = i >= 0 ? queue.splice(i, 1)[0] : undefined;
  if (full) queue.unshift({ game, full }); else queue.push({ game, full: !!had?.full });
  if (running < 2) void work();
}
