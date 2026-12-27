// Steam's texts: plain ones, licence agreements, and announcements in Steam's markup (BBCode with a few elements of its own).
/** &amp; and the like → the letters. */
export const entities = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(?:x([\da-f]{1,6})|(\d{1,7}));/gi, (_, hex, n) => { const c = hex ? parseInt(hex, 16) : Number(n); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ""; }).replace(/&amp;/g, "&");
/** An announcement without its markup. */
export const plain = (s: string) => entities(s
  .replace(/\{STEAM_CLAN_[A-Z_]*IMAGE\}\S*/g, "").replace(/\[img[^\]]*\][\s\S]*?\[\/img\]/gi, "").replace(/\[previewyoutube[^\]]*\][\s\S]*?\[\/previewyoutube\]/gi, "")
  .replace(/\[\*\]|\[li\]|<li>/gi, "\n• ").replace(/\[\/?(p|h\d|list|olist|tr|table|quote|hr)[^\]]*\]|<\/?(p|br|h\d|ul|ol|div)[^>]*>/gi, "\n").replace(/\[\/?[a-z][^\]]*\]/gi, "").replace(/<[^>]+>/g, ""))
  .replace(/\\\[/g, "[").replace(/[ \t]+\n/g, "\n").replace(/•\s*\n+/g, "• ").replace(/\n{3,}/g, "\n\n").trim();
/** A licence agreement: Steam sends it with its own [tags]. */
export const plainTerms = (t: string) => entities(t.replace(/\r/g, "").replace(/\[\*\]/g, "• ").replace(/\[img\][^[]*\[\/img\]/gi, "").replace(/\[\/?(?:h[1-6]|b|i|u|p|list|olist|url|strike|spoiler|code|quote|table|tr|td|th|hr|noparse|\/\*)(?:=[^\]]*)?\]/gi, "")
  .replace(/<br\s*\/?>/gi, "\n")).replace(/\n{3,}/g, "\n\n").trim();

// ───────────── announcements ─────────────
/** One element with what is in it, or a text. Whatever is not known stays a text. */
export type Node = string | { tag: string; at: Record<string, string>; kids: Node[] };
/** What can be opened in an article, in reading order. */
export type NewsMedia = { kind: "image"; url: string; at: number } | { kind: "video"; urls: string[]; poster?: string; loop: boolean } | { kind: "youtube"; id: string } | { kind: "link"; url: string };

const CLAN = "https://clan.fastly.steamstatic.com/images";
const NAMES = "p|br|h[1-6]|b|strong|i|em|u|strike|s|url|a|list|ul|olist|ol|\\*|li|img|previewyoutube|video|hr|quote|blockquote|code|table|tr|th|td|carousel|spoiler|dynamiclink|noparse|center|div|span";
const TOKEN = new RegExp(`\\\\([\\[\\]])|\\[(/?)(${NAMES})(?=[\\s=\\]])((?:"[^"]*"|[^\\]"])*)\\]|<(/?)(${NAMES.replace("|\\*", "")})(?=[\\s/>])((?:"[^"]*"|[^>"])*)>`, "gi");
const SAME: Record<string, string> = { strong: "b", em: "i", s: "strike", a: "url", ul: "list", ol: "olist", li: "*", blockquote: "quote", h4: "h3", h5: "h3", h6: "h3", div: "p" };
const BLOCK = new Set(["p", "h1", "h2", "h3", "list", "olist", "img", "previewyoutube", "video", "hr", "quote", "table", "carousel", "dynamiclink", "center"]);
const attributes = (s: string): Record<string, string> => {
  const out: Record<string, string> = {}, main = /^\s*=\s*(?:"([^"]*)"|(\S+))/.exec(s);
  if (main) out[""] = entities(main[1] ?? main[2]);
  for (const m of s.slice(main?.[0].length ?? 0).matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g)) out[m[1].toLowerCase()] = entities(m[2] ?? m[3] ?? m[4] ?? "");
  return out;
};
/** An address of Steam's markup; "" for anything that is not a web address. */
export const address = (s = "") => { const v = s.trim().replace(/^\{STEAM_CLAN_(?:LOC_)?IMAGE\}/, CLAN).replace(/^\/\//, "https://"); return /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : ""; };

export function parse(raw: string): Node[] {
  const root = { tag: "", at: {}, kids: [] as Node[] }, open: Exclude<Node, string>[] = [root];
  const top = () => open[open.length - 1], say = (s: string) => { if (s) top().kids.push(entities(s)); };
  const close = (tag: string) => { for (let i = open.length - 1; i > 0; i--) if (open[i].tag === tag) { open.length = i; return; } };
  let from = 0, asIs = false; // (inside [noparse]: brackets are only brackets)
  for (const m of raw.matchAll(TOKEN)) {
    say(raw.slice(from, m.index)); from = m.index! + m[0].length;
    if (m[1]) { say(m[1]); continue; }
    if (asIs) { if (/^\[\/noparse/i.test(m[0])) asIs = false; else say(m[0]); continue; }
    const name = (m[3] ?? m[6]).toLowerCase(), tag = SAME[name] ?? name, end = !!(m[2] ?? m[5]), at = attributes((m[4] ?? m[7] ?? "").replace(/\/$/, ""));
    if (tag === "br") { if (!end) say("\n"); continue; }
    if (tag === "noparse") { asIs = !end; continue; }
    if (tag === "span") continue;
    if (end) { close(tag); continue; }
    if (tag === "*") { // a new entry ends the one before it, but not one of a list around this list
      for (let i = open.length - 1; i > 0 && open[i].tag !== "list" && open[i].tag !== "olist"; i--) if (open[i].tag === "*") { open.length = i; break; }
    }
    const n = { tag, at, kids: [] as Node[] };
    top().kids.push(n);
    if (tag !== "hr" && !(tag === "img" && at.src !== undefined && m[6])) open.push(n); // (HTML's img has no end)
  }
  say(raw.slice(from));
  return root.kids;
}
export const words = (kids: Node[]): string => kids.map((k) => (typeof k === "string" ? k : words(k.kids))).join("");
export const isBlock = (n?: Node): boolean => typeof n === "object" && (BLOCK.has(n.tag) || n.kids.some(isBlock));
/** "https://store.steampowered.com/app/435150/Divinity_Original_Sin_2/" → "Divinity Original Sin 2" and the site. */
export function linkText(url: string): [string, string] {
  try {
    const x = new URL(url), site = x.hostname.replace(/^www\./, ""), app = /\/app\/\d+\/([^/?#]+)/.exec(x.pathname);
    const name = app ? decodeURIComponent(app[1]).replace(/_+/g, " ").trim() : "";
    return name ? [name, site.includes("steam") ? "Steam Store" : site] : [site + (x.pathname.length > 1 ? decodeURIComponent(x.pathname).replace(/\/$/, "") : ""), site];
  } catch { return [url, ""]; }
}
const tubeId = (v = "") => /^[\w-]{6,20}/.exec(v)?.[0] ?? "";

export function read(raw: string) {
  const media: NewsMedia[] = [], images: string[] = [], where = new Map<Node, number>();
  const picture = (n: Exclude<Node, string>) => address(n.at.src ?? n.at[""] ?? words(n.kids));
  const add = (n: Node, m: NewsMedia) => { where.set(n, media.length); media.push(m); };
  const walk = (n: Node) => {
    if (typeof n === "string") return;
    if (n.tag === "img") { const url = picture(n); if (url) { add(n, { kind: "image", url, at: images.length }); images.push(url); } return; }
    if (n.tag === "carousel") { // one picture on the page, all of them in the viewer
      const urls: string[] = [], find = (k: Node) => { if (typeof k === "string") return; if (k.tag === "img") { const url = picture(k); if (url) urls.push(url); } else k.kids.forEach(find); };
      find(n); n.at.count = String(urls.length);
      if (urls.length) { add(n, { kind: "image", url: urls[0], at: images.length }); images.push(...urls); }
      return;
    }
    if (n.tag === "video") {
      const urls = [n.at.webm, n.at.mp4, n.at.src ?? words(n.kids)].map(address).filter(Boolean);
      if (urls.length) add(n, { kind: "video", urls, poster: address(n.at.poster) || undefined, loop: n.at.autoplay === "true" || n.at.controls === "false" });
      return;
    }
    if (n.tag === "previewyoutube") { const id = tubeId(n.at[""] ?? words(n.kids)); if (id) add(n, { kind: "youtube", id }); return; }
    if (n.tag === "dynamiclink") {
      const url = address(n.at.href ?? n.at[""]), tube = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|shorts\/|embed\/))([\w-]{6,20})/.exec(url)?.[1];
      if (tube) add(n, { kind: "youtube", id: tube }); else if (url) add(n, { kind: "link", url });
      return;
    }
    n.kids.forEach(walk);
  };
  const nodes = parse(raw);
  nodes.forEach(walk);
  return { nodes, media, images, where };
}
