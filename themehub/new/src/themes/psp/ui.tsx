// What the PSP's pages are drawn with, after firmware 6.61 in the console's 480 × 272 units (`u` = one of them on this screen).
// No firmware pictures: every symbol here is drawn as a path.
import { CSSProperties, ReactNode, useEffect, useState } from "react";
import { getSettings } from "../../settings";

export const pspText: CSSProperties = { fontFamily: "var(--dht-xmb-font, inherit)", color: "var(--dht-xmb-text, #fff)", textShadow: "var(--dht-xmb-text-shadow, 0 1px 2px rgba(0,0,0,0.55))", whiteSpace: "nowrap" };
export const cut: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis" };

/** Small red-on-white format sign at the right end of the focus line ("JPG", "MP3"). */
export function FormatBadge({ text, sound, u, color, style }: { text: string; sound?: boolean; u: number; color: string; style?: CSSProperties }) {
  return (
    <div className="dht-xmb-format" style={{ display: "flex", alignItems: "center", gap: 1.5 * u, ...style }}>
      <span style={{ background: "#fff", color, fontWeight: 800, fontSize: 9 * u, lineHeight: `${11 * u}px`, height: 11.5 * u, minWidth: (sound ? 34 : 20) * u, padding: `0 ${3.5 * u}px`, borderRadius: 2 * u, textAlign: "center", boxShadow: "0 1px 2px rgba(0,0,0,0.3)" }}>{text}</span>
      {sound && <svg viewBox="0 0 6 11" width={6 * u} height={11 * u}><path d="M1 2.5q2 3 0 6M3.4 1q3 4.500 0 9" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" /></svg>}
    </div>
  );
}

/** A track's number in its rounded frame. */
export function TrackNumber({ n, u }: { n: number; u: number }) {
  return <div style={{ ...pspText, width: 32 * u, height: 32 * u, boxSizing: "border-box", border: `${1.6 * u}px solid #fff`, borderRadius: 5 * u, display: "flex", alignItems: "center", justifyContent: "center", fontSize: (n > 99 ? 11 : 14.5) * u, background: "rgba(0,0,0,0.1)", boxShadow: "0 1px 3px rgba(0,0,0,0.35), inset 0 1px 3px rgba(0,0,0,0.25)" }}>{n}</div>;
}

/** The console's button symbols, by where the button sits: Ⓐ = ✕, Ⓑ = ○, Ⓧ = □, Ⓨ = △. */
const PAD: Record<string, string> = { A: "M7 7l10 10M17 7 7 17", B: "M12 5.500a6.500 6.500 0 1 0 .01 0z", X: "M6.500 6.500h11v11h-11z", Y: "M12 5.500l7.200 12.200H4.800z" };
const PAD_NAME: Record<string, string> = { A: "Cross", B: "Circle", X: "Square", Y: "Triangle" };
export function PadKey({ k, u, plain = false }: { k: string; u: number; plain?: boolean }) {
  const d = PAD[k], ring: CSSProperties = plain ? {} : { borderRadius: "50%", background: "radial-gradient(circle at 50% 35%, #3a3a3c, #0c0c0d 70%)", boxShadow: `0 0 0 ${0.9 * u}px rgba(190,190,195,0.8)` };
  if (d) return <span className="dht-psp-pad" role="img" aria-label={PAD_NAME[k]} style={{ display: "inline-flex", flex: "none", width: 12 * u, height: 12 * u, margin: plain ? 0 : `0 ${0.9 * u}px`, ...ring }}><svg viewBox={plain ? "3 3 18 18" : "0 0 24 24"} width="100%" height="100%" style={plain ? { filter: "drop-shadow(0 1px 1px rgba(0,0,0,.6))" } : undefined}><path d={d} fill="none" stroke="#fff" strokeWidth={plain ? 2.2 : 2.6} strokeLinejoin="round" strokeLinecap="round" /></svg></span>;
  return <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 12.5 * u, height: 12.5 * u, borderRadius: 7 * u, boxSizing: "border-box", padding: `0 ${3 * u}px`, background: "#1a1a1a", border: `${0.8 * u}px solid rgba(255,255,255,0.65)`, color: "#fff", fontSize: 8.5 * u, fontWeight: 700, lineHeight: 1, textShadow: "none" }}>{k}</span>;
}
/** A button of the console and what it does, as at the bottom of its pages. */
export const KeyHint = ({ k, label, u, style, className, onClick }: { k: string; label: ReactNode; u: number; style?: CSSProperties; className?: string; onClick?: () => void }) => <span className={className} role={onClick && "button"} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", gap: 3 * u, ...style }}><PadKey k={k} u={u} plain />{label}</span>;

// (the box, its shading and the letters measured on 6.61: 82 × 20.5, 5 from the right, 29.5 from the bottom)
const hintBox = (u: number): CSSProperties => ({ ...pspText, position: "absolute", right: 5 * u, background: "linear-gradient(rgba(76,76,76,0.8), rgba(62,62,62,0.8) 48%, rgba(36,36,36,0.8) 62%, rgba(33,33,33,0.8))", boxShadow: `inset 0 0 ${1.2 * u}px ${0.4 * u}px rgba(20,14,8,0.45)`, borderRadius: 2 * u, padding: `0 ${5 * u}px`, height: 20.5 * u, display: "flex", alignItems: "center", boxSizing: "border-box", fontSize: 14.4 * u, lineHeight: 1, textShadow: `${0.6 * u}px ${u}px ${1.6 * u}px rgba(0,0,0,0.8)`, pointerEvents: "none" });
/** Hints of more than one line (photo viewer, music). */
export const tallHint = (u: number): CSSProperties => ({ ...hintBox(u), height: "auto", display: "block", padding: `${2 * u}px ${5 * u}px`, fontSize: 13 * u, lineHeight: 1.35 });
export const hintRow = (u: number): CSSProperties => ({ display: "flex", alignItems: "center", gap: 4 * u });

