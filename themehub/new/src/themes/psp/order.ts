// The PSP lists the games of a Memory Stick by when they were put there, newest first; playing one does not move it.
// Steam keeps no installation date: what it calls "last played or installed" moves with every start. So the day is noted down when a game
// arrives. For games that were here before, the oldest thing in the game's own folder tells it (read through Decky's file list: names
// and dates only); until that is known, the day they joined the library stands in.
// Steam knows nothing about when a non-Steam game was added, only when it was last played. Those that come while the theme is there get their
// day, too; for the others, the files of the program (an emulator, often) tell it, and without any they count as the oldest.
// A game that is only gone for a while (an SD card that is out, or read a moment after Steam starts) keeps its day when it is back.
import type { Game } from "../../library";
import type { SortMode } from "../../settings";
import { isHere } from "./remote";
const KEY = "dht-psp-installed", FOUND = "dht-psp-installed-found-2", GONE = "dht-psp-installed-gone", OWN = "dht-psp-installed-own";
export type Times = Record<string, number>;
const load = (key: string): Times | null => { try { const v = JSON.parse(localStorage.getItem(key) ?? "null"); return v && typeof v === "object" ? v : null; } catch { return null; } };
const save = (key: string, v: Times) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* kept until Steam restarts */ } };
let kept: Times | null = null;
const first = load("dht-psp-installed-found") ?? {}; // up to 1.8.7; it also holds days on which a game had only come back
const found: Times = load(FOUND) ?? {}, gone: Times = load(GONE) ?? {}; // gone: 1 = not here at the moment, 2 = deleted from the menu
const own: Times = load(OWN) ?? {}, OLDEST = 1; // non-Steam games; 0 = not looked up yet
const tried = new Set<number>(), back = new Set<number>(); // folders looked up; games that were gone for a while
const keep = () => save(FOUND, found);

/** The user has deleted it: installed again, it is a new game. */
export function noteDeleted(appid: number) { gone[appid] = 2; save(GONE, gone); if (appid in own) { delete own[appid]; save(OWN, own); } }

/** Notes when each game on this device arrived. `games`: the whole library, whatever the lists show. `fetched`: Steam has downloaded it just now (not an update of it). */
export function noteInstalled(games: Iterable<Game>, now = Math.floor(Date.now() / 1000), fetched: (appid: number) => boolean = () => false): Times {
  const saved = load(KEY) ?? kept, times: Times = { ...saved };
  let changed = false, dates = false, away = false, added = false;
  const others = Object.keys(own).length > 0; // the first time, all of them are there: none is new
  for (const g of games) {
    const id = g.appid, here = isHere(g), a = g.overview ?? {}, bought = Number(a.rt_purchased_time) || 0;
    if (g.shortcut) { if (own[id] === undefined) { own[id] = others ? now : 0; added = true; } if (times[id] !== own[id]) { times[id] = own[id]; changed = true; } continue; }
    if (!here) {
      if (id in times && !gone[id]) { gone[id] = 1; away = true; }
      if (!g.installed) continue;
    }
    const before = times[id];
    if (here && saved && (gone[id] || before === undefined) && (gone[id] === 2 || fetched(id))) { times[id] = found[id] = now; dates = true; }
    else if (here && gone[id]) { tried.delete(id); back.add(id); } // back again: its folder tells whether it is the same or was installed anew
    if (here && gone[id]) { delete gone[id]; away = true; }
    times[id] = (here && found[id]) || times[id] || Number(a.rt_last_time_played_or_installed) * Number(!(Number(a.rt_last_time_played) || Number(a.rt_last_time_locally_played))) || bought || (saved && here ? now : Number(a.rt_last_time_played) || 0);
    if (times[id] !== before) changed = true;
  }
  kept = times;
  if (changed) save(KEY, times);
  if (dates) keep();
  if (added) save(OWN, own);
  if (away) save(GONE, gone);
  return times;
}

