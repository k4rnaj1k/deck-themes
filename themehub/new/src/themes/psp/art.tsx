// Game pictures for the PSP look: where Steam keeps them (newer games have them in folders with generated names, which only Steam's
// own data knows) and how they are cropped (the part with the title and the characters stays in view).
import { CSSProperties, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Game } from "../../library";
import { gridArt, gridDone, gridOn, onGrid, wantGrid } from "./grid";
import { life } from "./life";
import { steamGet } from "./polite";

const HOST = "https://shared.steamstatic.com/store_item_assets/steam/apps";
const g = globalThis as any;

// ───────────── addresses ─────────────
/** capsule (616 × 353, nearly the shape of a PSP icon), background, header; "" = Steam has none */
export interface StoreArt { c?: string; h?: string; l?: string; at: number }
const KEY = "dht-psp-art-v1", MONTH = 30 * 86400_000;
const known: Record<string, StoreArt> = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } })();
const subs = new Map<number, Set<() => void>>(), queue = new Set<number>(), asked = new Set<number>();
let timer: ReturnType<typeof setTimeout> | undefined;
const changed = (ids: number[]) => ids.forEach((id) => subs.get(id)?.forEach((f) => f())); // only the rows it is about are drawn again
onGrid(changed);

async function ask(ids: number[]) {
  const q = { ids: ids.map((appid) => ({ appid })), context: { language: "english", country_code: "US" }, data_request: { include_assets: true } };
  const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(q))}`;
  const r = g.__testArt ? g.__testArt(ids) : await steamGet(url);
  const items: any[] = r?.response?.store_items ?? [];
  for (const it of items) {
    const a = it?.assets, id = Number(it?.appid ?? it?.id);
    if (!id) continue;
    // "steam/apps/<id>/${FILENAME}?t=…": the file name carries its generated folder
    const stamp = /\?t=\d+$/.exec(String(a?.asset_url_format ?? ""))?.[0] ?? "";
    const url = (f: unknown) => (typeof f === "string" && /^[\w./-]+$/.test(f) ? `${HOST}/${id}/${f}${stamp}` : "");
    known[id] = { c: url(a?.main_capsule), h: url(a?.library_hero), l: url(a?.header), at: Date.now() };
  }
  try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* full: looked up again next time */ }
  changed(ids);
}
function want(id: number) {
  if (!(id > 0) || asked.has(id) || (known[id] && Date.now() - known[id].at < MONTH)) return;
  if (!g.appStore && !g.__testArt) return; // no Steam around (the browser preview)
  asked.add(id); queue.add(id);
  clearTimeout(timer);
  timer = setTimeout(() => {
    const ids = [...queue]; queue.clear();
    void (async () => { for (let i = 0; i < ids.length && life.on; i += 40) { const part = ids.slice(i, i + 40); await ask(part).catch(() => setTimeout(() => part.forEach((x) => asked.delete(x)), 60_000)); } })();
  }, 60);
}
/** A list that was just opened: its addresses are looked up together, not while it is being scrolled. */
export const wantAll = (games: Game[]) => games.slice(0, 600).forEach((x) => { if (!x.shortcut) want(x.appid); if (gridOn()) wantGrid(x, false); });

/** The addresses Steam's own library page uses; its details are loaded on demand. */
function steamHero(game: Game): string[] {
  try {
    const ds = g.appDetailsStore, u = ds?.GetHeroImage?.(game.overview)?.strHeroURL;
    if (typeof u === "string" && u) return [u];
    if (typeof ds?.RequestAppDetails === "function" && !details.has(game.appid)) {
      details.add(game.appid);
      const done = () => { detailed.add(game.appid); changed([game.appid]); };
      Promise.resolve(ds.RequestAppDetails(game.appid)).then(done, done);
    }
  } catch { /* another Steam version */ }
  return [];
}
const details = new Set<number>(), detailed = new Set<number>(); // asked for / answered
function steamLogo(game: Game): string[] {
  try { const l = g.appDetailsStore?.GetLogoImages?.(game.overview)?.rgLogoImages; return Array.isArray(l) ? l.filter((x: unknown): x is string => typeof x === "string" && !!x) : []; } catch { return []; }
}
const own = (u: string) => /customimages|^(data|blob):/i.test(u); // a picture the user chose in Steam
const uniq = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x && !!x.trim()))];

/** The game with every known address of its pictures, best first. Redraws when Steam answers.
 *  `full`: also what Steam's own details know. Loading those is work for Steam, so only for a game one rests on, never for every row of a list. */
export interface PspArt { game?: Game; icon: string[]; /** every source has answered: no more addresses will come */ final: boolean }
function artOf(game: Game, full: boolean): PspArt {
  const grid = gridArt(game.appid);
  const a: Partial<StoreArt> = game.shortcut ? {} : known[game.appid] ?? {}, { hero, logo, landscape, portrait } = game.art, more = full && !game.shortcut;
  return {
    game: { ...game, art: { ...game.art, hero: uniq([...hero.filter(own), grid?.h, ...(more ? steamHero(game) : []), a.h, ...hero]), logo: uniq([...logo.filter(own), grid?.l, ...(more ? steamLogo(game) : []), ...logo]) } },
    icon: uniq([...landscape.filter(own), grid?.i, a.c, ...landscape, a.l, ...portrait]),
    final: gridDone(game.appid, full) && (!!game.shortcut || (full && (!!known[game.appid] || (!g.appStore && !g.__testArt)) && (detailed.has(game.appid) || typeof g.appDetailsStore?.RequestAppDetails !== "function"))),
  };
}
export function usePspArt(game: Game | null | undefined, on = true, full = true): PspArt {
  const [n, tick] = useState(0);
  useEffect(() => { if (!on || !game) return; const f = () => tick((x) => x + 1), id = game.appid, l = subs.get(id) ?? new Set(); subs.set(id, l.add(f)); return () => { l.delete(f); if (!l.size && subs.get(id) === l) subs.delete(id); }; }, [on, game?.appid]);
  useEffect(() => { if (on && game && !game.shortcut) want(game.appid); }, [on, game?.appid]);
  useEffect(() => { if (on && game && gridOn()) wantGrid(game, full); }, [on, game?.appid, full, n]);
  return useMemo(() => {
    if (!game) return { icon: [], final: true };
    return on ? artOf(game, full) : { game, icon: game.art.landscape, final: true };
  }, [game, on, n, full]);
}

// ───────────── what matters in a picture ─────────────
export interface Look { w: number; h: number; cols: number[]; rows: number[]; fill: string }
// Seen pictures; missing ones and when. Kept outside of the theme, which ThemeHub loads anew on every way back to the menu: looking at all of
// them again left the icons empty for a moment.
const kept: { looks: Map<string, Look | null>; failed: Map<string, number>; icons: Map<string, HTMLImageElement> } = (g.__pspXmbPictures ??= { looks: new Map(), failed: new Map(), icons: new Map() });
const { looks, failed, icons } = kept, seen = new Set<string>(), lost = new Set<string>();
/** Looks are kept under the whole address; Steam's own pictures (the ones the user chose, too) come with a short one. */
const lookOf = (src: string): Look | null | undefined => { const l = looks.get(src); if (l !== undefined || !src || /^(https?|data|blob):/.test(src)) return l; try { return looks.get(new URL(src, document.baseURI).href); } catch { return undefined; } };
/** The latest icons stay loaded (as files, not as pixels) while another page or a game is in front. */
const keepIcon = (shown: HTMLImageElement) => { const u = shown.currentSrc || shown.src; let img = icons.get(u); if (!img) { img = new Image(); if (shown.crossOrigin != null) img.crossOrigin = shown.crossOrigin; img.src = u; } icons.delete(u); icons.set(u, img); if (icons.size > 30) icons.delete(icons.keys().next().value!); };
/** This game may be given other pictures now, at the same addresses. */
export const lookAnew = (appid: number) => { for (const m of [failed, icons]) for (const u of [...m.keys()]) if (u.includes(String(appid))) m.delete(u); };
const N = 96;
const looking = new Map<string, Promise<Look | null>>();
/** Looks at a loaded picture once. It is read and shrunk away from the main thread: doing that there made scrolling stutter. */
export function lookAt(img: HTMLImageElement): Promise<Look | null> {
  const src = img.currentSrc || img.src, hit = looks.get(src);
  if (hit !== undefined && (seen.has(src) || !own(src))) return Promise.resolve(hit); // (a picture of the user's own may be another one by now)
  seen.add(src);
  let job = looking.get(src);
  if (!job) {
    const w = img.naturalWidth, h = img.naturalHeight;
    job = fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b, { resizeWidth: N, resizeHeight: Math.max(8, Math.round((N * h) / w)), resizeQuality: "medium" }))
      .then((small) => { const l = measure(src, small, w, h); small.close(); return l; }, () => measure(src, img, w, h))
      .finally(() => looking.delete(src));
    looking.set(src, job);
  }
  return job;
}
/** Where the detail is: letters and faces have many strong edges, skies and gradients have none. */
function measure(src: string, img: CanvasImageSource, w: number, h: number): Look | null {
  let look: Look | null = null;
  try {
    const ch = Math.max(8, Math.round((N * h) / w)), c = document.createElement("canvas");
    c.width = N; c.height = ch;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(img, 0, 0, N, ch);
    const d = x.getImageData(0, 0, N, ch).data, lum = new Float32Array(N * ch), cols = new Array(N).fill(0), rows = new Array(ch).fill(0);
    for (let i = 0; i < lum.length; i++) lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
    for (let y = 1; y < ch - 1; y++) for (let k = 1; k < N - 1; k++) {
      const i = y * N + k, e = Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + N] - lum[i - N]);
      const v = e < 28 ? 0 : (e - 28) ** 1.3; // soft shading does not count, hard edges count more
      cols[k] += v; rows[y] += v;
    }
    const s = document.createElement("canvas"); s.width = 8; s.height = 5; // a tiny copy: stretched, it is a soft backing for the picture
    const sx = s.getContext("2d")!; sx.drawImage(c, 0, 0, 8, 5); sx.fillStyle = "rgba(0,0,0,.22)"; sx.fillRect(0, 0, 8, 5);
    look = { w, h, cols, rows, fill: s.toDataURL() };
  } catch { /* a picture whose pixels may not be read is centred */ }
  if (looks.size > 600) looks.delete(looks.keys().next().value!);
  looks.set(src, look);
  return look;
}

/** Which part (0…1 wide) of the detail along one axis to show: where it starts, and how much of the detail it holds. */
export function bestWindow(v: number[], part: number): { start: number; kept: number; span: number } {
  const n = v.length, k = Math.max(1, Math.min(n, Math.round(n * part))), total = v.reduce((a, b) => a + b, 0);
  if (!total || k >= n) return { start: (n - k) / 2 / n, kept: 1, span: k / n };
  let sum = 0, best = -1, at = 0, kept = 0;
  for (let i = 0; i < k; i++) sum += v[i];
  for (let i = 0; i + k <= n; i++) {
    if (i) sum += v[i + k - 1] - v[i - 1];
    const off = Math.abs(i + k / 2 - n / 2) / n, score = sum / total - 0.12 * off; // near ties go to the middle
    if (score > best + 1e-9) { best = score; at = i; kept = sum / total; }
  }
  return { start: at / n, kept, span: k / n };
}

export interface Crop { /** CSS object-position */ position: string; /** 1 = fills the box; less = shown smaller so that nothing important is cut */ scale: number }
/** The crop for a box of this shape. `whole`: rather show a tile's picture smaller, on a soft backing, than cut its title. */
export function cropFor(look: Look | null, ratio: number, whole: boolean): Crop {
  if (!look) return { position: "50% 50%", scale: 1 };
  const r = look.w / look.h, wide = r > ratio, part = wide ? ratio / r : r / ratio, v = wide ? look.cols : look.rows;
  if (part > 0.985) return { position: "50% 50%", scale: 1 };
  let p = part, win = bestWindow(v, p);
  if (whole) while (win.kept < 0.985 && p < 1) { p = Math.min(1, p + 0.03); win = bestWindow(v, p); }
  const pos = win.span >= 1 ? 50 : Math.round((win.start / (1 - win.span)) * 1000) / 10;
  const at = Math.max(0, Math.min(100, pos));
  return { position: wide ? `${at}% 50%` : `50% ${at}%`, scale: part / p };
}

const missing = (src: string) => Date.now() - (failed.get(src) ?? 0) < 300_000;
/** The first address not known to be missing: Steam names custom pictures that may not exist. */
const startAt = (srcs: string[]) => { const i = srcs.findIndex((x) => !missing(x)); return i < 0 ? srcs.length : i; };
/** A picture in a box, cropped around its title and characters. */
export function SmartArt({ srcs, ratio, whole = true, fallback = null, onReady, style }: { srcs: string[]; ratio: number; whole?: boolean; fallback?: ReactNode; onReady?: () => void; style?: CSSProperties }) {
  const key = srcs.join("|");
  const [st, setSt] = useState<{ key: string; i: number; plain: boolean; look?: Look | null }>(() => ({ key, i: startAt(srcs), plain: false }));
  const cur = st.key === key ? st : { key, i: startAt(srcs), plain: false, look: undefined };
  const src = srcs[cur.i], shown = useRef("");
  shown.current = src;
  useEffect(() => () => { shown.current = ""; }, []);
  const look = cur.look !== undefined ? cur.look : lookOf(src);
  const crop = useMemo(() => cropFor(look ?? null, ratio, whole), [look, ratio, whole]), part = crop.scale;
  if (!src) return <>{fallback}</>;
  // shown smaller, the picture keeps the full width (or height) of what is left after cropping the rest
  const wide = look ? look.w / look.h > ratio : true;
  const box: CSSProperties = part >= 0.995 ? { inset: 0, width: "100%", height: "100%" } : wide ? { left: 0, width: "100%", top: `${(1 - part) * 50}%`, height: `${part * 100}%` } : { top: 0, height: "100%", left: `${(1 - part) * 50}%`, width: `${part * 100}%` };
  return (
    <div className="dht-smart-art" data-crop={look ? crop.position : undefined} data-scale={look ? part.toFixed(2) : undefined} style={{ position: "absolute", inset: 0, overflow: "hidden", background: part < 0.995 && look ? `url(${look.fill}) center / 100% 100%` : undefined, ...style }}>
      <img key={`${src}${cur.plain}`} src={src} {...(cur.plain ? {} : { crossOrigin: "anonymous" })} alt="" draggable={false} decoding="async"
        onLoad={(e) => { if (whole) keepIcon(e.currentTarget); void lookAt(e.currentTarget).then((l) => { if (shown.current !== src) return; setSt({ ...cur, look: l }); onReady?.(); }); }}
        onError={() => { if (cur.plain) failed.set(src, Date.now()); setSt(cur.plain ? { key, i: cur.i + 1, plain: false } : { ...cur, plain: true }); }}
        style={{ position: "absolute", ...box, objectFit: "cover", objectPosition: crop.position, opacity: look === undefined ? 0 : 1, display: "block" }} />
    </div>
  );
}

/** Where the middle of a wide background should be for a screen of this shape ("37% 50%"); undefined until it is known. */
export function useFocus(src: string | undefined, ratio: number): string | undefined {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!src || lookOf(src) !== undefined || lost.has(src)) return;
    let on = true;
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { void lookAt(img).then((l) => { looks.set(src, l); if (on) tick((n) => n + 1); }); };
    img.onerror = () => { lost.add(src); if (on) tick((n) => n + 1); };
    img.src = src;
    return () => { on = false; };
  }, [src]);
  const l = src ? lookOf(src) : undefined;
  if (src && lost.has(src)) return "50% 50%";
  return l === undefined ? undefined : cropFor(l, ratio, false).position;
}

// ───────────── backgrounds ─────────────
// Which address of a game's background works is remembered between sessions ("" = the game has none), and the pictures around the
// selected game are read ahead, so a background appears complete and at once: never the name or the logo first.
const HERO_KEY = "dht-psp-hero-v1";
const heroes: Record<string, { u: string; at: number }> = (() => { try { return JSON.parse(localStorage.getItem(HERO_KEY) ?? "{}") ?? {}; } catch { return {}; } })();
const ready = new Map<string, HTMLImageElement>(), loading = new Map<string, Promise<boolean>>(); // decoded pictures, the latest few
/** A decoded picture takes 4 bytes a pixel: eight usual ones, but only a few of those in 4K. */
function trim() {
  let px = 0;
  for (const [k, i] of [...ready].reverse()) { px += i.naturalWidth * i.naturalHeight; if (px > 12e6 && k !== [...ready.keys()].pop()) ready.delete(k); }
}
let saving: ReturnType<typeof setTimeout> | undefined;
function noteHero(appid: number, u: string) {
  if (heroes[appid]?.u === u && Date.now() - heroes[appid].at < 86400_000) return;
  heroes[appid] = { u, at: Date.now() };
  clearTimeout(saving); saving = setTimeout(() => { try { localStorage.setItem(HERO_KEY, JSON.stringify(heroes)); } catch { /* looked up again next time */ } }, 1000);
}
function readPicture(src: string): Promise<boolean> {
  if (ready.has(src)) return Promise.resolve(true);
  if (missing(src)) return Promise.resolve(false); // not asked for again at every visit
  let job = loading.get(src);
  if (!job) {
    const get = (cors: boolean) => new Promise<boolean>((done) => {
      const img = new Image(); if (cors) img.crossOrigin = "anonymous";
      img.onload = () => { void (cors ? lookAt(img) : Promise.resolve(null)).then((l) => { looks.set(src, l); return img.decode().catch(() => {}); }).then(() => {
        ready.set(src, img); trim();
        done(true);
      }); };
      img.onerror = () => done(false);
      img.src = src;
    });
    job = get(true).then((ok) => ok || get(false)).then((ok) => { loading.delete(src); if (!ok) failed.set(src, Date.now()); return ok; });
    loading.set(src, job);
  }
  return job;
}
/** The address that was good last time, if it still is one the user would get (a picture chosen in Steam comes first). */
function heroGuess(appid: number, srcs: string[]): string[] {
  const u = heroes[appid]?.u, chosen = (x: string) => own(x) || /steamgriddb\.com/.test(x);
  return u && !srcs.includes(u) && ![u, ...srcs].some(chosen) ? [u, ...srcs] : srcs;
}
async function findHero(appid: number, srcs: string[], final: boolean): Promise<string | undefined> {
  for (const u of heroGuess(appid, srcs)) if (await readPicture(u)) { noteHero(appid, u); return u; }
  if (final) noteHero(appid, "");
  return undefined;
}
/** The background of the selected game: its address once the picture is there; `none` when it certainly has none; neither = not known yet. */
export function usePspHero(art: PspArt, on: boolean): { url?: string; none: boolean } {
  const [, tick] = useState(0), late = useRef(0), g = art.game, id = g?.appid, srcs = g?.art.hero ?? [], list = srcs.join("|");
  useEffect(() => {
    if (!on || !id) return;
    let alive = true;
    const t = setTimeout(() => { void findHero(id, srcs, art.final).then(() => { if (alive) tick((n) => n + 1); }); }, 120); // not while scrolling past
    return () => { alive = false; clearTimeout(t); };
  }, [id, list, art.final, on]);
  useEffect(() => { // no answer (offline): the name is shown after a while
    if (!on || !id) return;
    const t = setTimeout(() => { late.current = id; tick((n) => n + 1); }, 4000);
    return () => clearTimeout(t);
  }, [id, on]);
  if (!on || !id) return { none: false };
  const url = heroGuess(id, srcs).find((u) => ready.has(u));
  return { url, none: !url && (heroes[id]?.u === "" || (late.current === id && !heroes[id]?.u)) };
}
/** Reads the backgrounds of the games next to the selected one, one after the other. */
export function aheadHeroes(games: (Game | undefined)[]): () => void {
  let on = true;
  void (async () => { for (const g of games) if (on && life.on && g && heroes[g.appid]?.u !== "") await findHero(g.appid, artOf(g, false).game!.art.hero, false); })();
  return () => { on = false; };
}
