// Game → Library: every game as a wall of covers, for libraries that are too long to scroll through. One flow from top to bottom: a way to
// look at it (All Games, Installed, a collection …), then the covers; from there on by letter (L1 / R1, or the strip at the right edge) or
// with a search inside of what was chosen. The PSP has no such page: its look follows the console's lists, in 480 × 272 units.
import { CSSProperties, memo, MutableRefObject, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GameArt } from "../../common";
import type { Game, Library } from "../../library";
import { fmtPlaytime } from "../../library";
import { getSettings } from "../../settings";
import { playSound } from "../../steam";
import { opensKeyboardOnTap, showSteamKeyboard } from "../../steamKeyboard";
import { finished } from "./profile";
import { groupsOf, inOrder, Order, stepGroup, Times } from "./order";
import { isHere, remoteOf } from "./remote";
import { ChoiceGlow, cut, FADE_IN, FadeIn, KeyHint, pspText } from "./ui";

// ───────────── what is kept while Steam runs (the theme is loaded anew after every game) ─────────────
type Zone = "find" | "filter" | "wall" | "strip";
interface Kept { open: boolean; filter: string; at: Record<string, number>; zone: Zone; query: string; finding: boolean }
const kept: Kept = ((globalThis as any).__pspXmbLibrary ??= { open: false, filter: "all", at: {}, zone: "filter", query: "", finding: false });
export const libraryOpen = () => kept.open;
export const keepLibraryOpen = (open: boolean) => { kept.open = open; };
/** Pressed in the menu: it begins with the filters, on the one used last. */
export const startLibrary = () => { Object.assign(kept, { open: true, zone: "filter", query: "", finding: false }); };

const RECENT = "dht-psp-searches";
const recentSearches = (): string[] => { try { const v = JSON.parse(localStorage.getItem(RECENT) ?? "[]"); return Array.isArray(v) ? v.map(String).slice(0, 6) : []; } catch { return []; } };
const noteSearch = (q: string) => { const v = q.trim(); if (v) try { localStorage.setItem(RECENT, JSON.stringify([v, ...recentSearches().filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6))); } catch { /* not remembered */ } };
const plain = (x: string) => x.normalize("NFKD").replace(/[\u0300-\u036f™®©]/g, "").toLowerCase();
/** Every word of `query` somewhere in the name; names that begin with it come first. */
export function search(games: Game[], query: string): Game[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return games;
  const found = games.filter((g) => { const n = plain(g.name); return words.every((w) => n.includes(w)); }), q = words.join(" "), first = (g: Game) => plain(g.name).startsWith(q);
  return [...found.filter(first), ...found.filter((g) => !first(g))];
}

export interface Filter { id: string; label: string; games: Game[] }
/** The ways to look at the library; those without a game are left out. */
export function filtersOf(lib: Library): Filter[] {
  const all = lib.all, list: Filter[] = [
    { id: "all", label: "All Games", games: all }, { id: "in", label: "Installed", games: all.filter(isHere) }, { id: "un", label: "Not Installed", games: all.filter((g) => !g.installed) },
    { id: "remote", label: "Streamable", games: all.filter((g) => remoteOf(g)) }, { id: "new", label: "Never Played", games: all.filter((g) => !g.playtime && !g.lastPlayed) }, { id: "done", label: "Finished", games: all.filter((g) => finished(g)) },
    { id: "own", label: "Non-Steam", games: all.filter((g) => g.shortcut) }, ...lib.collections.map((c) => ({ id: `col-${c.id}`, label: c.name, games: c.games })),
  ];
  return list.filter((f, i) => !i || f.games.length);
}

