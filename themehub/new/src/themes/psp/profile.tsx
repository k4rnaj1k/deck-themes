// PlayStation Network → Account: a PlayStation-style profile filled with your Steam account. Trophies are Steam achievements;
// their grade comes from Steam's rarity, the share of the game's players who have one (rarity.ts). All of a game's achievements earn its platinum.
import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { fetchNoCors } from "@decky/api";
import { Ach, loadAchievements, loadedAchievements, useAchievementList } from "../../activity";
import { achievements, Game, Library } from "../../library";
import { pushModalInput } from "../../input";
import { playSound, useSteamStatus } from "../../steam";
import { storeAccountKey } from "../../store";
import { FADE_IN, FadeIn, KeyHint, pspText, Spinner } from "./ui";
import { SmartArt, usePspArt } from "./art";
import { life } from "./life";
import type { PspChoice } from "./menus";
import { resting } from "./polite";
import { loadSets, setsDone, setsIn, setsOf, withShares } from "./rarity";

const cut: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis" };
const CUP = { platinum: ["#e9f8ff", "#74aed6"], gold: ["#ffe58a", "#d79a16"], silver: ["#f3f3f3", "#9a9ca2"], bronze: ["#f0b98a", "#a85f2c"], plain: ["#dfe5ee", "#7f8a9c"] } as const;
/** plain = its rarity is not known (yet) */
type Shade = keyof typeof CUP;
export type Grade = Exclude<Shade, "plain">;
const GRADES: Grade[] = ["platinum", "gold", "silver", "bronze"];
/** Under 10% is what Steam itself marks as rare. `rated`: Steam has the shares of this game (without them every one reads 0). */
export const gradeOf = (a: Ach, rated = true): Grade => { const p = rated ? a.percent : undefined; return p === undefined || !(p >= 0) ? "bronze" : p < 10 ? "gold" : p < 30 ? "silver" : "bronze"; };
export const isRated = (list: Ach[]) => list.some((a) => (a.percent ?? 0) > 0);
/** Earned ones first, each part from what most players have to what the fewest have; by date where Steam knows no percentages. */
const inOrder = (list: Ach[]) => { const rated = isRated(list), p = (a: Ach) => (rated ? a.percent ?? -1 : 0); return [...list].sort((a, b) => Number(b.achieved) - Number(a.achieved) || p(b) - p(a) || b.time - a.time); };
const share = (a: Ach) => (a.percent !== undefined && a.percent >= 0 ? `${Math.max(a.percent, 0.1).toFixed(1)}%` : "");
let ids = 0;
export function Cup({ grade, size }: { grade: Shade; size: number }) {
  const [id] = useState(() => `dht-cup-${ids++}`), [a, b] = CUP[grade];
  return <svg viewBox="0 0 24 24" width={size} height={size} style={{ display: "block", flex: "none", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))" }}><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
    <path d="M7 5H3.500q0 6 5 7M17 5h3.500q0 6-5 7" fill="none" stroke={b} strokeWidth="1.800" /><path d="M6.500 2.500h11q0 9-3.800 11.500v3H16l1.500 4.500h-11L8 17h2.300v-3Q6.500 11.500 6.500 2.500z" fill={`url(#${id})`} /></svg>;
}

