// The console's control panel: rows of symbols over a picture, a video or the music player.
import { CSSProperties, ReactNode, useState } from "react";
import { playSound } from "../../steam";
import { FADE_IN, FadeIn, pspText } from "./ui";

export interface PanelItem { id: string; label: string; hint?: ReactNode; icon: ReactNode; w?: number; off?: boolean; on?: boolean; run: () => void }
const P = (d: string, stroke = false) => <svg viewBox="0 0 24 24" width="100%" height="100%"><path d={d} {...(stroke ? { fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } : { fill: "currentColor" })} /></svg>;
const word = (t: string, frame = true) => <svg viewBox="0 0 48 24" width="100%" height="100%"><rect x="1" y="4" width="46" height="16" rx="8" fill={frame ? "currentColor" : "none"} /><text x="24" y="16.500" textAnchor="middle" fontSize="12" fontWeight="800" fill="#7a5a4a">{t}</text></svg>;
export const SYMBOL = {
  prevAlbum: P("M2 5h8l2 3h10v12H2zM8 12.800v2.400h8v-2.400z"), nextAlbum: P("M2 5h8l2 3h10v12H2zM10.800 10v2.800H8v2.400h2.800V18h2.400v-2.800H16v-2.400h-2.800V10z"),
  prev: P("M2 5h2.500v14H2zM13.500 5v14L5 12zM22.500 5v14L14 12z"), next: P("M22 5h-2.500v14H22zM10.500 5v14l8.500-7zM1.500 5v14L10 12z"),
  rewind: P("M12 6v12L2.500 12zM21.500 6v12L12 12z"), forward: P("M12 6v12l9.500-6zM2.500 6v12L12 12z"),
  play: P("M5 3.500v17L21 12z"), pause: P("M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"), stop: P("M4.500 4.500h15v15h-15z"),
  repeat: P("M6 17.500H5a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4h-7M15 14l-3.500 3.500L15 21", true), shuffle: word("SHUF"), clear: word("CLEAR"),
  clock: P("M12 2.500a9.500 9.500 0 1 0 .01 0M12 6.500V12l4 2.500", true), info: P("M3 4h18v16H3zM12 10.500V16M12 7.500v.01", true),
  // the video player's and photo viewer's own
  scenes: P("M3 19.500v-4.500M3 15a7 7 0 0 1 7-7h4M12.500 3.500 17.500 8l-5 4.500M8 19.500h3.500M14.500 19.500H21", true), goTo: P("M2.500 19.500C3 11.500 7 8 13 7.800V3.500l8.500 7-8.500 7v-4.700c-5-.2-8 1.600-10.500 6.700z"),
  note: P("M9 2.500c.6 4.500 7 5.500 5.600 11.500-.2-2.500-1.800-4-3.400-4.800V18a4 3.300 0 1 1-2.200-3z"), subtitle: <svg viewBox="0 0 24 24" width="100%" height="100%"><path fill="currentColor" d="M5 4.500h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-9L6 21.500v-3H5a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z" /><path d="M6.500 14.500h.01M10.200 14.500h.01M13.900 14.500h.01M17.600 14.500h.01" stroke="#222" strokeWidth="2" strokeLinecap="round" /></svg>,
  display: <svg viewBox="0 0 24 24" width="100%" height="100%"><rect x="2" y="3.500" width="20" height="17" rx="4.500" fill="none" stroke="currentColor" strokeWidth="2.200" /><path d="M8 11v5.500M8 7.500v.01M12 12h6M15 9v6" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" /></svg>,
  help: P("M7 8a5 5 0 1 1 7.400 4.300C12.700 13.300 12 14 12 16M12 20.500v.01", true), slow: P("M4 5h3.200v14H4zM9.500 5v14L21 12z"), frame: P("M1.500 5h3v14h-3zM7 5h3v14H7zM12.500 5v14L23 12z"),
  faster: P("M3 3.500v15L17 11zM17.500 15.500h2v2.500H22v2h-2.500v2.500h-2V20H15v-2h2.500z"), slower: P("M3 3.500v15L17 11zM15 18h7v2h-7z"), ab: <svg viewBox="0 0 34 24" width="100%" height="100%"><text x="17" y="18.500" textAnchor="middle" fontSize="18.500" fontWeight="600" fill="currentColor">A-B</text></svg>,
  send: P("M12 2 20 10.500h-5V17H9v-6.500H4zM3 15.500h3v4h12v-4h3V22.500H3z"),
  viewMode: P("M2 5h20v14H2zM6.500 5v14M17.500 5v14", true), zoomOut: <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M15 15l6 6" stroke="currentColor" strokeWidth="4.200" strokeLinecap="round" /><path fillRule="evenodd" fill="currentColor" d="M9.500 2a7.500 7.500 0 1 0 .01 0zM5.500 8.300h8v2.400h-8z" /></svg>, zoomIn: <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M15 15l6 6" stroke="currentColor" strokeWidth="4.200" strokeLinecap="round" /><path fillRule="evenodd" fill="currentColor" d="M9.500 2a7.500 7.500 0 1 0 .01 0zM5.500 8.300h2.800V5.500h2.400v2.800h2.800v2.400h-2.800v2.800H8.300v-2.800H5.500z" /></svg>, zoomOne: <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M15 15l6 6" stroke="currentColor" strokeWidth="4.200" strokeLinecap="round" /><path fillRule="evenodd" fill="currentColor" d="M9.500 2a7.500 7.500 0 1 0 .01 0zM5.800 6.500h7.400v2.100H5.800zM5.800 10.400h7.400v2.100H5.800z" /></svg>,
  // short, thick arrows that curl down to their side, as on the console
  left: <svg viewBox="0 0 24 24" width="100%" height="100%"><g><path d="M18.500 2.600C12.500 3.400 9.800 8 10.600 15.500" fill="none" stroke="currentColor" strokeWidth="4.400" /><path d="M4.200 15.600 17.400 12.800 14.600 23.200z" fill="currentColor" /></g></svg>, right: <svg viewBox="0 0 24 24" width="100%" height="100%"><g transform="matrix(-1 0 0 1 24 0)"><path d="M18.500 2.600C12.500 3.400 9.800 8 10.600 15.500" fill="none" stroke="currentColor" strokeWidth="4.400" /><path d="M4.200 15.600 17.400 12.800 14.600 23.200z" fill="currentColor" /></g></svg>,
  arrowUp: P("M12 2.500 21 12h-5.500v9.500h-7V12H3z"), arrowDown: P("M12 21.500 3 12h5.500V2.500h7V12H21z"), arrowLeft: P("M2.500 12 12 3v5.500h9.500v7H12V21z"), arrowRight: P("M21.500 12 12 21v-5.500H2.500v-7H12V3z"),
};

