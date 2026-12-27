// The PlayStation Store as it looked on the PSP (rebuilt from a recording of 2010, the service is gone), filled with the Steam
// Store: lists, wishlist, search, prices and descriptions are Steam's, and buying happens on Steam's own page.
// Drawn in the console's 480 × 272 units; every symbol is drawn here.
import { CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { Game, Library, openSteam } from "../../library";
import { playSound } from "../../steam";
import { showSteamKeyboard, opensKeyboardOnTap } from "../../steamKeyboard";
import { loadStoreDetails, loadStoreLists, loadStoreWishlist, searchStore, StoreDetails, StoreItem } from "../../store";
import type { NewsMedia } from "./markup";
import { priceOf } from "./money";
import { newsDate, NewsItem, useNews } from "./news";
import { pickMedia, useArticle } from "./newsBody";
import { NewsVideo, openWeb } from "./newsVideo";
import { PspPhotoViewer } from "./photo";
import { ItemPage, ListPage, Page, StoreItemPage, StoreList, StoreNews } from "./storePages";
import { readyLabel, readyOf } from "./ready";
import { atOf, Bag, Bar, blue, clamp, HEAD, panel, Pic, ring, ScrollBar, text, web } from "./storeParts";
import { ChoiceGlow, cut, KeyHint, PadKey } from "./ui";

type Zone = "head" | "side" | "ban" | "rows";

const SIDE: { label: string; list?: string; run?: () => void }[] = [
  { label: "New Releases", list: "new" }, { label: "Top Sellers", list: "top" }, { label: "Special Offers", list: "specials" }, { label: "Coming Soon", list: "soon" },
  { label: "Recommended", list: "featured" }, { label: "Download List", run: () => openSteam("downloads") }, { label: "Steam Website", run: () => web("") }, { label: "View All", list: "*" },
];


export function PspStore({ W, H, lib, onClose, onLaunch }: { W: number; H: number; lib: Library; onClose: () => void; onLaunch: (g: Game) => void }) {
  const u = Math.min(W / 480, H / 272), ox = (W - 480 * u) / 2, oy = (H - 272 * u) / 2;
  const [booting, setBooting] = useState(true);
  const news = useNews(lib.games, true);
  const [lists, setLists] = useState<Record<string, StoreItem[]> | null>(null);
  const [error, setError] = useState("");
  const [pages, setPages] = useState<Page[]>([{ kind: "home" }]);
  const [zone, setZone] = useState<Zone>("side");
  const [idx, setIdx] = useState({ head: 0, side: 0, ban: 0, rows: 0 });
  const [ask, setAsk] = useState<null | 0 | 1>(null); // "Do you want to exit?": Yes / No
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [shots, setShots] = useState<{ urls: string[]; at: number } | null>(null);
  const box = useRef<HTMLInputElement>(null), scrollBox = useRef<HTMLDivElement>(null), rowBox = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<Bar>([0, 1]); // position and length of the scroll bar's lit part
  const alive = useRef(true);
  const page = pages[pages.length - 1];
  const article = useArticle(page.kind === "news" ? page.news.body ?? page.news.text : "");
  const [inView, setInView] = useState(-1); // the picture, video or link of the article ✕ opens
  const [film, setFilm] = useState<Extract<NewsMedia, { kind: "video" | "youtube" }> | null>(null);
  const openMedia = (i: number) => {
    const m = article.media[i];
    if (!m) return;
    playSound("select");
    if (m.kind === "image") setShots({ urls: article.images, at: m.at });
    else if (m.kind === "link") openWeb(m.url);
    else { scrollBox.current?.querySelectorAll("video").forEach((v) => v.pause()); setFilm(m); }
  };
  const openLatest = useRef(openMedia);
  openLatest.current = openMedia;
  const openStable = useCallback((i: number) => openLatest.current(i), []);

  useEffect(() => {
    alive.current = true;
    const t = setTimeout(() => setBooting(false), 1100);
    loadStoreLists().then((l) => alive.current && setLists(l)).catch((e) => alive.current && setError(e instanceof Error ? e.message : "The store could not be loaded."));
    return () => { alive.current = false; clearTimeout(t); };
  }, []);

  const change = (p: Partial<ListPage> | Partial<ItemPage>) => setPages((s) => [...s.slice(0, -1), { ...s[s.length - 1], ...p } as Page]);
  const push = (p: Page) => { setPages((s) => [...s, p]); setZone("rows"); };
  const back = () => { setPages((s) => s.slice(0, -1)); if (pages.length === 2) setZone(zone === "head" ? "side" : homeZone.current); playSound("back"); };
  const homeZone = useRef<Zone>("side");
  const openList = (title: string, tab: 0 | 1, load: () => Promise<StoreItem[]>) => {
    if (page.kind === "home") homeZone.current = zone;
    const p: Page = { kind: "list", title, tab, items: null, sel: 0 };
    push(p);
    const put = (x: Partial<ListPage>) => alive.current && setPages((s) => s.map((q) => (q.kind === "list" && q.title === title && !q.items ? { ...q, ...x } : q)));
    load().then((items) => put({ items })).catch((e) => put({ items: [], error: e instanceof Error ? e.message : "This list could not be loaded." }));
  };
  const openItem = (it?: StoreItem) => {
    if (!it) return;
    if (page.kind === "home") homeZone.current = zone;
    push({ kind: "item", it, details: null, btn: 0, reading: false });
    const put = (details: StoreDetails | null) => alive.current && setPages((s) => s.map((q) => (q.kind === "item" && q.it.id === it.id ? { ...q, details, failed: !details } : q)));
    loadStoreDetails(it.id).then(put, () => put(null));
  };
  const all = () => { const seen = new Set<number>(); return Object.values(lists ?? {}).flat().filter((x) => !seen.has(x.id) && !!seen.add(x.id)); };
  const banners = (lists?.featured ?? []).slice(0, 3);
  const mine = (news ?? []).slice(0, 12), fresh = mine.length || !news ? [] : (lists?.new ?? []).slice(0, 5), top = (lists?.top ?? []).slice(0, 10), rows: (StoreItem | NewsItem)[] = [...mine, ...fresh, ...top], lead = mine.length + fresh.length;
  const openRow = (x?: StoreItem | NewsItem) => { if (x && "appid" in x) { homeZone.current = "rows"; push({ kind: "news", news: x }); } else openItem(x); };

  const runHead = (i: number) => {
    playSound("select");
    if (i === 0) { setPages([{ kind: "home" }]); setZone("side"); }
    else if (i === 1) { if (!(page.kind === "list" && page.tab === 1)) { setPages([{ kind: "home" }]); openList("Wishlist", 1, loadStoreWishlist); } else setZone("rows"); }
    else if (i === 2) setSearch(true);
    else if (i === 3) web("account/registerkey");
    else if (i === 4) openSteam("downloads");
    else web("cart/");
  };
  const runSide = (i: number) => {
    const x = SIDE[i];
    playSound("select");
    if (x.run) return x.run();
    if (lists) openList(x.label, 0, async () => (x.list === "*" ? all() : lists[x.list!] ?? []));
  };
  const doSearch = () => {
    const q = query.trim();
    if (!q) return;
    setSearch(false);
    setPages([{ kind: "home" }]);
    openList(`“${q}”`, 0, () => searchStore(q));
  };
  useEffect(() => { if (search) showSteamKeyboard(box.current); }, [search]);

  // what the item page offers
  const owned = page.kind === "item" ? lib.byId.get(page.it.id) : undefined;
  const buttons = page.kind !== "item" ? [] : [
    ...(owned ? [{ label: readyLabel(readyOf(owned)), run: () => { onClose(); onLaunch(owned); } }] : []),
    { label: owned ? "Store Page" : page.it.soon ? "Store Page" : page.it.free || page.details?.free ? "Download" : "Purchase", run: () => web(`app/${page.it.id}/`) },
    ...(page.details?.screenshots.length ? [{ label: "Screenshots", run: () => setShots({ urls: page.details!.screenshots, at: 0 }) }] : []),
  ];

  const input = useRef<(btn: string) => boolean>(() => true);
  input.current = (btn) => {
    const go = (z: Zone, i?: number) => { setZone(z); if (i !== undefined) setIdx((x) => ({ ...x, [z]: i })); playSound("move"); };
    if (search) {
      if (btn === "b") { setSearch(false); playSound("back"); } else if (btn === "a") showSteamKeyboard(box.current); else if (btn === "y" || btn === "menu") doSearch();
      return true;
    }
    if (ask !== null) {
      if (btn === "left" || btn === "right") setAsk(btn === "left" ? 0 : 1); // silent, like the console
      else if (btn === "b" || (btn === "a" && ask === 1)) { setAsk(null); playSound("back"); }
      else if (btn === "a") { playSound("select"); onClose(); }
      return true;
    }
    if (btn === "y") { setSearch(true); return true; }
    if (btn === "b") { if (pages.length > 1) back(); else { setAsk(0); playSound("select"); } return true; }
    if (booting) return true;
    if (zone === "head") {
      if (btn === "left" || btn === "right") { const n = clamp(idx.head + (btn === "left" ? -1 : 1), 0, HEAD.length - 1); if (n !== idx.head) go("head", n); }
      else if (btn === "down") page.kind === "home" ? (idx.head === 0 ? go("side", 0) : go("ban", idx.head === 1 ? 1 : 2)) : go("rows");
      else if (btn === "a") runHead(idx.head);
      return true;
    }
    if (page.kind === "home") {
      if (zone === "side") {
        if (btn === "up") idx.side ? go("side", idx.side - 1) : go("head", 0);
        else if (btn === "down" && idx.side < SIDE.length - 1) go("side", idx.side + 1);
        else if (btn === "right") idx.side < 3 && banners.length ? go("ban", 0) : rows.length && go("rows", 0);
        else if (btn === "a") runSide(idx.side);
      } else if (zone === "ban") {
        if (btn === "left") idx.ban ? go("ban", idx.ban - 1) : go("side", 1);
        else if (btn === "right" && idx.ban < banners.length - 1) go("ban", idx.ban + 1);
        else if (btn === "up") go("head", idx.ban === 0 ? 0 : idx.ban === 1 ? 1 : 3);
        else if (btn === "down" && rows.length) go("rows", 0);
        else if (btn === "a") { playSound("select"); openItem(banners[idx.ban]); }
      } else {
        if (btn === "up") idx.rows ? go("rows", idx.rows - 1) : go("ban", 1);
        else if (btn === "down" && idx.rows < rows.length - 1) go("rows", idx.rows + 1);
        else if (btn === "l1") go("rows", 0);
        else if (btn === "r1") go("rows", clamp(lead, 0, rows.length - 1));
        else if (btn === "left") go("side", 4);
        else if (btn === "a") { playSound("select"); openRow(rows[idx.rows]); }
      }
      return true;
    }
    if (page.kind === "list") {
      const n = page.items?.length ?? 0;
      const to = (i: number) => { const x = clamp(i, 0, n - 1); if (n && x !== page.sel) { change({ sel: x }); playSound("move"); } };
      if (btn === "up") page.sel ? to(page.sel - 1) : go("head", page.tab);
      else if (btn === "down") to(page.sel + 1);
      else if (btn === "l1") to(page.sel - 4);
      else if (btn === "r1") to(page.sel + 4);
      else if (btn === "a" && n) { playSound("select"); openItem(page.items![page.sel]); }
      return true;
    }
    if (page.kind === "news") {
      if (btn === "x" || (btn === "a" && inView < 0)) { playSound("select"); web(`news/app/${page.news.appid}/view/${page.news.id}`); }
      else if (btn === "a") openMedia(inView);
      else if (btn === "up" && !scrollBox.current?.scrollTop) go("head", 0);
      else if (btn === "up" || btn === "down" || btn === "l1" || btn === "r1") scrollBox.current?.scrollBy({ top: (btn === "up" ? -46 : btn === "down" ? 46 : btn === "l1" ? -110 : 110) * u, behavior: "smooth" });
      return true;
    }
    // an item: its buttons on the left, the text on the right scrolls
    const read = (d: number) => scrollBox.current?.scrollBy({ top: d * 46 * u, behavior: "smooth" });
    if (btn === "l1" || btn === "r1") read(btn === "l1" ? -2 : 2);
    else if (btn === "right" && !page.reading) { change({ reading: true }); playSound("move"); }
    else if (btn === "left" && page.reading) { change({ reading: false }); playSound("move"); }
    else if (btn === "up" || btn === "down") {
      const d = btn === "up" ? -1 : 1;
      if (page.reading) (d < 0 && !scrollBox.current?.scrollTop ? go("head", 0) : read(d));
      else if (page.btn + d < 0) go("head", 0);
      else if (page.btn + d < buttons.length) { change({ btn: page.btn + d }); playSound("move"); }
    } else if (btn === "a" && !page.reading) { playSound("select"); buttons[Math.min(page.btn, buttons.length - 1)]?.run(); }
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);

  // the list's selected row stays in sight; its bar shows where the view is
  const measure = (e: HTMLElement | null) => { if (e) setBar([e.scrollTop / Math.max(1, e.scrollHeight), Math.min(1, e.clientHeight / Math.max(1, e.scrollHeight))]); if (e && page.kind === "news") setInView(pickMedia(e)); };
  const measureLatest = useRef(() => {});
  measureLatest.current = () => measure(scrollBox.current);
  const resized = useCallback(() => measureLatest.current(), []);
  useEffect(() => {
    const list = rowBox.current, row = list?.querySelector<HTMLElement>("[data-selected=true]");
    if (list && row) { const y = row.offsetTop, h = row.offsetHeight; if (idx.rows === 0) list.scrollTop = 0; else if (y < list.scrollTop) list.scrollTop = y; else if (y + h > list.scrollTop + list.clientHeight) list.scrollTop = y + h - list.clientHeight; }
    measure(page.kind === "item" || page.kind === "news" ? scrollBox.current : list);
  }, [idx.rows, zone, page, lists, news, booting]);

  // ───── view ─────
  const at = atOf(u);
  const headTab = page.kind === "list" ? page.tab : 0;
  const lineStyle = (i: number): CSSProperties => ({ position: "relative", display: "flex", height: 12 * u, alignItems: "center", fontSize: 10.2 * u, padding: `0 ${2 * u}px`, borderRadius: 2.5 * u, ...(zone === "rows" && idx.rows === i ? { boxShadow: `inset 0 0 0 ${1.2 * u}px #e9f5ff`, background: "rgba(80,140,210,0.35)" } : {}) });
  const row = (it: StoreItem, i: number, lead: string) => (
    <div key={`${i}-${it.id}`} data-selected={zone === "rows" && idx.rows === i} onClick={() => { setZone("rows"); setIdx((x) => ({ ...x, rows: i })); openItem(it); }}
      style={lineStyle(i)}>
      <span style={{ width: 45 * u, flex: "none", color: "#4f9fe0" }}>{lead}</span>
      <span style={{ ...cut, color: "#dcebfa", flex: 1 }}>{it.name}{priceOf(it) ? ` (${priceOf(it)})` : ""}</span>
    </div>
  );
  const heading = (s: string, first = false) => <div style={{ fontSize: 10.2 * u, color: "#c8dcf2", borderBottom: `${0.6 * u}px solid rgba(160,200,240,0.55)`, margin: `${first ? 0 : 5 * u}px 0 ${2 * u}px`, padding: `0 ${2 * u}px ${1.5 * u}px`, letterSpacing: "0.03em" }}>{s}</div>;
  const dialogLine: CSSProperties = { position: "absolute", left: 84 * u, width: 311 * u, height: Math.max(1, 0.8 * u), background: "rgba(255,255,255,0.9)" };
  const dialogText: CSSProperties = { ...text, position: "absolute", left: 0, width: 480 * u, textAlign: "center", color: "#fff", fontSize: 13.5 * u, lineHeight: 1.2, textShadow: `${0.9 * u}px ${0.9 * u}px ${1.2 * u}px rgba(30,40,65,0.75)`, transform: "translateY(-50%)" };

  return (
    <div className="dht-psp-store" data-page={page.kind} style={{ position: "absolute", inset: 0, zIndex: 40, overflow: "hidden", ...text, background: "radial-gradient(ellipse 62% 17% at 50% 88%, rgba(150,203,255,0.95), rgba(70,140,220,0.55) 45%, transparent 100%), linear-gradient(#01205a, #012867 45%, #0c4ba0 80%, #1a63bb)", animation: "dhtStoreIn 300ms ease-out both" }}>
      <style>{"@keyframes dhtStoreIn{from{opacity:0}}@keyframes dhtStoreRing{50%{opacity:.35}}"}</style>
      {!booting && <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#012057, #01296a 40%, #0a4796 84%, #0f59ad)", animation: "dhtStoreIn 250ms ease-out both" }} />}
      <div style={{ position: "absolute", left: ox, top: oy, width: 480 * u, height: 272 * u }}>
        {(booting || (page.kind === "list" && !page.items)) && <div className="dht-psp-store-busy" style={{ ...at(446, 222, 13, 13), border: `${2.6 * u}px solid #cfe4f8`, borderRadius: "50%", boxShadow: "0 1px 3px rgba(0,0,0,.5), inset 0 1px 2px rgba(0,0,0,.4)", animation: "dhtStoreRing 1s linear infinite" }} />}
        {!booting && <>
          {/* header: the store's name, the two shelves and the four tools */}
          <div style={{ ...at(11, 8, 128, 15), display: "flex", alignItems: "center", gap: 2 * u, color: "#dcecfb", fontSize: 11.5 * u }}><span>PlayStation®<b>Store</b></span><Bag u={u} /></div>
          {HEAD.map((h, i) => (
            <div key={h.label} role="button" aria-label={h.label} className="dht-psp-store-head" data-selected={zone === "head" && idx.head === i} onClick={() => { setZone("head"); setIdx((x) => ({ ...x, head: i })); runHead(i); }}
              style={{ ...at(h.x, 8, h.w, 15.5), ...blue(i === headTab, u), ...(i > 1 ? { background: "linear-gradient(#0b50a2, #06408c)" } : {}), ...ring(zone === "head" && idx.head === i, u), display: "flex", alignItems: "center", justifyContent: "center", gap: 3 * u, fontSize: 11.5 * u }}>
              <span style={{ width: (i < 2 ? 13 : 12) * u, height: (i < 2 ? 9 : 12) * u, display: "flex", flex: "none", lineHeight: 0 }}>{h.icon}</span>{i < 2 && h.label}
            </div>
          ))}

          {page.kind === "home" && <>
            {SIDE.map((x, i) => (
              <div key={x.label} role="button" className="dht-psp-store-side" data-selected={zone === "side" && idx.side === i} onClick={() => { setZone("side"); setIdx((k) => ({ ...k, side: i })); runSide(i); }}
                style={{ ...at(11.7, 26.7 + i * 26.9, 122.8, 21.3), ...blue(false, u), ...ring(zone === "side" && idx.side === i, u), ...cut, padding: `0 ${5 * u}px`, fontSize: 11.7 * u, lineHeight: `${19.6 * u}px` }}>{lists || x.run ? x.label : ""}</div>
            ))}
            {[[141.6, 152.9], [306, 76], [391, 77]].map(([x, w], i) => (
              <div key={i} role="button" aria-label={banners[i]?.name} className="dht-psp-store-banner" data-selected={zone === "ban" && idx.ban === i} onClick={() => { setZone("ban"); setIdx((k) => ({ ...k, ban: i })); openItem(banners[i]); }}
                style={{ ...at(x, 29.8, w, 72.2), borderRadius: 4 * u, ...ring(zone === "ban" && idx.ban === i, u) }}><Pic src={banners[i]?.header} ratio={w / 72.2} style={{ width: "100%", height: "100%", borderRadius: 4 * u, border: `${0.8 * u}px solid rgba(190,222,250,0.8)`, boxSizing: "border-box" }} /></div>
            ))}
            <div style={{ ...at(140, 107, 329, 134), ...panel(u) }}>
              <div style={{ position: "absolute", left: 13 * u, right: 5 * u, top: 5 * u, bottom: 5 * u, overflow: "hidden", color: "#dcebfa" }} ref={rowBox} onScroll={(e) => measure(e.currentTarget)}>
                {error ? <div style={{ whiteSpace: "normal", fontSize: 11 * u, padding: 8 * u, lineHeight: 1.4 }}>{error}</div> : lists && <div style={{ position: "relative" }}>
                  {heading("WHAT'S NEW", true)}
                  {!news && !fresh.length && <div style={{ fontSize: 10.2 * u, padding: `0 ${2 * u}px` }}>Please wait...</div>}
                  {mine.map((n, i) => (
                    <div key={n.id} className="dht-psp-store-news" data-selected={zone === "rows" && idx.rows === i} onClick={() => { setZone("rows"); setIdx((x) => ({ ...x, rows: i })); openRow(n); }} style={lineStyle(i)}>
                      <span style={{ width: 45 * u, flex: "none", color: "#4f9fe0" }}>{newsDate(n)}</span><span style={{ ...cut, color: "#dcebfa", flex: 1 }}>{n.game}: {n.title}</span>
                    </div>
                  ))}
                  {fresh.map((it, i) => row(it, i, it.discount ? `-${it.discount}%` : "NEW"))}
                  {heading("TOP 10")}
                  {top.map((it, i) => row(it, lead + i, `${i + 1}.`))}
                </div>}
              </div>
              <ScrollBar x={5} y={20} h={92} bar={bar} u={u} />
            </div>
          </>}

          {page.kind === "list" && <StoreList page={page} active={zone === "rows"} lib={lib} u={u} onOpen={(it) => { setZone("rows"); openItem(it); }} onSelect={(sel) => { setZone("rows"); change({ sel }); }} />}

          {page.kind === "news" && <StoreNews news={page.news} article={article} bar={bar} view={scrollBox} u={u} onScroll={measure} onSize={resized} onOpen={openStable} />}

          {page.kind === "item" && <StoreItemPage page={page} active={zone === "rows"} owned={!!owned} buttons={buttons} bar={bar} view={scrollBox} u={u} onScroll={measure} onPress={(btn) => { change({ btn, reading: false }); buttons[btn].run(); }} />}
        </>}
      </div>

      {/* the bright bar with the button guide, over a paler floor */}
      {!booting && <>
        <div style={{ position: "absolute", left: 0, right: 0, top: oy + 251.6 * u, bottom: 0, background: "linear-gradient(#2b74c4, #0f58ac)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: oy + 251.6 * u, height: 13.9 * u, background: "linear-gradient(90deg, rgba(150,195,235,0.85), #f2f9ff 50%, rgba(150,195,235,0.85))", boxShadow: "inset 0 1px 0 rgba(255,255,255,.7), 0 1px 3px rgba(0,20,70,.5)" }}>
          <div style={{ position: "absolute", left: ox + 11 * u, right: ox + 12 * u, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 12 * u, color: "#16335e", fontSize: 11 * u }}>
            {[...(page.kind === "news" ? [...(inView >= 0 ? [["A", { image: "View", video: "Play", youtube: "Play", link: "Open" }[article.media[inView]?.kind ?? "image"]]] : []), ["X", "Open in Steam"]] : [["A", "Enter"]]), ["B", pages.length > 1 ? "Back" : "Exit"], ["Y", "Search"]].map(([k, l]) => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 2.500 * u }}><PadKey k={k} u={u * 0.88} />{l}</span>)}
            <span style={{ marginLeft: "auto", fontSize: 10 * u, opacity: 0.85 }}>Steam Store | {page.kind === "list" ? page.title : page.kind === "news" ? "News" : "Purchases open in Steam"}</span>
          </div>
        </div>
      </>}

      {/* the console's plain dialog: two lines over a veiled screen, the choice in a flat light box (measured on a recording) */}
      {(ask !== null || search) && <div className="dht-psp-dialog" style={{ position: "absolute", inset: 0, background: "rgba(147,162,184,0.9)", animation: "dhtStoreIn 160ms ease-out both", zIndex: 5 }}>
        <div style={{ position: "absolute", left: ox, top: oy, width: 480 * u, height: 272 * u }}>
          <div style={{ ...dialogLine, top: 102 * u }} /><div style={{ ...dialogLine, top: 168 * u }} />
          {ask !== null ? <>
            <div style={{ ...dialogText, top: 122 * u }}>Do you want to exit PlayStation®Store?</div>
            {["Yes", "No"].map((l, i) => <div key={l} role="button" className="dht-psp-dialog-choice" data-selected={ask === i} onClick={() => (i ? setAsk(null) : onClose())} style={{ ...dialogText, left: (i ? 266 : 208.5) * u, width: "auto", top: 151 * u, transform: "translate(-50%,-50%)", padding: `0 ${5 * u}px`, lineHeight: `${14 * u}px`, zIndex: 0 }}>{ask === i && <ChoiceGlow u={u} />}{l}</div>)}
          </> : <>
            <div style={{ ...dialogText, top: 118 * u }}>Enter the name of a game.</div>
            <form onSubmit={(e) => { e.preventDefault(); doSearch(); }}><input ref={box} value={query} onChange={(e) => setQuery(e.target.value)} {...opensKeyboardOnTap} aria-label="Search" autoFocus style={{ position: "absolute", left: 120 * u, width: 240 * u, top: 134 * u, height: 22 * u, boxSizing: "border-box", border: `${1 * u}px solid #fff`, borderRadius: 2 * u, background: "rgba(255,255,255,0.92)", color: "#22314d", fontSize: 13 * u, padding: `0 ${6 * u}px`, fontFamily: "inherit" }} /></form>
          </>}
          <div style={{ ...dialogText, top: 242 * u, display: "flex", justifyContent: "center", gap: 14 * u, fontSize: 12.5 * u }}>
            {(search ? [["A", "Keyboard"], ["Y", "Search"], ["B", "Back"]] : [["A", "Enter"], ["B", "Back"]]).map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u} />)}
          </div>
        </div>
      </div>}
      {film && <NewsVideo media={film} W={W} H={H} u={u} onClose={() => { setFilm(null); if (scrollBox.current) measure(scrollBox.current); }} />}
      {shots && <PspPhotoViewer list={shots.urls.map((url) => ({ appid: 0, url, created: 0, caption: "", w: 0, h: 0 }))} index={shots.at} tint="12,40,92" W={W} H={H} u={u} onClose={() => setShots(null)} />}
    </div>
  );
}
