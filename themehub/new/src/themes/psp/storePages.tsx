// The pages of the PlayStation Store: a list, an item, a piece of news.
import type { CSSProperties, RefObject } from "react";
import type { Library } from "../../library";
import type { StoreDetails, StoreItem } from "../../store";
import { priceOf } from "./money";
import { newsDate, NewsItem } from "./news";
import { Article, NewsBody } from "./newsBody";
import { atOf, Bar, clamp, panel, Pic, ring, ScrollBar, useDetails } from "./storeParts";
import { cut } from "./ui";

export interface ListPage { kind: "list"; title: string; /** 0 = Game, 1 = Wishlist */ tab: 0 | 1; items: StoreItem[] | null; error?: string; sel: number }
export interface NewsPage { kind: "news"; news: NewsItem }
export interface ItemPage { kind: "item"; it: StoreItem; details: StoreDetails | null; failed?: boolean; btn: number; reading: boolean }
export type Page = { kind: "home" } | ListPage | NewsPage | ItemPage;

/** The selected item on the left, four rows on the right. */
export function StoreList({ page, active, lib, u, onOpen, onSelect }: { page: ListPage; /** the rows have the cursor, not the header */ active: boolean; lib: Library; u: number; onOpen: (it: StoreItem) => void; onSelect: (i: number) => void }) {
  const at = atOf(u), cur = page.items?.[page.sel], info = useDetails(cur);
  return <>
    <div style={{ ...at(11.7, 29, 255.5, 216), background: "linear-gradient(135deg, #1587d8, #0567ba 55%, #0a70c4 80%, #7cc3f2)", borderRadius: 3 * u, border: `${0.7 * u}px solid #48a5e6`, color: "#fff" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 84 * u, height: 0.7 * u, background: "rgba(150,210,250,0.7)" }} />
      {cur ? <>
        <Pic key={cur.id} src={cur.header} style={{ position: "absolute", left: 4.5 * u, top: 4.5 * u, width: 77 * u, height: 75 * u }} />
        <div style={{ position: "absolute", left: 87 * u, right: 5 * u, top: 4 * u, fontSize: 11.5 * u, lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, whiteSpace: "normal", maxHeight: 28 * u, overflow: "hidden" }}>{cur.name}</div>
          <div style={{ ...cut, marginTop: 1 * u }}>{info?.publishers[0] ?? info?.developers[0] ?? ""}</div>
          <div style={{ marginTop: 5 * u, fontWeight: 700 }}>{cur.discount ? <span style={{ background: "#f2c53a", color: "#3a2a00", borderRadius: 2 * u, padding: `0 ${3 * u}px`, marginRight: 4 * u }}>-{cur.discount}%</span> : null}{lib.byId.has(cur.id) ? "In your library" : priceOf(cur)}</div>
        </div>
        <div style={{ position: "absolute", left: 4.5 * u, right: 6 * u, top: 89 * u, whiteSpace: "normal", fontSize: 11 * u, lineHeight: `${12.4 * u}px`, display: "-webkit-box", WebkitLineClamp: 9, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{info?.short ?? ""}</div>
      </> : <div style={{ position: "absolute", inset: 8 * u, whiteSpace: "normal", fontSize: 12 * u, lineHeight: 1.4 }}><b>{page.title}</b><br />{!page.items ? "Please wait..." : page.error ?? "There are no items."}</div>}
    </div>
    {(() => {
      const items = page.items ?? [], from = clamp(page.sel - 1, 0, Math.max(0, items.length - 4)), pagesOf = Math.max(1, Math.ceil(items.length / 4));
      return <>
        {items.slice(from, from + 4).map((it, k) => {
          const i = from + k, on = active && i === page.sel;
          return <div key={it.id} role="button" className="dht-psp-store-row" data-selected={on} onClick={() => (i === page.sel ? onOpen(it) : onSelect(i))}
            style={{ ...at(276.5, 30 + k * 45.200, 192.5, 42), ...panel(u), background: "linear-gradient(rgba(2,14,58,0.95), rgba(3,16,60,0.92) 60%, rgba(26,58,110,0.9))", ...ring(on, u) }}>
            <Pic src={it.header} style={{ position: "absolute", left: 2 * u, top: 2 * u, width: 38 * u, height: 38 * u, borderRadius: 2 * u }} />
            <div style={{ ...cut, position: "absolute", left: 45 * u, right: 5 * u, top: 6 * u, fontSize: 11.5 * u, color: "#eaf4ff" }}>{it.name}</div>
            <div style={{ ...cut, position: "absolute", left: 45 * u, right: 5 * u, top: 22 * u, fontSize: 10 * u, color: "#8fc4f2" }}>{it.discount ? `-${it.discount}%  ` : ""}{priceOf(it)}</div>
          </div>;
        })}
        {!!items.length && <div style={{ ...at(278, 213, 60, 12), fontSize: 10.5 * u, color: "#dcebfa", textAlign: "center", background: "rgba(2,14,58,0.6)", lineHeight: `${12 * u}px` }}>{Math.floor(page.sel / 4) + 1}/{pagesOf}</div>}
        {from + 4 < items.length && <div style={{ ...at(368, 215, 7, 5), background: "#cfe4f8", clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />}
      </>;
    })()}
  </>;
}

/** An announcement of a game. */
export function StoreNews({ news, article, bar, view, u, onScroll, onSize, onOpen }: { news: NewsItem; article: Article; bar: Bar; view: RefObject<HTMLDivElement | null>; u: number; onScroll: (e: HTMLElement) => void; onSize: () => void; onOpen: (i: number) => void }) {
  const at = atOf(u);
  return <div className="dht-psp-store-article" style={{ ...at(11, 26, 458, 218), ...panel(u), color: "#dcebfa" }}>
    <div style={{ ...cut, position: "absolute", left: 12 * u, right: 62 * u, top: 8 * u, fontSize: 12.5 * u, color: "#eaf4ff" }}>{news.title}</div>
    <div style={{ ...cut, position: "absolute", left: 12 * u, right: 62 * u, top: 23 * u, fontSize: 11 * u, color: "#57a6e6" }}>{news.game}</div>
    <div style={{ position: "absolute", right: 12 * u, top: 14 * u, fontSize: 11 * u, color: "#4f9fe0" }}>{newsDate(news)}</div>
    <div style={{ position: "absolute", left: 5.5 * u, right: 5.5 * u, top: 39 * u, height: Math.max(1, 0.6 * u), background: "rgba(170,205,240,0.7)" }} />
    <ScrollBar x={6} y={47} h={160} bar={bar} u={u} />
    <div ref={view} onScroll={(e) => onScroll(e.currentTarget)} style={{ position: "absolute", left: 14 * u, right: 6 * u, top: 44 * u, bottom: 6 * u, overflow: "hidden", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11.5 * u, lineHeight: `${15.4 * u}px`, padding: `${3 * u}px ${5 * u}px` }}>{article.nodes.length ? <NewsBody article={article} u={u} onSize={onSize} onOpen={onOpen} /> : "Read this news on Steam."}</div>
  </div>;
}

/** An item: its buttons on the left, the text on the right. */
export function StoreItemPage({ page, active, owned, buttons, bar, view, u, onScroll, onPress }: { page: ItemPage; active: boolean; owned: boolean; buttons: { label: string }[]; bar: Bar; view: RefObject<HTMLDivElement | null>; u: number; onScroll: (e: HTMLElement) => void; onPress: (i: number) => void }) {
  const at = atOf(u);
    const d = page.details, price = owned ? "Owned" : d?.free ? "Free" : d?.priceText || priceOf(page.it);
    const line: CSSProperties = { position: "absolute", left: 5.5 * u, right: 5.5 * u, height: Math.max(1, 0.6 * u), background: "rgba(170,205,240,0.7)" };
    return <div style={{ ...at(11, 26, 458, 218), ...panel(u), color: "#dcebfa" }}>
      <div style={{ ...line, top: 7.5 * u }} /><div style={{ ...line, top: 39 * u }} />
      <div style={{ ...cut, position: "absolute", left: 8.500 * u, right: 62 * u, top: 10 * u, fontSize: 11.5 * u, color: "#57a6e6" }}>{page.it.name}</div>
      <div style={{ ...cut, position: "absolute", left: 8.500 * u, right: 62 * u, top: 23 * u, fontSize: 11 * u, color: "#3f86c6" }}>{d?.publishers[0] ?? d?.developers[0] ?? ""}</div>
      {price && <div className="dht-psp-store-price" style={{ position: "absolute", right: 8 * u, top: 15.5 * u, height: 15 * u, lineHeight: `${15 * u}px`, padding: `0 ${5 * u}px`, borderRadius: 3.5 * u, background: "linear-gradient(#ffdf6a, #edb521)", color: "#33260a", fontSize: 11 * u, fontWeight: 700 }}>{d?.discount && !owned ? `-${d.discount}%  ` : ""}{price}</div>}
      <Pic src={page.it.header} style={{ position: "absolute", left: 23 * u, top: 52 * u, width: 72 * u, height: 70 * u, borderRadius: 5 * u }} />
      {buttons.map((b, i) => (
        <div key={b.label} role="button" className="dht-psp-store-button" data-selected={active && !page.reading && i === page.btn} onClick={() => onPress(i)}
          style={{ position: "absolute", left: 5.500 * u, top: (134 + i * 23) * u, width: 107 * u, height: 17 * u, lineHeight: `${17 * u}px`, textAlign: "center", fontSize: 11.5 * u, borderRadius: 3 * u, color: "#fff3d2", background: "linear-gradient(#f3a21d, #d97f06)", ...ring(active && !page.reading && i === page.btn, u) }}>{b.label}</div>
      ))}
      <ScrollBar x={118.5} y={53} h={151} bar={bar} u={u} />
      <div ref={view} className="dht-psp-store-text" onScroll={(e) => onScroll(e.currentTarget)} style={{ position: "absolute", left: 128 * u, right: 4 * u, top: 44 * u, bottom: 4 * u, overflow: "hidden", whiteSpace: "pre-wrap", fontSize: 11.5 * u, lineHeight: `${15.400 * u}px`, padding: `${3 * u}px ${5 * u}px`, borderRadius: 3 * u, ...(active && page.reading ? { boxShadow: `inset 0 0 0 ${1.4 * u}px #e9f5ff` } : {}) }}>
        {!d ? (page.failed ? "The details of this item could not be loaded." : "Please wait...") : <>
          {d.metacritic ? <div style={{ display: "inline-block", border: `${1.500 * u}px solid #fff`, background: "#fff", color: "#111", textAlign: "center", lineHeight: 1.05, marginBottom: 6 * u }}><div style={{ fontSize: 22 * u, fontWeight: 900, border: `${1.5 * u}px solid #111`, padding: `${3 * u}px ${5 * u}px` }}>{d.metacritic}</div><div style={{ fontSize: 5.5 * u, fontWeight: 800 }}>METASCORE</div></div> : null}
          <div>{[d.genres.join(", "), d.release].filter(Boolean).join("\n")}</div>
          <div style={{ marginTop: 10 * u }}>{d.description || d.short}</div>
        </>}
      </div>
    </div>;
}