// ───────────── trophies of all games ─────────────
// Steam only knows the progress of the games whose pages were open lately. The others are asked for, the latest first, four at a time,
// and kept: the next time the profile is complete at once, and only games played since then are asked for again.
interface Count { unlocked: number; total: number; grades?: [number, number, number] } // gold, silver, bronze
const KEPT = "dht-psp-trophies-v2";
try { localStorage.removeItem("dht-psp-trophies-v1"); } catch { /* (without grades) */ }
const kept: Record<string, [number, number, number, number, number, number, number?]> = (() => { try { return JSON.parse(localStorage.getItem(KEPT) ?? "{}") ?? {}; } catch { return {}; } })(); // unlocked, all, when, gold, silver, bronze, 1 = graded, 2 = with the grades of an earlier time
const watching = new Set<() => void>();
let job: { left: number } | null = null;
const asked = new Set<number>(); // since Steam started: what was kept then is newer than the progress Steam has at hand
const countOf = (g: Game): Count | null => {
  const now = achievements(g), k = kept[g.appid], old: Count | null = k && k[1] ? { unlocked: k[0], total: k[1], grades: k[6] ? [k[3], k[4], k[5]] : undefined } : null;
  return now && !asked.has(g.appid) && now.unlocked !== old?.unlocked ? now : old ?? now;
};
// The shares change as more people play, and Steam may only have them some time after the achievements: until then it has no grades.
const known = (g: Game) => { const k = kept[g.appid]; return !!k && k[2] >= g.lastPlayed && Date.now() / 1000 - k[2] < (k[6] === 1 ? 14 * 86400 : 300) && (asked.has(g.appid) || (achievements(g)?.unlocked ?? k[0]) === k[0]); };
const played = (lib: Library) => [...lib.byId.values()].filter((g) => !g.shortcut && g.lastPlayed > 0).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 400);
const store = () => { try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch { /* asked for again next time */ } };
/** All of its trophies are earned, as far as it is known by now. */
export const finished = (g: Game) => { const c = g.shortcut ? null : countOf(g); return !!c && c.total > 0 && c.unlocked >= c.total; };
/** Counts what Steam has just told about a game, so that the profile and the game's own list always agree. */
function note(appid: number) {
  const list = loadedAchievements(appid);
  if (!list) return;
  const l = withShares(appid, list);
  const rated = isRated(l), of = (k: Grade) => l.filter((a) => a.achieved && gradeOf(a, rated) === k).length;
  const n = l.filter((a) => a.achieved).length, at = Math.floor(Date.now() / 1000), old = kept[appid];
  kept[appid] = rated || setsOf(appid) ? [n, l.length, at, of("gold"), of("silver"), of("bronze"), 1] : old?.[6] && old[0] === n ? [n, l.length, at, old[3], old[4], old[5], 2] : [n, l.length, at, 0, 0, 0, 0];
  asked.add(appid);
}
export function loadTrophies(lib: Library) {
  if (job) return;
  const todo = played(lib).filter((g) => !known(g)), mine = { left: todo.length };
  if (!todo.length) { void grade(lib); return; }
  job = mine;
  let told: ReturnType<typeof setTimeout> | undefined;
  const tell = () => { told ??= setTimeout(() => { told = undefined; watching.forEach((f) => f()); }, 150); };
  const work = async () => {
    for (let g = todo.shift(); g && life.on; g = todo.shift()) {
      await Promise.race([loadAchievements(g), new Promise((r) => setTimeout(r, 8000))]);
      note(g.appid); mine.left--; tell();
    }
  };
  void Promise.all([work(), work(), work(), work()]).finally(() => {
    job = null; tell(); store(); void grade(lib);
  });
}
let grading = false;
/** The rarity of the games Steam's own list has none for: one after the other in the background, the latest played first. */
async function grade(lib: Library) {
  if (grading) return;
  grading = true;
  try {
    let n = 0;
    for (const g of played(lib)) {
      const k = kept[g.appid];
      if (!k || !k[0] || k[6] === 1) continue;
      if (!life.on || resting()) break;
      if (!loadedAchievements(g.appid)) await Promise.race([loadAchievements(g), new Promise((r) => setTimeout(r, 8000))]);
      await loadSets(g.appid, true);
      if (!setsOf(g.appid)) continue;
      note(g.appid); watching.forEach((f) => f()); if (!(++n % 10)) store();
    }
    if (n) store();
  } finally { grading = false; }
}
function useTrophies(lib: Library, on: boolean): { games: { g: Game; a: Count }[]; busy: boolean } {
  const [n, tick] = useState(0);
  useEffect(() => { const f = () => tick((x) => x + 1); watching.add(f); if (on) loadTrophies(lib); f(); return () => { watching.delete(f); }; }, [lib]);
  return { games: useMemo(() => played(lib).map((g) => ({ g, a: countOf(g) })).filter((x): x is { g: Game; a: Count } => !!x.a && x.a.unlocked > 0), [lib, n]), busy: !!job || !n };
}