// ───────────── the strip of letters (or months, or hours) ─────────────
/** `all`: every entry; those that no game belongs to are dim. More than fit are shown around the current one. */
export function LetterStrip({ list, now, u, top, height, active, onPick, style }: { list: { label: string; has: boolean }[]; now: string; u: number; top: number; height: number; active?: boolean; onPick?: (label: string) => void; style?: CSSProperties }) {
  const wide = list.some((x) => x.label.length > 2), pitch = wide ? 17 * u : Math.max(7.4 * u, Math.min(12 * u, (height - 9 * u) / Math.max(1, list.length))), fits = Math.floor((height - 9 * u) / pitch + 0.01), at = Math.max(0, list.findIndex((x) => x.label === now));
  const from = Math.max(0, Math.min(at - Math.floor(fits / 2), list.length - fits)), shown = list.slice(from, from + fits);
  return (
    <div className="dht-psp-strip" data-now={now} data-active={!!active} style={{ ...pspText, position: "absolute", right: 0, top, height, width: (wide ? 54 : 25) * u, borderRadius: `${3 * u}px 0 0 ${3 * u}px`, background: active ? "rgba(255,255,255,0.16)" : undefined, boxShadow: active ? `inset 0 0 ${7 * u}px rgba(255,255,255,0.45)` : undefined, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center", overflow: "hidden", ...style }}>
      {shown.map((x) => { const on = x.label === now; return <div key={x.label} data-letter={x.label} onClick={() => x.has && onPick?.(x.label)} style={{ flex: "none", height: on ? pitch + 9 * u : pitch, lineHeight: `${on ? pitch + 9 * u : pitch}px`, whiteSpace: "nowrap", fontSize: on ? (wide ? 10.5 : 19) * u : Math.min(wide ? 8.5 * u : 10 * u, pitch * 0.98), opacity: on ? 1 : !x.has ? 0.32 : wide ? 0.72 : 1 }}>{x.label}</div>; })}
    </div>
  );
}
const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
/** What the strip shows for a list: the whole alphabet, else only what is there. */
export function stripOf(labels: string[], order: Order, turned: boolean): { label: string; has: boolean }[] {
  if (order !== "name") return labels.map((label) => ({ label, has: true }));
  const more = labels.filter((l) => !LETTERS.includes(l)), have = new Set(labels), list = [...LETTERS, ...(turned ? [...more].reverse() : more)].map((label) => ({ label, has: have.has(label) }));
  return turned ? list.reverse() : list;
}

/** L1 / R1 in the Memory Stick: only where one has come to, large and for a moment. */
export const JumpLetter = ({ label, u, H, fade }: { label: string; u: number; H: number; fade: boolean }) => (
  <div className="dht-psp-jump" data-now={label} style={{ ...pspText, position: "absolute", right: 26 * u, top: H * 0.6, zIndex: 22, fontSize: (label.length > 2 ? 24 : 52) * u, lineHeight: 1, textAlign: "right", pointerEvents: "none", textShadow: `0 0 ${5 * u}px rgba(0,0,0,0.55), 0 ${u}px ${2 * u}px rgba(0,0,0,0.5)`, animation: fade ? "dhtPspStrip 1500ms linear both" : undefined }}>{label}</div>
);

// ───────────── the page ─────────────
/** One cover. While rows are only passed through, nothing is loaded for them. */
const Cover = memo(function Cover({ g, w, h, quick }: { g: Game; w: number; h: number; quick: MutableRefObject<number> }) {
  const [ready, setReady] = useState(() => performance.now() - quick.current > 140);
  useEffect(() => { if (ready) return; const t = setTimeout(() => setReady(true), 130); return () => clearTimeout(t); }, []);
  return <div style={{ position: "relative", width: w, height: h, overflow: "hidden", background: "rgba(0,0,0,0.28)", boxShadow: "0 3px 8px rgba(0,0,0,0.4)" }}>{ready && <GameArt g={g} kind="portrait" flat fit="cover" style={{ width: "100%", height: "100%", display: "flex", objectFit: "cover" }} />}</div>;
});

export function PspLibrary({ lib, times, order, turned, W, H, u, hide, input, label, onStart, onOptions, onSort, onClose }: {
  lib: Library; times: Times | null; order: Order; turned: boolean; W: number; H: number; u: number; /** another page is in front */ hide: boolean; /** presses arrive here (the menu's own panels come first) */ input: MutableRefObject<((b: string) => void) | null>;
  /** what ✕ does with a game */ label: (g: Game) => string; onStart: (g: Game) => void; onOptions: (g: Game) => void; onSort: () => void; onClose: () => void;
}) {
  const filters = useMemo(() => filtersOf(lib), [lib]);
  const [state, setState] = useState<Kept>(() => ({ ...kept })), set = (v: Partial<Kept>) => setState((s) => ({ ...s, ...v }));
  const { zone, query, finding } = state, filter = filters.find((f) => f.id === state.filter) ?? filters[0], fi = filters.indexOf(filter);
  useEffect(() => { Object.assign(kept, state, { open: kept.open }); }, [state]);

  const sorted = useMemo(() => { const names = inOrder(filter.games, "name", null); return order === "name" && !turned ? names : inOrder(names, order, times, turned); }, [filter, order, turned, times]);
  const list = useMemo(() => (finding ? search(sorted, query) : sorted), [sorted, finding, query]), searched = finding && !!query.trim();
  // the same game stays selected; one that is gone leaves the place to the next
  const place = searched ? "?" : filter.id, id = state.at[place], last = useRef(0), found = list.findIndex((g) => g.appid === id), at = Math.max(0, Math.min(list.length - 1, found >= 0 ? found : searched ? 0 : last.current)), cur = list[at] as Game | undefined;
  useEffect(() => { last.current = at; }, [at]);
  const groups = useMemo(() => (searched ? [] : groupsOf(list, order, times)), [list, searched, order, times]), labels = useMemo(() => [...new Set(groups)], [groups]), strip = useMemo(() => (labels.length > 1 ? stripOf(labels, order, turned) : []), [labels, order, turned]);
  const picks = finding && !query.trim(), recents = useMemo(recentSearches, [picks]); // what was looked for before stands where the filters are
  const [recent, setRecent] = useState(0), area: Zone = (zone === "wall" || zone === "strip") && !list.length ? (finding ? "find" : "filter") : zone === "strip" && !strip.length ? "wall" : zone;

  // ───── geometry ─────
  const left = 17 * u, top = 72 * u, foot = 42 * u, wide = strip.some((x) => x.label.length > 2), right = strip.length ? (wide ? 62 : 33) * u : left, gap = 6 * u, room = W - left - right, high = H - top - foot;
  const { cols, w, rows } = useMemo(() => { for (let n = 5; ; n++) { const w = Math.floor((room - gap * (n - 1)) / n); if (n >= 12 || w * 3 + gap <= high) return { cols: n, w, rows: Math.max(1, Math.floor((high + gap) / (w * 1.5 + gap))) }; } }, [room, gap, high]);
  const h = Math.floor(w * 1.5), pitch = h + gap, row = Math.floor(at / cols), all = Math.ceil(list.length / cols), first = useRef(-1);
  if (first.current < 0) first.current = row;
  first.current = Math.max(0, Math.min(Math.max(row - rows + 1, Math.min(row, first.current)), all - rows));
  const from = first.current, quick = useRef(0), drawn = list.slice(Math.max(0, from - 1) * cols, (from + rows + 1) * cols), offset = Math.max(0, from - 1) * cols;

  const go = (i: number, sound = true) => { const n = Math.max(0, Math.min(list.length - 1, i)); if (n === at) return; if (Math.floor(n / cols) !== row) quick.current = performance.now(); setState((s) => ({ ...s, at: { ...s.at, [place]: list[n].appid } })); if (sound) playSound("move"); };
  const pick = (i: number) => { const f = filters[Math.max(0, Math.min(filters.length - 1, i))]; if (f.id === filter.id) return; first.current = -1; last.current = 0; set({ filter: f.id }); playSound("move"); };
  const jump = (d: number) => { const n = stepGroup(groups, at, d); if (n >= 0) go(n); };
  const reach = (l: string) => { const n = groups.indexOf(l); if (n >= 0) go(n); };
  const box = useRef<HTMLInputElement>(null);
  const find = () => { playSound("select"); setRecent(0); set({ finding: true, zone: "find" }); };
  const endFind = () => { playSound("back"); setState((s) => ({ ...s, finding: false, query: "", zone: "wall", at: s.at["?"] ? { ...s.at, [filter.id]: s.at["?"], "?": 0 } : s.at })); }; // (on the game that was chosen, if one was)
  const toWall = () => { if (!list.length) return; if (searched) noteSearch(query); playSound("move"); setState((s) => ({ ...s, zone: "wall", at: { ...s.at, [place]: cur!.appid } })); };
  const lookFor = (q: string) => { playSound("select"); noteSearch(q); setState((s) => ({ ...s, query: q, zone: "wall", at: { ...s.at, "?": search(sorted, q)[0]?.appid ?? 0 } })); };
  const elsewhere = searched && !list.length && filter.id !== "all" ? search(lib.all, query).length : 0;
  const everywhere = () => { playSound("select"); noteSearch(query); set({ filter: "all", zone: "wall" }); };
  useEffect(() => { if (!finding || area !== "find" || hide) return; const t = setTimeout(() => { box.current?.focus(); if (!box.current?.value) showSteamKeyboard(box.current); }, 200); return () => clearTimeout(t); }, [finding, area, hide]);
  useEffect(() => { if (area !== "find") box.current?.blur(); }, [area]);

  input.current = (b) => {
    if (b === "x") return area === "find" ? undefined : find();
    if (area === "find") {
      if (b === "a") { if (elsewhere) everywhere(); else showSteamKeyboard(box.current); }
      else if (b === "down") { if (picks) { if (recents.length) { playSound("move"); set({ zone: "filter" }); } } else toWall(); }
      else if (b === "b") endFind();
    } else if (area === "filter") {
      const d = b === "left" || b === "l1" ? -1 : b === "right" || b === "r1" ? 1 : 0;
      if (d && picks) { const n = Math.max(0, Math.min(recents.length - 1, recent + d)); if (n !== recent) { setRecent(n); playSound("move"); } }
      else if (d) pick(fi + d);
      else if (b === "up" && finding) { playSound("move"); set({ zone: "find" }); }
      else if (b === "a" && picks) { if (recents[recent]) lookFor(recents[recent]); }
      else if (b === "a" || b === "down") toWall();
      else if (b === "b") { if (finding) endFind(); else { playSound("back"); onClose(); } }
    } else if (area === "strip") {
      if (b === "up" || b === "l1") { const n = labels.indexOf(groups[at]); if (n > 0) reach(labels[n - 1]); }
      else if (b === "down" || b === "r1") { const n = labels.indexOf(groups[at]); if (n < labels.length - 1) reach(labels[n + 1]); }
      else if (b === "left" || b === "a" || b === "b") { playSound("move"); set({ zone: "wall" }); }
    } else if (cur) {
      if (b === "up") { if (row) go(at - cols); else { playSound("move"); set({ zone: "filter" }); } }
      else if (b === "down") { if (row < all - 1) go(at + cols); }
      else if (b === "left") { if (at % cols) go(at - 1); }
      else if (b === "right") { if (at % cols < cols - 1 && at < list.length - 1) go(at + 1); else if (strip.length) { playSound("move"); set({ zone: "strip" }); } }
      else if (b === "l1" || b === "r1") { if (strip.length) jump(b === "l1" ? -1 : 1); else go(at + (b === "l1" ? -1 : 1) * cols * rows); }
      else if (b === "a") onStart(cur);
      else if (b === "y" || b === "menu") onOptions(cur);
      else if (b === "b") { playSound("back"); set({ zone: finding ? "find" : "filter" }); }
    }
  };
  useEffect(() => () => { input.current = null; }, []);

  // ───── the row of filters: the chosen one stays in view ─────
  const line = useRef<HTMLDivElement>(null), mark = picks ? recent : fi, [slid, setSlid] = useState(0), chips = picks ? recents : filters.map((f) => f.label);
  useLayoutEffect(() => {
    const l = line.current, c = l?.children[mark] as HTMLElement | undefined;
    if (!l || !c) return;
    const all = l.scrollWidth, see = W - 2 * (left - 5 * u);
    setSlid(all <= see ? 0 : Math.max(0, Math.min(all - see, c.offsetLeft + c.offsetWidth / 2 - see / 2)));
  }, [mark, chips.join("|"), W, u]);
  const motion = getSettings().animations, on = area === "wall" || area === "strip";
  const hints: [string, string][] = area === "find" ? [["A", elsewhere ? "Show Them" : "Keyboard"], ["B", "Back"]] : area === "filter" ? [["A", picks ? "Search" : "Select"], ...(finding ? [] : [["X", "Search"]] as [string, string][]), ["B", "Back"]] : area === "strip" ? [["A", "Select"], ["B", "Back"]] : [["A", cur ? label(cur) : "Start"], ["X", "Search"], ["Y", "Options"], ...(strip.length ? [["L1 R1", order === "name" ? "Letter" : order === "time" ? "Hours" : "Month"]] as [string, string][] : []), ["B", "Back"]];
  const state1: ReactNode = cur && `${remoteOf(cur) ? `On ${remoteOf(cur)!.name}` : isHere(cur) ? "Installed" : "Not installed"}  ·  ${fmtPlaytime(cur.playtime, cur.lastPlayed, true)}`;
  return (
    <div className="dht-psp-library" data-zone={area} data-filter={filter.id} data-games={list.length} aria-hidden={hide || undefined} style={{ ...pspText, textShadow: `0 ${0.4 * u}px ${0.9 * u}px rgba(0,0,0,0.65), 0 0 ${2.4 * u}px rgba(0,0,0,0.45)`, position: "absolute", inset: 0, zIndex: 24, visibility: hide ? "hidden" : undefined, animation: FADE_IN }}
      onWheel={(e) => { if (Math.abs(e.deltaY) > 4 && on) go(Math.min(list.length - 1, at + (e.deltaY > 0 ? cols : -cols)), false); }}>
      <FadeIn />
      {finding
        ? <form onSubmit={(e) => { e.preventDefault(); toWall(); }}><input ref={box} className="dht-psp-library-find" value={query} onChange={(e) => { first.current = -1; const v = e.target.value; setState((s) => ({ ...s, query: v, at: { ...s.at, "?": 0 } })); }} {...opensKeyboardOnTap} onFocus={() => { if (area !== "find") set({ zone: "find" }); }} onKeyDown={(e) => { e.stopPropagation(); const b = { ArrowDown: "down", Escape: "b" }[e.key]; if (b) { e.preventDefault(); input.current?.(b); } }} aria-label="Search games" placeholder={`Search in ${filter.label}`} spellCheck={false} autoComplete="off"
          style={{ position: "absolute", left, top: 20 * u, width: 250 * u, height: 22 * u, boxSizing: "border-box", border: `${u}px solid #fff`, background: "rgba(255,255,255,0.92)", color: "#22314d", fontSize: 13 * u, padding: `0 ${7 * u}px`, fontFamily: "inherit", outline: "none", boxShadow: area === "find" ? `0 0 ${8 * u}px ${1.5 * u}px rgba(255,255,255,0.75)` : undefined }} /></form>
        : <div style={{ position: "absolute", left, top: 20 * u, height: 22 * u, display: "flex", alignItems: "baseline", gap: 9 * u, fontSize: 17 * u, lineHeight: `${22 * u}px` }}><span>Library</span></div>}
      <div className="dht-psp-library-count" style={{ position: "absolute", left: left + (finding ? 260 : 68) * u, top: finding ? 20 * u : 21.5 * u, lineHeight: `${22 * u}px`, fontSize: 11 * u, opacity: 0.85 }}>{!picks && `${list.length} ${list.length === 1 ? "game" : "games"}`}</div>
      <div style={{ position: "absolute", left: left - 5 * u, right: left - 5 * u, top: 46 * u, height: 20 * u, overflow: "hidden" }}>
        {picks && !recents.length ? <div style={{ fontSize: 11.5 * u, lineHeight: `${20 * u}px`, paddingLeft: 5 * u, opacity: 0.85 }}>A part of the name is enough.</div> : (
          <div ref={line} className="dht-psp-library-filters" data-kind={picks ? "recent" : "filter"} style={{ display: "flex", width: "max-content", position: "relative", transform: `translateX(${-slid}px)`, transition: motion ? "transform 160ms ease-out" : undefined }}>
            {chips.map((c, i) => { const sel = i === mark && (!picks || area === "filter"); return (
              <div key={`${i}${c}`} role="button" data-selected={sel} onClick={() => { if (picks) lookFor(c); else { pick(i); set({ zone: "filter" }); } }} style={{ position: "relative", zIndex: 0, flex: "none", height: 20 * u, lineHeight: `${19.5 * u}px`, padding: `0 ${8 * u}px`, fontSize: 12.5 * u, opacity: sel ? 1 : 0.68 }}>
                {sel && (area === "filter" ? <ChoiceGlow u={u} /> : <span style={{ position: "absolute", inset: 0, zIndex: -1, background: "rgba(255,255,255,0.2)" }} />)}{c}
              </div>); })}
          </div>)}
      </div>
      {!list.length ? <div className="dht-psp-library-none" style={{ position: "absolute", left: 0, right: 0, top: 104 * u, textAlign: "center", fontSize: 14 * u, lineHeight: 1.5 }}>{searched ? "No game has this name." : "There are no games."}{elsewhere > 0 && <div style={{ fontSize: 12 * u, opacity: 0.88 }}>{`All Games has ${elsewhere} of them.`}</div>}</div> : (
        <div style={{ position: "absolute", left: 0, width: W - right + 5 * u, top: top - 5 * u, height: rows * pitch + 4 * u, overflow: "hidden", opacity: on || searched ? 1 : 0.88, transition: motion ? "opacity 160ms" : undefined }}>
          <div className="dht-psp-library-wall" style={{ position: "absolute", left, top: 5 * u, transform: `translateY(${-from * pitch}px)`, transition: motion ? "transform 150ms cubic-bezier(.21,1,.54,.95)" : undefined }}>
            {on && cur && <div className="dht-psp-library-mark" style={{ position: "absolute", left: (at % cols) * (w + gap), top: row * pitch, width: w, height: h, zIndex: 1, pointerEvents: "none" }}>
              <div style={{ position: "absolute", inset: 0, boxShadow: `0 0 ${9 * u}px ${2 * u}px #fff`, animation: motion && area === "wall" ? "dhtPspGlow 604ms linear infinite alternate" : undefined, ["--dht-glow" as any]: 0.85 }} />
              <div style={{ position: "absolute", inset: -1 * u, border: `${1.4 * u}px solid #fff` }} /></div>}
            {drawn.map((g, k) => { const i = offset + k; return (
              <div key={g.appid} role="button" aria-label={g.name} data-selected={on && i === at} onClick={() => { if (on && i === at) onStart(g); else { go(i); set({ zone: "wall" }); } }} style={{ position: "absolute", left: (i % cols) * (w + gap), top: Math.floor(i / cols) * pitch, opacity: Math.floor(i / cols) >= from && Math.floor(i / cols) < from + rows ? 1 : 0, transition: motion ? "opacity 150ms" : undefined }}><Cover g={g} w={w} h={h} quick={quick} /></div>); })}
          </div>
        </div>)}
      {strip.length > 0 && <LetterStrip list={strip} now={on ? groups[at] : ""} u={u} top={top - 26 * u} height={H - top - 24 * u} active={area === "strip"} onPick={(l) => { reach(l); set({ zone: "strip" }); }} />}
      {on && cur && <div className="dht-psp-library-name" style={{ position: "absolute", left, right: right + 2 * u, bottom: 22 * u, height: 17 * u, lineHeight: `${17 * u}px`, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 14 * u }}><span style={{ ...cut, fontSize: 14 * u }}>{cur.name}</span><span style={{ flex: "none", fontSize: 11 * u, opacity: 0.88, whiteSpace: "pre" }}>{state1}</span></div>}
      <div className="dht-psp-library-keys" style={{ position: "absolute", left, right, bottom: 5 * u, height: 14 * u, display: "flex", alignItems: "center", gap: 12 * u, fontSize: 11 * u }}>{hints.map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u * 0.92} onClick={k.length === 1 ? () => input.current?.(k.toLowerCase()) : undefined} />)}{area !== "find" && <KeyHint k="SELECT" label="Sort" u={u * 0.92} onClick={onSort} />}</div>
    </div>
  );
}