/** "Options": the console offers it after 2 s of rest on a row that has some. `away`: the menu it speaks of is open. */
export function PspOptionsHint({ u, on, away }: { u: number; on: boolean; away?: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setShown(!away), away ? 200 : 2000);
    return () => clearTimeout(t);
  }, [on, away]);
  if (!on) return null;
  return <div className="dht-xmb-optionshint" data-shown={shown && !away} style={{ ...hintBox(u), bottom: 29.5 * u, zIndex: 20, opacity: shown && !away ? 1 : 0, transition: shown ? "opacity 200ms linear" : undefined }}><div style={hintRow(u)}>
    <span role="img" aria-label="Triangle" style={{ width: 11 * u, height: 11 * u, flex: "none", borderRadius: "50%", background: "radial-gradient(circle at 50% 20%, #55565a, #17181a 55%, #050505)", boxShadow: `0 0 ${0.8 * u}px rgba(0,0,0,0.7)` }}><svg viewBox="0 0 24 24" width="100%" height="100%" style={{ display: "block" }}><path d="M12 5.200l7.300 12.500H4.700z" fill="none" stroke="#fff" strokeWidth="2.500" strokeLinejoin="round" /></svg></span>Options</div></div>;
}

/** The round wrench in front of every single setting. */
export const Wrench = ({ u }: { u: number }) => (
  <svg viewBox="0 0 24 24" width={24 * u} height={24 * u}><circle cx="12" cy="12" r="11" fill="#f1eceb" /><path d="M17.800 9.600a4.200 4.200 0 0 1-5.500 3.300l-4.700 4.700a1.700 1.700 0 0 1-2.400-2.400l4.700-4.700a4.200 4.200 0 0 1 5.300-5.400l-2.600 2.600.5 2.100 2.100.5z" fill="#6d5a58" /></svg>
);

/** The console's turning ring while something loads. */
export const Spinner = ({ size }: { size: number }) => <span className="dht-psp-spinner" style={{ display: "inline-block", width: size, height: size, flex: "none", borderRadius: "50%", background: "conic-gradient(transparent 12%, #fff)", mask: "radial-gradient(closest-side, transparent 66%, #000 70%)", WebkitMask: "radial-gradient(closest-side, transparent 66%, #000 70%)", animation: "dhtPspTurn 900ms linear infinite" }}><style>{"@keyframes dhtPspTurn{to{transform:rotate(360deg)}}"}</style></span>;

/** The console's plain progress bar: a white frame that fills with white. */
export function PspBar({ value, w, h, u, dim }: { value: number; w: number; h: number; u: number; dim?: boolean }) {
  const line = Math.max(1, Math.round(0.7 * u)), v = Math.max(0, Math.min(1, value));
  return (
    <div className="dht-psp-bar" role="progressbar" aria-valuenow={value < 0 ? undefined : Math.floor(v * 100)} style={{ position: "relative", width: w, height: h, boxSizing: "border-box", border: `${line}px solid rgba(255,255,255,0.9)`, padding: line, background: "rgba(0,0,0,0.28)", boxShadow: `0 ${u * 0.8}px ${u * 1.6}px rgba(0,0,0,0.45)`, opacity: dim ? 0.65 : 1 }}>
      <div style={{ height: "100%", width: "100%", transformOrigin: "0 50%", transform: `scaleX(${v})`, background: "#fff", transition: "transform 400ms linear" }} />
    </div>
  );
}

/** Pages fade in. */
export const FADE_IN = "dhtPspPanel 200ms ease-out both";
export const FadeIn = () => <style>{"@keyframes dhtPspPanel{from{opacity:0}}"}</style>;

/** The panels' glass: the theme's own colour, darkened, solid at the left edge (measured on 6.61). */
export const panelGlass = (c: string) => `linear-gradient(90deg, rgb(${c}) 0, rgb(${c}) 5%, rgba(${c},0.62) 20%)`;
/** How the console marks a choice (menus, value lists, Yes / No): bright at the rim, breathing evenly once in 1.2 s, and at its
 *  brightest right after a move (measured on 6.61). `late`: a panel that is just opening starts dark. */
export const GLOW_CSS = "@keyframes dhtPspRow{0%,100%{opacity:.03}50%{opacity:1}}";
export const glowStyle = (u: number, late = false): CSSProperties => ({ background: "rgba(255,255,255,0.2)", boxShadow: `inset 0 0 ${7 * u}px ${1.2 * u}px rgba(255,255,255,0.62)`, animation: getSettings().animations ? `dhtPspRow 1.2s linear ${late ? 0 : -600}ms infinite` : undefined });
export const ChoiceGlow = ({ u }: { u: number }) => <><style>{GLOW_CSS}</style><span className="dht-psp-rowbar" style={{ position: "absolute", inset: 0, zIndex: -1, ...glowStyle(u) }} /></>;