let levels: { id: string; level: number } | null = null;
/** Steam level: from Steam's own data, otherwise from the public mini profile. */
function useLevel(): number | undefined {
  const [level, set] = useState<number | undefined>(() => {
    const g = globalThis as any, self = g.friendStore?.m_FriendsUIFriendStore?.m_self ?? g.App?.m_CurrentUser, v = self?.player_level ?? self?.m_communityData?.level ?? g.__testLevel;
    return Number(v) > 0 ? Number(v) : undefined;
  });
  useEffect(() => {
    const id = storeAccountKey();
    if (level || !id) return;
    if (levels?.id === id) { set(levels.level); return; }
    let on = true;
    (async () => {
      const account = String(BigInt(id) - BigInt("76561197960265728"));
      const r = await fetchNoCors(`https://steamcommunity.com/miniprofile/${account}/json`, { method: "GET" } as any), v = Number((await r.json())?.level);
      if (v > 0) { levels = { id, level: v }; if (on) set(v); }
    })().catch(() => {});
    return () => { on = false; };
  }, []);
  return level;
}

function GamePic({ g, style }: { g: Game; style: CSSProperties }) {
  const art = usePspArt(g);
  return <div style={{ position: "relative", overflow: "hidden", flex: "none", ...style }}><SmartArt srcs={art.icon} ratio={1.8} fallback={<div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.35)" }} />} /></div>;
}

