// What ✕ does with a game right now, by the same rules as the big button on Steam's own page of the game. Steam's `installed` alone does
// not tell: it speaks of any of your computers, and it can be set while the files are still being downloaded.
import type { DownloadState } from "../../downloads";
import type { Game } from "../../library";
import { remoteOf } from "./remote";

export type Ready =
  | { kind: "start" }
  | { kind: "stream" }
  | { kind: "install" }
  /** its files are not complete: `first` = it was never installed completely, else it is an update */
  | { kind: "download"; first: boolean }
  /** neither can be done now, and why */
  | { kind: "wait"; why: string };

// Steam's EDisplayStatus. Not listed: starting, running, synchronizing, ready, cloud saves with a problem (Steam asks about those itself).
const FIRST = new Set([7, 22, 23, 24, 38]); // downloading, paused, queued, required, failed
const UPDATE = new Set([6, 18, 19, 20, 39]); // the same for a game that was complete before
const INSTALL = new Set([9, 10]);
const WHY: Record<number, string> = {
  2: "The game is being deleted.", 3: "The game is being installed.", 5: "The files of the game are being checked.", 12: "The game is not available in your region.", 13: "The game is not released yet.", 14: "The game does not support this system.", 16: "The game is not released yet.",
  17: "The game is in use by its owner.", 21: "The game needs an update, but its updates are turned off.", 25: "The game is not downloaded completely, and its download is turned off.", 26: "The license is still pending.", 27: "The license has expired.", 29: "The game must be borrowed first.", 30: "There is no license for this game.", 31: "There is no license for this game.",
  32: "The game is not available.", 33: "The game cannot be started.", 36: "The game is being closed.", 37: "The game is in use by its owner.",
};
// (on another computer of yours; nothing can be done about it from here)
const AWAY = new Set([...FIRST, ...UPDATE, 2, 3, 5, 21, 25]);

/** What Steam knows at this moment; ThemeHub's list can be half a minute old. */
function live(g: Game): Game {
  let o: any; try { o = (globalThis as any).appStore?.GetAppOverviewByAppID?.(g.appid); } catch { /* the one ThemeHub has read */ }
  return o ? { ...g, overview: o } : g;
}
const clients = (g: Game): any[] => { try { return Array.from(g.overview?.per_client_data ?? []); } catch { return []; } };
const here = (g: Game): any => { try { return g.overview?.local_per_client_data ?? clients(g).find((c) => String(c?.clientid) === "0"); } catch { return undefined; } };
const statusOf = (data: any) => Number(data?.display_status) || 0;

/** `d`: the game in Steam's list of downloads. */
export function readyOf(game: Game, d?: DownloadState): Ready {
  const g = live(game), away = remoteOf(g);
  if (away) return AWAY.has(statusOf(clients(g).find((c) => String(c?.clientid) === away.id))) ? { kind: "wait", why: `The game is not ready on ${away.name}.` } : { kind: "stream" };
  if (g.shortcut) return { kind: "start" };
  const data = here(g), st = statusOf(data), installed = !!(data?.installed ?? g.overview?.installed ?? g.installed);
  if (FIRST.has(st) || UPDATE.has(st)) return { kind: "download", first: FIRST.has(st) };
  if (d && !d.completed && (d.failed || (!installed && !d.update))) return { kind: "download", first: !installed };
  if (WHY[st]) return { kind: "wait", why: WHY[st] };
  return !installed || INSTALL.has(st) ? { kind: "install" } : { kind: "start" };
}
/** The first line of the game's △ menu. */
export function readyLabel(r: Ready): string {
  return r.kind === "download" ? (r.first ? "Download" : "Update") : r.kind === "stream" ? "Stream" : r.kind === "install" ? "Install" : "Start";
}
/** All of its files are on this device (an update may be waiting). */
export const isComplete = (r: Ready) => r.kind !== "install" && !(r.kind === "download" && r.first);