// ───────────── the date of the game's folder ─────────────
const g_ = globalThis as any;
async function detailsOf(appid: number, there: (d: any) => unknown): Promise<any> {
  const ds = g_.appDetailsStore, get = () => ds?.GetAppDetails?.(appid);
  if (!there(get())) { await ds?.RequestAppDetails?.(appid); for (let i = 0; i < 10 && !there(get()); i++) await new Promise((r) => setTimeout(r, 100)); }
  return get();
}
async function folderOf(appid: number): Promise<string> {
  const p = String((await detailsOf(appid, (d) => d?.strInstallFolder))?.strInstallFolder ?? "");
  return /[\\/]steamapps[\\/]common[\\/][^\\/]+/i.test(p) && !p.includes("..") ? p : "";
}
type Entry = { name?: string; created?: number };
const real = (n: unknown) => { const t = Number(n); return t > 1_000_000_000 && t < Date.now() / 1000 + 86400 ? t : Infinity; };
async function filesIn(dir: string | null): Promise<{ at: string; files: Entry[] }> {
  const r = await g_.DeckyBackend.call("utilities/filepicker_ls", dir, true, true, [], true, "created_asc", null, 1, 1000);
  return { at: String(r?.realpath ?? ""), files: r?.files ?? [] };
}
const oldest = (files: Entry[]) => Math.min(Infinity, ...files.map((f) => real(f?.created)));
const COMMON = /^(home|deck|desktop|downloads|documents|applications|games|s?bin|opt|usr|mnt|media)$/i; // folders of many programs: only the file itself counts
/** When the program behind a non-Steam game came here: the oldest thing in its folder, in its Flatpak data or, for EmuDeck's emulators
 *  (whose start files are written anew with every update), in EmuDeck's folder. */