/** The console's control panel: rows of symbols over the picture, the name of the chosen one below them. Returns the view and an input handler. */
export function useControlPanel(rows: PanelItem[][], start: string, onClose: () => void) {
  const [id, setId] = useState(start);
  const flat = rows.flat(), cur = flat.find((x) => x.id === id) ?? flat[0];
  const r = rows.findIndex((x) => x.includes(cur));
  const handle = (btn: string): boolean => {
    const row = rows[r], i = row.indexOf(cur);
    const go = (x?: PanelItem) => { if (x && x !== cur) { setId(x.id); playSound("move"); } };
    if (btn === "left") go(row[i - 1]);
    else if (btn === "right") go(row[i + 1]);
    else if (btn === "up" || btn === "down") {
      const to = rows[r + (btn === "up" ? -1 : 1)];
      // the symbol nearest to the one above or below (rows are centred)
      const x = i - (row.length - 1) / 2;
      if (to) go(to[Math.max(0, Math.min(to.length - 1, Math.round(x + (to.length - 1) / 2)))]);
    } else if (btn === "a") { if (!cur.off) { cur.run(); playSound("select"); } }
    else if (btn === "b" || btn === "y") onClose();
    return true;
  };
  /** `film`: as over a picture or a video, whose rows stand further apart and whose symbols are grey. */
  const view = (u: number, style: CSSProperties, film = false) => (
    <div className="dht-psp-panel" style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", gap: (film ? 12 : 8) * u, color: "#fff", animation: FADE_IN, ...style }}>
      <FadeIn /><style>{"@keyframes dhtPspPick{from{filter:drop-shadow(0 0 1px #fff)}to{filter:drop-shadow(0 0 7px #fff) drop-shadow(0 0 3px #fff)}}"}</style>
      {rows.map((row, k) => (
        <div key={k} style={{ display: "flex", alignItems: "center", gap: 12 * u }}>
          {row.map((x) => (
            <div key={x.id} role="button" aria-label={x.label} aria-disabled={x.off || undefined} aria-pressed={x.on} data-selected={x === cur} onClick={() => { setId(x.id); if (!x.off) x.run(); }}
              style={{ width: (x.w ?? 20) * u, height: 20 * u, color: film && !(x === cur || x.on) ? (x.off ? "#8d8d8d" : "#b9b9b9") : undefined, opacity: film ? (x.off ? 0.6 : 1) : x.off ? 0.35 : x === cur || x.on ? 1 : 0.62, filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.6))", animation: x === cur ? "dhtPspPick 604ms linear infinite alternate" : undefined }}>{x.icon}</div>
          ))}
        </div>
      ))}
      <div className="dht-psp-panel-name" style={{ ...pspText, fontSize: 14 * u, lineHeight: 1.1, ...(film ? { display: "flex", alignItems: "center", gap: 4 * u, marginTop: 5 * u, fontSize: 15 * u } : {}) }}>{cur.label}{cur.hint}</div>
    </div>
  );
  return { handle, view };
}