export function PspProfile({ user, only, lib, W, H, u, onClose, onFriends, choose }: { /** opens a list of values over it */ choose?: (c: PspChoice) => void; user: string; /** just this game's trophies */ only?: Game; lib: Library; W: number; H: number; u: number; onClose: () => void; onFriends: () => void }) {
  const status = useSteamStatus(), level = useLevel();
  const { games, busy } = useTrophies(lib, !only);
  const total = games.reduce((n, x) => n + x.a.unlocked, 0), all: [Grade, number][] = GRADES.map((k, i) => [k, i ? games.reduce((n, x) => n + (x.a.grades?.[i - 1] ?? 0), 0) : games.filter((x) => x.a.unlocked >= x.a.total).length]);
  const [selId, setSelId] = useState(0), sel = Math.max(0, games.findIndex((x) => x.g.appid === selId)), setSel = (i: number) => setSelId(games[i]?.g.appid ?? 0); // rows may still come in above it
  const [open, setOpen] = useState<Game | null>(only ?? null), [ach, setAch] = useState(0);
  const list = useAchievementList(open ?? undefined, 0);
  const [left, setLeft] = useState(false), [group, setGroup] = useState<number | null>(null); // only what is not earned yet; only one set (null = all)
  const [slow, setSlow] = useState(false), [, asked2] = useState(0), sets = open ? setsOf(open.appid) : undefined;
  useEffect(() => { let on = true; setGroup(null); if (open && !open.shortcut) void loadSets(open.appid).then(() => { if (on) asked2((n) => n + 1); }); return () => { on = false; }; }, [open?.appid]);
  // the cups are not shown in one colour first: they wait for the rarity
  const rating = !!open && list.loaded && !sets && !setsDone(open.appid) && !isRated(list.items), waiting = !!open && (loadedAchievements(open.appid) === undefined || rating) && !slow;
  useEffect(() => { setSlow(false); const t = setTimeout(() => setSlow(true), 10_000); return () => clearTimeout(t); }, [open?.appid]);
  const every = useMemo(() => (open && !waiting ? inOrder(withShares(open.appid, list.items)) : []), [list.loaded && list.items, open?.appid, sets, waiting]), groups = useMemo(() => (open ? setsIn(open.appid, every) : []), [every, sets]), inSet = groups.find((x) => x.id === group);
  const trophies = useMemo(() => (inSet ? every.filter(inSet.has) : every), [every, inSet]), listed = useMemo(() => (left ? trophies.filter((a) => !a.achieved) : trophies), [trophies, left]);
  useEffect(() => { if (!open || !list.loaded || waiting) return; note(open.appid); store(); watching.forEach((f) => f()); }, [list.loaded && list.items, open?.appid, sets, waiting]);
  const chooseSet = () => choose?.({ title: "Achievement Sets", colour: "0,38,102", value: Math.max(0, groups.findIndex((x) => x.id === group) + 1), options: [{ label: "All" }, ...groups.map((x) => { const l = every.filter(x.has); return { label: x.name, note: `${l.filter((a) => a.achieved).length}/${l.length}` }; })], pick: (i) => { setGroup(i ? groups[i - 1].id : null); setAch(0); } });
  const ox = Math.max(0, (W - 480 * u) / 2), y0 = 6 * u, top = 78, pitch = open ? 34 : 38, rows = Math.max(2, Math.floor((H / u - top - y0 / u - 22) / pitch));
  const n = open ? listed.length : games.length, at = open ? Math.min(ach, Math.max(0, n - 1)) : sel, from = Math.max(0, Math.min(at - 1, n - rows));
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => {
    const to = (i: number) => { const x = Math.max(0, Math.min(n - 1, i)); if (n && x !== at) { (open ? setAch : setSel)(x); playSound("move"); } };
    if (btn === "up") to(at - 1); else if (btn === "down") to(at + 1); else if (btn === "l1") to(at - rows); else if (btn === "r1") to(at + rows);
    else if (btn === "a" && !open && games[sel]) { playSound("select"); setAch(0); setOpen(games[sel].g); }
    else if (btn === "x" && open && trophies.length) { playSound("select"); const next = !left, now = next ? trophies.filter((a) => !a.achieved) : trophies; setLeft(next); setAch(Math.max(0, now.findIndex((a) => a.id === listed[at]?.id))); }
    else if (btn === "y" && open && groups.length && choose) { playSound("select"); chooseSet(); }
    else if (btn === "y" && !only) { playSound("select"); onClose(); onFriends(); }
    else if (btn === "b" || btn === "left") { playSound("back"); if (only) onClose(); else if (open) setOpen(null); else if (btn === "b") onClose(); }
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const row = (on: boolean): CSSProperties => ({ position: "relative", display: "flex", alignItems: "center", gap: 9 * u, height: (pitch - 4) * u, marginBottom: 4 * u, padding: `0 ${8 * u}px`, boxSizing: "border-box", borderRadius: 3 * u, background: on ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.22)", boxShadow: on ? `0 0 0 ${1.2 * u}px rgba(255,255,255,0.9), 0 0 ${7 * u}px rgba(255,255,255,0.45)` : undefined });
  const bar = (p: number, w: number) => <div style={{ width: w * u, height: 4 * u, background: "rgba(255,255,255,0.28)", borderRadius: 2 * u, overflow: "hidden", flex: "none" }}><div style={{ width: `${Math.round(p * 100)}%`, height: "100%", background: "linear-gradient(#cfeaff, #4aa6ee)" }} /></div>;
  const small: CSSProperties = { ...pspText, whiteSpace: "pre", fontSize: 11 * u, opacity: 0.85 };
  const rated = isRated(every), graded = rated || !!sets, shade = (a: Ach): Shade => (graded ? gradeOf(a, rated) : "plain"), whole = open ? countOf(open) : null, oa = inSet ? { unlocked: trophies.filter((a) => a.achieved).length, total: trophies.length } : whole;
  const counts = !graded ? [["platinum", Number(!!whole && whole.unlocked >= whole.total)], ["plain", trophies.filter((a) => a.achieved).length]] as [Shade, number][] : GRADES.map((k): [Shade, number] => [k, k === "platinum" ? Number(!!whole && whole.unlocked >= whole.total) : trophies.filter((a) => a.achieved && gradeOf(a, rated) === k).length]);
  return (
    <div className="dht-psp-profile" data-open={!!open} style={{ position: "absolute", inset: 0, zIndex: 30, background: "linear-gradient(rgba(0,34,104,0.94), rgba(0,82,176,0.86))", animation: FADE_IN }}>
      <FadeIn />
      <div style={{ position: "absolute", left: ox + 14 * u, right: ox + 14 * u, top: y0 + 22 * u, height: 50 * u, display: "flex", alignItems: "center", gap: 10 * u }}>
        {open ? <GamePic g={open} style={{ width: 79 * u, height: 44 * u, borderRadius: 3 * u }} />
          : <div style={{ width: 46 * u, height: 46 * u, flex: "none", borderRadius: 4 * u, overflow: "hidden", border: `${1.2 * u}px solid rgba(255,255,255,0.9)`, boxSizing: "border-box", background: "linear-gradient(135deg,#5c9fdc,#123d7a)", boxShadow: "0 2px 6px rgba(0,0,0,.4)" }}>{status.avatar && <img src={status.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}</div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="dht-psp-profile-name" style={{ ...pspText, ...cut, fontSize: 17 * u, lineHeight: 1.25 }}>{open ? open.name : user}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 * u, marginTop: 3 * u }}>
            {open ? <>{bar(oa ? oa.unlocked / oa.total : 0, 90)}<span style={small}>{oa ? `${Math.floor((oa.unlocked / oa.total) * 100)}%   ${oa.unlocked} / ${oa.total}` : ""}</span></>
              : <><span style={{ width: 6 * u, height: 6 * u, borderRadius: "50%", background: status.online ? "#7be04a" : "#aaa" }} /><span style={small}>{status.online ? "Online" : "Offline"}{status.friendsOnline ? `   ${status.friendsOnline} friends online` : ""}</span>{busy && n > 0 && <Spinner size={11 * u} />}</>}
          </div>
        </div>
        {!open && level !== undefined && <div className="dht-psp-profile-level" style={{ textAlign: "center" }}><div style={{ position: "relative", width: 32 * u, height: 32 * u }}><svg viewBox="0 0 24 24" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}><path d="M12 1l3.300 7 7.700.900-5.700 5.200 1.500 7.600L12 17.900l-6.800 3.800 1.500-7.600L1 8.900 8.700 8z" fill="#ffd84d" stroke="#c98f10" strokeWidth=".8" /></svg><span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 2 * u, fontWeight: 800, fontSize: (level > 99 ? 8.5 : 11) * u, color: "#4b3200", fontFamily: "var(--dht-xmb-font, inherit)" }}>{level}</span></div><div style={{ ...small, fontSize: 9 * u }}>Level</div></div>}
        <div className="dht-psp-profile-trophies">
          <div style={{ display: "flex", gap: 9 * u }}>{(open ? counts : all as [Shade, number][]).map(([k, v]) => <div key={k} data-grade={k} style={{ display: "flex", alignItems: "center", gap: 2 * u }}><Cup grade={k} size={17 * u} /><span style={{ ...pspText, fontSize: 14 * u }}>{v}</span></div>)}</div>
          {(!open || left || inSet) && <div className="dht-psp-profile-filter" style={{ ...small, fontSize: 9.5 * u, ...cut, maxWidth: 190 * u, textAlign: "center", marginTop: 2 * u }}>{open ? [inSet?.name, left && `${listed.length} not earned`].filter(Boolean).join("   ") : `${total} Trophies`}</div>}
        </div>
      </div>
      <div style={{ position: "absolute", left: ox + 14 * u, right: ox + 14 * u, top: y0 + (top + 2) * u }}>
        {!n && <div style={{ ...pspText, fontSize: 13 * u, padding: 10 * u }}>{(open ? waiting : busy) ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 * u, paddingTop: 28 * u }}><Spinner size={26 * u} />Please wait...</div> : open && left && trophies.length ? `You have earned all trophies${inSet ? " of this set" : ""}.` : "There are no trophies."}</div>}
        {!open && games.slice(from, from + rows).map(({ g, a }, k) => { const i = from + k; return (
          <div key={g.appid} role="button" className="dht-psp-profile-row" data-selected={i === sel} onClick={() => { setSel(i); setAch(0); setOpen(g); }} style={row(i === sel)}>
            <GamePic g={g} style={{ width: 50 * u, height: 28 * u, borderRadius: 2 * u }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...pspText, ...cut, fontSize: 13 * u, lineHeight: 1.2 }}>{g.name}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 7 * u, marginTop: 1.5 * u, height: 11 * u }}>{bar(a.unlocked / a.total, 70)}<span style={{ ...small, fontSize: 10 * u, width: 28 * u }}>{Math.floor((a.unlocked / a.total) * 100)}%</span>
                {a.grades && GRADES.slice(1).map((k, n) => a.grades![n] > 0 && <span key={k} data-grade={k} style={{ ...small, fontSize: 10 * u, opacity: 1, display: "flex", alignItems: "center", gap: 1.5 * u }}><Cup grade={k} size={11 * u} />{a.grades![n]}</span>)}</div>
            </div>
            {a.unlocked >= a.total && <Cup grade="platinum" size={18 * u} />}
            <span style={{ ...small, minWidth: 44 * u, textAlign: "right" }}>{a.unlocked} / {a.total}</span>
          </div>); })}
        {open && listed.slice(from, from + rows).map((a, k) => { const i = from + k; return (
          <div key={a.id} role="button" className="dht-psp-profile-trophy" data-selected={i === at} onClick={() => setAch(i)} style={{ ...row(i === at), opacity: a.achieved || i === at || left ? 1 : 0.6 }}>
            <div style={{ width: 24 * u, height: 24 * u, flex: "none", borderRadius: 2 * u, overflow: "hidden", background: "rgba(0,0,0,.35)", filter: a.achieved ? undefined : "grayscale(1) brightness(.7)" }}>{a.image && <img src={a.image} alt="" style={{ width: "100%", height: "100%", display: "block" }} />}</div>
            <span data-grade={shade(a)}><Cup grade={shade(a)} size={15 * u} /></span>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ ...pspText, ...cut, fontSize: 12.5 * u, lineHeight: 1.2 }}>{a.name}</div><div style={{ ...small, ...cut, fontSize: 9.5 * u }}>{a.desc}</div></div>
            <div style={{ ...small, textAlign: "right", lineHeight: 1.25 }}><div>{a.achieved ? (a.time ? new Date(a.time * 1000).toLocaleDateString() : "") : "Not earned"}</div>{rated && share(a) && <div className="dht-psp-profile-share" style={{ fontSize: 9.5 * u }}>{share(a)} of players</div>}</div>
          </div>); })}
      </div>
      <div style={{ ...pspText, position: "absolute", left: 0, right: 0, bottom: 5 * u, display: "flex", justifyContent: "center", gap: 14 * u, fontSize: 13 * u }}>
        {[...(open ? [] : [["A", "Trophies"]]), ["B", "Back"], ...(open && trophies.length ? [["X", left ? "Show All" : "Show Not Earned"]] : []), ...(open && groups.length ? [["Y", "Sets"]] : only ? [] : [["Y", "Friends"]])].map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u} />)}
      </div>
    </div>
  );
}
