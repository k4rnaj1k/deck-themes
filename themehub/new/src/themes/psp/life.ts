// Keeps the PSP home light over a long time: its background jobs end with it, and a library in which nothing changed stays the same one.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Game, Library } from "../../library";
import { remoteOf } from "./remote";

/** Off while no PSP home is on the screen (a game runs, another page): ThemeHub loads this theme anew every time, so a job that went on
 *  would run beside the next one's. What was not looked up is asked for again. */
export const life = { on: true };
export function useLife() { useEffect(() => { life.on = true; return () => { life.on = false; }; }, []); }

const mark = (g: Game) => {
  const a = g.overview, here = a?.local_per_client_data;
  return `${g.appid}|${g.name}|${g.installed}|${g.lastPlayed}|${g.playtime}|${g.art?.landscape?.[0]}|${g.art?.hero?.[0]}|${here?.display_status}|${a?.size_on_disk}|${a?.rt_last_time_played_or_installed}|${remoteOf(g)?.name ?? ""}`;
};
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const marks = (l: Library) => [...l.games.map((g) => g.appid + ""), "/", ...l.all.map(mark), "/", ...l.apps.map(mark), "/", ...l.collections.flatMap((c) => [c.id, c.name, ...c.games.map((g) => g.appid + "")]), l.error ?? ""];
/** ThemeHub reads the library again every 30 seconds and hands over new lists each time: they only count when something in them is new. */
export function useSteadyLibrary(lib: Library): Library {
  const kept = useRef<{ from: Library; lib: Library; marks: string[] } | null>(null);
  if (kept.current?.from === lib) return kept.current.lib;
  const now = marks(lib), old = kept.current;
  kept.current = old && same(old.marks, now) ? { ...old, from: lib } : { from: lib, lib, marks: now };
  return kept.current.lib;
}

/** Whether Steam has it installed at this moment (on any computer of yours, as ThemeHub counts it). */
export function installedNow(g: Game): boolean {
  if (g.shortcut) return g.installed;
  let o: any; try { o = (globalThis as any).appStore?.GetAppOverviewByAppID?.(g.appid); } catch { /* the one ThemeHub has read */ }
  o ??= g.overview;
  const v = o?.installed ?? o?.local_per_client_data?.installed;
  return v == null ? g.installed : !!v;
}
/** Non-Steam games that were deleted here: Steam forgets them altogether, but ThemeHub's list still has them for a while. */
export const taken: Set<number> = ((globalThis as any).__pspXmbTaken ??= new Set<number>());
function withoutTaken(l: Library): Library {
  if (!taken.size || !l.all.some((g) => taken.has(g.appid))) return l;
  const of = (x: Game[]) => x.filter((g) => !taken.has(g.appid));
  return { ...l, games: of(l.games), apps: of(l.apps), all: of(l.all), byId: new Map([...l.byId].filter(([id]) => !taken.has(id))), collections: l.collections.map((c) => ({ ...c, games: of(c.games) })).filter((c) => c.games.length) };
}
const others = (l: Library) => l.all.filter((g) => installedNow(g) !== g.installed);
const state = (l: Library) => `${others(l).map((g) => g.appid).join()}/${[...taken].join()}`;
/** Installing and deleting show within seconds, not when ThemeHub reads the library the next time. The games themselves are never changed:
 *  other lists hold on to them. `installedOnly`: the list of the home has just the installed ones. */
export function useInstalledNow(lib0: Library, installedOnly: boolean): [Library, () => void] {
  const [n, tick] = useState(0), seen = useRef("");
  const out = useMemo(() => {
    seen.current = state(lib0);
    const lib = withoutTaken(lib0), off = others(lib);
    if (!off.length) return lib;
    const now = new Map(off.map((g) => [g.appid, { ...g, installed: !g.installed }])), of = (l: Game[]) => l.map((g) => now.get(g.appid) ?? g);
    const games = of(lib.games), have = new Set(games.map((g) => g.appid));
    return { ...lib, all: of(lib.all), byId: new Map([...lib.byId].map(([id, g]) => [id, now.get(id) ?? g])), collections: lib.collections.map((c) => ({ ...c, games: of(c.games) })),
      games: installedOnly ? [...games.filter((g) => g.installed), ...[...now.values()].filter((g) => g.installed && !have.has(g.appid))] : games };
  }, [lib0, n, installedOnly]);
  const latest = useRef(lib0); latest.current = lib0;
  const look = () => { if (state(latest.current) !== seen.current) tick((x) => x + 1); };
  useEffect(() => { const t = setInterval(look, 3000); return () => clearInterval(t); }, []);
  return [out, look];
}
