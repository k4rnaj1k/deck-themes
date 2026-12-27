// Games that are not on this device but installed on another computer of yours that is on: Steam streams them from there. Its app
// overviews carry one entry per computer; "0" is the one it runs on. ThemeHub's own `installed` is true for these games, too.
import type { Game } from "../../library";
import { gameChoice } from "../../gameFilters";
import type { Settings } from "../../settings";

export interface Remote { id: string; name: string }
export function remoteOf(g: Game | undefined): Remote | null {
  let list: any[];
  try { list = Array.from(g?.overview?.per_client_data ?? []); } catch { return null; }
  const here = list.find((c) => String(c?.clientid) === "0");
  if (!g || here?.installed || (here && g.shortcut)) return null;
  const has = list.filter((c) => c && c !== here && c.clientid != null && c.installed), c = has.find((x) => x.clientid === g.overview.selected_clientid) ?? has[0];
  return c ? { id: String(c.clientid), name: String(c.client_name || "another device") } : null;
}
/** On this device (not only on another computer). */
export const isHere = (g: Game) => g.installed && !remoteOf(g);

const KEY = "dht-psp-streamable";
export const showsRemote = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const saveShowsRemote = (on: boolean) => { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "off"); } catch { /* until the next start */ } };
/** The Memory Stick's games with or without the streamable ones. Only the usual "installed games" list gets the missing ones added. */
export function withRemote(games: Game[], all: Game[], on: boolean, s: Settings): Game[] {
  if (!on) return games.filter((g) => !remoteOf(g));
  if (gameChoice(s, "home").source !== "installed") return games;
  const have = new Set(games.map((g) => g.appid)), more = all.filter((g) => !have.has(g.appid) && remoteOf(g));
  return more.length ? [...games, ...more] : games;
}

/** Steam's own "Stream": false when it is not a streamable game or this Steam cannot do it. */
export function streamGame(g: Game): boolean {
  const from = remoteOf(g), apps = (globalThis as any).SteamClient?.Apps;
  if (!from || typeof apps?.StreamGame !== "function") return false;
  try { apps.StreamGame(g.appid, from.id, -1); return true; } catch { return false; }
}
