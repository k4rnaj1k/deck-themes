// A Steam announcement as it was written: headings, lists, bold text, links, pictures and videos.
import { CSSProperties, memo, ReactNode, useMemo } from "react";
import { address, isBlock, linkText, Node, read, words } from "./markup";

export type Article = ReturnType<typeof read>;
export const useArticle = (raw: string): Article => useMemo(() => read(raw), [raw]);

/** The article. It is drawn once; which picture is in view is set on the element itself while scrolling (data-on). */
export const NewsBody = memo(function NewsBody({ article, u, onSize, onOpen }: { article: Article; u: number; /** a picture has got its size */ onSize: () => void; onOpen: (i: number) => void }) {
  const badge = (size: number) => <span style={{ position: "absolute", left: "50%", top: "50%", width: size, height: size, margin: `${-size / 2}px 0 0 ${-size / 2}px`, borderRadius: "50%", background: "rgba(4,16,52,0.72)", boxShadow: `0 0 0 ${1.1 * u}px rgba(233,245,255,0.95)` }}><span style={{ position: "absolute", left: "38%", top: "28%", width: "36%", height: "44%", background: "#fff", clipPath: "polygon(0 0, 100% 50%, 0 100%)" }} /></span>;
  const frame = (i: number, key: number, kids: ReactNode, style: CSSProperties = {}) => (
    <div key={key} role="button" className="dht-psp-news-media" data-media={i} data-kind={article.media[i].kind} onClick={() => onOpen(i)} style={{ position: "relative", width: "fit-content", maxWidth: "100%", margin: `${4 * u}px auto`, borderRadius: 2 * u, lineHeight: 0, ...style }}>{kids}</div>
  );
  const drop = (e: { currentTarget: HTMLElement }) => { const box = e.currentTarget.closest<HTMLElement>("[data-media]"); if (box) box.style.display = "none"; onSize(); };
  const still = (url: string) => <img src={url} alt="" decoding="async" loading="lazy" onLoad={(e) => { e.currentTarget.style.minHeight = e.currentTarget.style.minWidth = ""; onSize(); }} onError={drop} style={{ display: "block", maxWidth: "100%", maxHeight: 172 * u, minHeight: 60 * u, minWidth: 106 * u, borderRadius: 2 * u, objectFit: "contain" }} />;
  const wide: CSSProperties = { position: "relative", display: "block", width: 300 * u, maxWidth: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 2 * u, background: "#04113c" };

  const draw = (kids: Node[], inside = ""): ReactNode[] => kids.map((n, k) => {
    if (typeof n === "string") { // line breaks beside a block would double its margin
      let s = inside === "list" ? n.trim() : n;
      if (isBlock(kids[k - 1]) || (k === 0 && inside === "*")) s = s.replace(/^\s*\n+/, "").replace(/^\s+$/, "");
      if (isBlock(kids[k + 1]) || (k === kids.length - 1 && (inside === "*" || inside === "p"))) s = s.replace(/\s*\n+\s*$/, "");
      return s.replace(/\n{3,}/g, "\n\n") || null;
    }
    const all = () => draw(n.kids, n.tag === "olist" || n.tag === "tr" || n.tag === "table" ? "list" : n.tag), i = article.where.get(n);
    switch (n.tag) {
      case "p": return n.kids.length ? <div key={k} style={{ margin: inside === "*" || inside === "td" ? 0 : `0 0 ${3.5 * u}px`, textAlign: n.at.align === "center" ? "center" : undefined }}>{all()}</div> : <div key={k} style={{ height: 3 * u }} />;
      case "center": return <div key={k} style={{ textAlign: "center" }}>{all()}</div>;
      case "h1": case "h2": case "h3": { const size = n.tag === "h1" ? 15 : n.tag === "h2" ? 13.8 : 12.6; return <div key={k} className="dht-psp-news-head" style={{ fontSize: size * u, lineHeight: 1.25, color: "#7fc4f7", margin: `${6 * u}px 0 ${3 * u}px`, ...(n.tag === "h3" ? {} : { borderBottom: `${0.6 * u}px solid rgba(160,200,240,0.4)`, paddingBottom: 1.5 * u }) }}>{all()}</div>; }
      case "b": return <b key={k} style={{ color: "#fff" }}>{all()}</b>;
      case "i": return <i key={k}>{all()}</i>;
      case "u": return <u key={k}>{all()}</u>;
      case "strike": return <s key={k} style={{ opacity: 0.7 }}>{all()}</s>;
      case "url": return n.kids.some(isBlock) ? <div key={k}>{all()}</div> : <span key={k} style={{ color: "#7fc4f7", textDecoration: "underline" }}>{n.kids.length && !/^\s*https?:\/\/\S+\s*$/i.test(words(n.kids)) ? all() : linkText(address(n.at[""] ?? n.at.href) || words(n.kids).trim())[0]}</span>;
      case "spoiler": return <span key={k} style={{ background: "rgba(120,170,220,0.22)", borderRadius: 1.5 * u, padding: `0 ${2 * u}px` }}>{all()}</span>;
      case "code": return <code key={k} style={{ fontFamily: "monospace", fontSize: "0.9em", background: "rgba(0,0,0,0.4)", borderRadius: 1.5 * u, padding: `0 ${2 * u}px` }}>{all()}</code>;
      case "quote": return <div key={k} style={{ borderLeft: `${1.6 * u}px solid #57a6e6`, padding: `${1 * u}px 0 ${1 * u}px ${6 * u}px`, margin: `${3 * u}px 0`, opacity: 0.92 }}>{all()}</div>;
      case "hr": return <div key={k} style={{ height: Math.max(1, 0.6 * u), background: "rgba(170,205,240,0.6)", margin: `${6 * u}px 0` }} />;
      case "list": case "olist": { let no = 0; return <div key={k} className="dht-psp-news-list" style={{ margin: `${1.5 * u}px 0 ${4 * u}px` }}>{n.kids.map((x, j) => (typeof x === "string" ? x.trim() || null : x.tag !== "*" ? <div key={j} style={{ paddingLeft: 11 * u }}>{draw([x])}</div>
        : <div key={j} style={{ position: "relative", padding: `0 0 ${1.2 * u}px ${(n.tag === "olist" ? 15 : 11) * u}px` }}><span style={{ position: "absolute", left: 2 * u, color: "#7fc4f7" }}>{n.tag === "olist" ? `${++no}.` : "•"}</span>{draw(x.kids, "*")}</div>))}</div>; }
      case "*": return <div key={k}>• {all()}</div>;
      case "table": return <table key={k} style={{ borderCollapse: "collapse", margin: `${4 * u}px 0`, maxWidth: "100%" }}><tbody>{n.kids.filter((x) => typeof x === "object").map((x, j) => draw([x], "list")[0] ?? <tr key={j} />)}</tbody></table>;
      case "tr": return <tr key={k}>{n.kids.filter((x) => typeof x === "object").map((x, j) => { const c = x as Exclude<Node, string>, T = c.tag === "th" ? "th" : "td"; return <T key={j} style={{ border: `${Math.max(1, 0.5 * u)}px solid rgba(160,200,240,0.45)`, padding: `${1.5 * u}px ${4 * u}px`, textAlign: "left", verticalAlign: "top" }}>{draw(c.kids, "td")}</T>; })}</tr>;
      case "img": return i === undefined ? null : frame(i, k, still((article.media[i] as { url: string }).url));
      case "carousel": return i === undefined ? null : frame(i, k, <>{still((article.media[i] as { url: string }).url)}<span style={{ position: "absolute", right: 4 * u, bottom: 4 * u, padding: `0 ${4 * u}px`, lineHeight: `${12 * u}px`, fontSize: 10 * u, borderRadius: 6 * u, background: "rgba(4,16,52,0.8)", color: "#fff" }}>1/{n.at.count}</span></>);
      case "previewyoutube": case "dynamiclink": case "video": {
        if (i === undefined) return null;
        const m = article.media[i];
        if (m.kind === "youtube") return frame(i, k, <><img src={`https://img.youtube.com/vi/${m.id}/hqdefault.jpg`} alt="" decoding="async" loading="lazy" style={wide} />{badge(30 * u)}</>);
        if (m.kind === "video") return frame(i, k, <><video muted loop playsInline preload="metadata" poster={m.poster} onLoadedMetadata={onSize} style={wide}>{m.urls.map((x) => <source key={x} src={x} />)}</video>{!m.loop && badge(30 * u)}</>);
        if (m.kind !== "link") return null;
        const [name, site] = linkText(m.url);
        return frame(i, k, <><div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#eaf4ff" }}>{name}</div><div style={{ color: "#57a6e6", fontSize: 9.5 * u }}>{site}</div></>, { width: 260 * u, boxSizing: "border-box", margin: `${3 * u}px 0`, padding: `${3 * u}px ${6 * u}px`, lineHeight: `${13 * u}px`, background: "rgba(80,140,210,0.25)" });
      }
      default: return <span key={k}>{all()}</span>;
    }
  });
  return <><style>{`.dht-psp-news-media[data-on=true]{box-shadow:0 0 0 ${1.6 * u}px #e9f5ff,0 0 ${7 * u}px ${2 * u}px rgba(150,215,255,.8)}`}</style>{draw(article.nodes)}</>;
});

/** Marks the picture, video or link in the middle of the view and lets its video run; -1: none in view. */
export function pickMedia(view: HTMLElement): number {
  const all = [...view.querySelectorAll<HTMLElement>("[data-media]")], h = view.clientHeight, box = view.getBoundingClientRect();
  const last = view.scrollTop + h >= view.scrollHeight - 2, line = view.scrollTop < 2 ? 0.3 : last ? 0.7 : 0.5;
  let best: HTMLElement | null = null, least = Infinity;
  for (const e of all) {
    const r = e.getBoundingClientRect(), top = r.top - box.top, bottom = r.bottom - box.top, seen = Math.min(bottom, h) - Math.max(top, 0);
    if (!r.height || seen < Math.min(r.height * 0.6, h * 0.5)) continue;
    const d = Math.abs((top + bottom) / 2 - h * line);
    if (d < least) { least = d; best = e; }
  }
  for (const e of all) {
    const on = e === best;
    if ((e.dataset.on === "true") !== on) e.dataset.on = String(on);
    const v = e.querySelector("video");
    if (v) { if (on && v.paused && v.loop) void v.play().catch(() => {}); else if (!on && !v.paused) v.pause(); }
  }
  return best ? Number(best.dataset.media) : -1;
}
