// How many players have an achievement, and the sets a game's achievements are in (the game itself, each DLC). Steam's own list has neither
// any more: its pages ask this public service, too. Only the game's number is sent.
import type { Ach } from "../../activity";
import { resting, steamGet } from "./polite";

export interface Sets { /** by achievement: % of the players, and its set */ share: Map<string, number>; set: Map<string, number>; /** in Steam's order */ names: { id: number; name: string }[]; at: number }
const STORE = "dht-psp-sets-v1", KEEP = 40;
type Row = [string, number, number]; // achievement, share, set
const g = globalThis as any, FRESH = 3 * 86400_000;
/** The games whose trophies were opened stay on this device, so that they are not asked for every time. */
const saved: Record<string, { a: Row[]; n: Sets["names"]; at: number }> = (() => { try { return JSON.parse(localStorage.getItem(STORE) ?? "{}") ?? {}; } catch { return {}; } })();
const made = (v: { a: Row[]; n: Sets["names"]; at: number }): Sets => ({ share: new Map(v.a.filter((x) => x[1] >= 0).map((x) => [x[0], x[1]])), set: new Map(v.a.map((x) => [x[0], x[2]])), names: v.n, at: v.at });
function save(appid: number, v: (typeof saved)[string]) {
  saved[appid] = v;
  Object.keys(saved).sort((a, b) => saved[b].at - saved[a].at).slice(KEEP).forEach((k) => delete saved[k]);
  try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* asked for again next time */ }
}
const known: Map<number, Sets> = (g.__pspXmbSets ??= new Map()), jobs = new Map<number, Promise<void>>(), failed = new Map<number, number>();
const id = (s: unknown) => String(s ?? "").toLowerCase();

export const setsOf = (appid: number): Sets | undefined => { if (!known.has(appid) && saved[appid]) try { known.set(appid, made(saved[appid])); } catch { delete saved[appid]; } return known.get(appid); };
/** Nothing more will come for now. */
export const setsDone = (appid: number) => !!setsOf(appid) || resting() || Date.now() - (failed.get(appid) ?? 0) < 60_000 || (!g.appStore && !g.__testSets);
/** `later`: for the profile's counts, in the background. */
export function loadSets(appid: number, later = false): Promise<void> {
  const old = setsOf(appid);
  if (!(appid > 0) || (old && Date.now() - old.at < FRESH) || (!old && setsDone(appid)) || (!g.appStore && !g.__testSets)) return Promise.resolve();
  let job = jobs.get(appid);
  if (!job) {
    const url = `https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?appid=${appid}&language=english`;
    job = Promise.resolve(g.__testSets ? g.__testSets(appid) : steamGet(url, later)).then((v: any) => {
      const r = v?.response, list: any[] = Array.isArray(r?.achievements) ? r.achievements : [];
      const names = ((Array.isArray(r?.groups) ? r.groups : []) as any[]).filter((x) => x && !x.developeronly && x.ispublic !== false).map((x) => ({ id: Number(x.groupid) || 0, order: Number(x.groupid) ? Number(x.order) || 0 : -1, name: String(x.localized_name || (Number(x.groupid) ? `Set ${x.groupid}` : "Base Game")) })).sort((a, b) => a.order - b.order).map(({ id, name }) => ({ id, name }));
      const now = { a: list.map((a): Row => [id(a?.internal_name), Number(a?.player_percent_unlocked ?? -1), Number(a?.groupid) || 0]), n: names, at: Date.now() };
      if (!later) save(appid, now);
      known.delete(appid); known.set(appid, made(now)); if (known.size > 60) known.delete(known.keys().next().value!);
    }).catch(() => { failed.set(appid, Date.now()); }).finally(() => { jobs.delete(appid); });
    jobs.set(appid, job);
  }
  return job;
}
/** The same achievements with their shares. */
export function withShares(appid: number, list: Ach[]): Ach[] { const s = known.get(appid)?.share; return s?.size ? list.map((a) => { const p = s.get(id(a.id)); return p === undefined || p === a.percent ? a : { ...a, percent: p }; }) : list; }
/** The sets there is something to choose between. */
export function setsIn(appid: number, list: Ach[]): { id: number; name: string; has: (a: Ach) => boolean }[] {
  const s = known.get(appid); if (!s) return [];
  const of = (a: Ach) => s.set.get(id(a.id)) ?? 0, there = new Set(list.map(of)), names = s.names.filter((x) => there.has(x.id));
  return names.length > 1 ? names.map((x) => ({ id: x.id, name: x.name, has: (a: Ach) => of(a) === x.id })) : [];
}