async function programDate(g: Game): Promise<number> {
  const d = await detailsOf(g.appid, (x) => x?.strShortcutExe), exe = String(d?.strShortcutExe ?? "").trim(), all = `${exe} ${d?.strLaunchOptions ?? ""}`;
  if (!exe) return 0;
  const path = (/^"([^"]+)"/.exec(exe)?.[1] ?? exe).replace(/\\/g, "/"), cut = path.lastIndexOf("/"), dir = path.slice(0, cut), name = path.slice(cut + 1), emu = /(?:^|["\s=])(\/[^"]*?\/Emulation)\//.exec(all)?.[1], flat = /\bflatpak\b/.test(all) ? /\brun\b.*?\s"?([a-z][\w-]*(?:\.[\w-]+){2,})/i.exec(all)?.[1] : undefined;
  const look = async (from: string, just?: string) => { if (from.includes("..")) return Infinity; try { const { files } = await filesIn(from); return oldest(just ? files.filter((f) => f.name === just) : files); } catch { return Infinity; } };
  let day = Infinity;
  if (emu) day = Math.min(await look(emu), await look(`${emu}/tools`));
  if (flat) { const home = await filesIn(null).then((r) => r.at, () => ""); day = Math.min(day, await look(`${home || "/home/deck"}/.var/app/${flat}`), await look(`/var/lib/flatpak/app/${flat}`)); }
  else if (cut > 0 && !/^\/(usr|bin|opt)\//.test(path)) day = Math.min(day, await look(dir, COMMON.test(dir.slice(dir.lastIndexOf("/") + 1)) || /^\w:$/.test(dir) || /^\/(home|run\/media)\/[^/]+$/.test(dir) ? name : undefined));
  if (day === Infinity) return OLDEST;
  return Math.floor(Math.min(day, real(g.overview?.rt_last_time_played), real(g.overview?.rt_custom_image_mtime)));
}

/** Looks the dates of the installed games up, one after another; `changed` runs once for all that were found. */
export function findDates(games: Iterable<Game>, changed: () => void): () => void {
  let on = true, news = false;
  const list = [...games].filter((g) => (g.shortcut ? !own[g.appid] : isHere(g) && (!found[g.appid] || back.has(g.appid))) && !tried.has(g.appid));
  if (!list.length || typeof g_.DeckyBackend?.call !== "function") return () => {};
  void (async () => {
    for (const g of list) {
      if (!on) break;
      tried.add(g.appid);
      try {
        if (g.shortcut) { const day = await programDate(g); if (day) { own[g.appid] = day; save(OWN, own); news = true; } continue; }
        const dir = await folderOf(g.appid);
        if (!dir) continue;
        const date = oldest((await filesIn(dir)).files);
        if (date < Infinity) { const day = Math.max(back.has(g.appid) ? found[g.appid] ?? 0 : 0, Math.floor(Math.min(first[g.appid] || Infinity, date))); if (found[g.appid] !== day) { found[g.appid] = day; keep(); news = true; } }
        back.delete(g.appid);
      } catch { /* another Decky version: the other dates stay */ }
      await new Promise((r) => setTimeout(r, 40));
    }
    if (news) changed(); // (also after the home was left: the next one reads what was found)
  })();
  return () => { on = false; };
}

/** Newest first; games that are not installed follow, in the order they were given. */
export const byInstalled = (games: Game[], times: Times, turned = false) => [...games].sort((x, y) => Number(y.installed) - Number(x.installed) || (x.installed ? ((times[y.appid] ?? 0) - (times[x.appid] ?? 0)) * (turned ? -1 : 1) || (x.name ?? "").localeCompare(y.name ?? "") : 0));

// ───────────── the user's choice ─────────────
export const ORDERS = [["installed", "Date Installed"], ["played", "Last Played"], ["name", "Name"], ["time", "Play Time"]] as const;
export type Order = (typeof ORDERS)[number][0];
/** The two directions of each order, the usual one first. */
export const DIRECTIONS: Record<Order, [string, string]> = { installed: ["Newest First", "Oldest First"], played: ["Newest First", "Oldest First"], name: ["A to Z", "Z to A"], time: ["Most First", "Least First"] };
const CHOICE = "dht-psp-sort", TURNED = "dht-psp-sort-turned";
/** The chosen order; without a choice, ThemeHub's own sort setting, whose usual "recent" is the console's order by installation. */
export function gameOrder(sort: SortMode): Order {
  let v: string | null = null;
  try { v = localStorage.getItem(CHOICE); } catch { /* the usual order */ }
  return ORDERS.find(([id]) => id === v)?.[0] ?? (sort === "alpha" ? "name" : sort === "playtime" ? "time" : "installed");
}
export const orderTurned = () => { try { return localStorage.getItem(TURNED) === "on"; } catch { return false; } };
export const saveOrder = (o: Order, turned = false) => { try { localStorage.setItem(CHOICE, o); if (turned) localStorage.setItem(TURNED, "on"); else localStorage.removeItem(TURNED); } catch { /* until the home is drawn again */ } };
const WALL = "dht-psp-library-sort";
/** The library page's own order: by name, unless chosen otherwise. */
export const libraryOrder = (): { order: Order; turned: boolean } => { try { const v = JSON.parse(localStorage.getItem(WALL) ?? "null"); if (ORDERS.some(([id]) => id === v?.order)) return { order: v.order, turned: !!v.turned }; } catch { /* by name */ } return { order: "name", turned: false }; };
export const saveLibraryOrder = (order: Order, turned: boolean) => { try { localStorage.setItem(WALL, JSON.stringify({ order, turned })); } catch { /* until the home is drawn again */ } };
const recent = (a: Game, b: Game) => b.lastPlayed - a.lastPlayed || a.name.localeCompare(b.name);
export function inOrder(games: Game[], o: Order, times: Times | null, turned = false): Game[] {
  if (o === "installed") return times ? byInstalled(games, times, turned) : games;
  const list = [...games].sort(o === "name" ? (a, b) => a.name.localeCompare(b.name) : o === "time" ? (a, b) => b.playtime - a.playtime || recent(a, b) : recent);
  return turned ? list.reverse() : list;
}

// ───────────── jumping through a list ─────────────
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], HOURS = [100, 50, 20, 10, 5, 1];
const month = (t: number) => { if (!t || t <= OLDEST) return "Earlier"; const d = new Date(t * 1000); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
/** What a game stands under in this order: its first letter, the month it was installed or played in, or its hours. */
export function groupOf(g: Game, o: Order, times: Times | null): string {
  if (o === "installed") return g.installed ? month(times?.[g.appid] ?? 0) : "Not Installed";
  if (o === "played") return g.lastPlayed ? month(g.lastPlayed) : "Never";
  if (o === "time") { const h = g.playtime / 60, n = HOURS.find((x) => h >= x); return n ? `${n}+ h` : g.playtime ? "< 1 h" : "None"; }
  const c = (g.name ?? "").trim().normalize("NFKD").charAt(0).toUpperCase();
  return /\p{L}/u.test(c) ? c : "#";
}
export const groupsOf = (games: Game[], o: Order, times: Times | null) => games.map((g) => groupOf(g, o, times));
/** Where L1 / R1 leads: the start of this group (or of the one before, when one is already there) or of the next; -1 = nowhere. */
export function stepGroup(groups: string[], at: number, d: number): number {
  if (d > 0) { for (let i = at + 1; i < groups.length; i++) if (groups[i] !== groups[at]) return i; return -1; }
  let i = at;
  while (i > 0 && groups[i - 1] === groups[at]) i--;
  if (i < at) return i;
  if (!i) return -1;
  for (i--; i > 0 && groups[i - 1] === groups[i];) i--;
  return i;
}
