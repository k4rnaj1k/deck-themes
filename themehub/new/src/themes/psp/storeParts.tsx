// The parts the PlayStation Store is drawn with; every symbol is drawn here.
import { CSSProperties, ReactNode, useEffect, useState } from "react";
import { Navigation } from "@decky/ui";
import { loadStoreDetails, StoreDetails, StoreItem } from "../../store";
import { SmartArt } from "./art";
import { PSP_FAMILY } from "./font";

export const web = (path: string) => { try { Navigation.NavigateToSteamWeb("https://store.steampowered.com/" + path); } catch { /* no Steam around */ } };
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const text: CSSProperties = { fontFamily: `var(--dht-xmb-font, ${PSP_FAMILY})`, whiteSpace: "nowrap" };

const Shapes = () => ( // the placeholder of a picture that is still loading
  <svg viewBox="0 0 60 60" preserveAspectRatio="xMaxYMid meet" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}><g fill="none" stroke="#d8ebfb" strokeWidth="3" opacity=".85" transform="translate(14 8)"><path d="M4 9l15-4 4 15-15 4zM29 20l9-17 10 15zM10 35l17 13M12 49l13-15" /><circle cx="42" cy="37" r="10" /></g></svg>
);
export const Bag = ({ u }: { u: number }) => <svg viewBox="0 0 12 14" width={8 * u} height={10 * u}><path d="M1 5h10v8H1z" fill="#7fb8ea" /><path d="M3.500 5q0-4 2.500-4t2.500 4" fill="none" stroke="#7fb8ea" strokeWidth="1.200" /><path d="M3 7.200h2v2H3zM7 9.200l1.200-2 1.200 2zM3 10.300l2 2m0-2-2 2" fill="none" stroke="#0a3a80" strokeWidth=".7" /><circle cx="8.200" cy="11.300" r="1" fill="none" stroke="#0a3a80" strokeWidth=".7" /></svg>;
const sym = (d: string) => <svg viewBox="0 0 24 24" width="100%" height="100%"><path d={d} fill="none" stroke="#e6f3ff" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /></svg>;
/** The two shelves and the four tools of the header. */
export const HEAD: { label: string; icon: ReactNode; x: number; w: number }[] = [
  { label: "Game", icon: <svg viewBox="0 0 24 16" width="100%" height="100%"><path d="M6 1h12q3 0 4 5l1.500 7q.5 3-2 2.500L17 11H7l-4.500 4.500Q0 16 .5 13L2 6q1-5 4-5z" fill="#fff" /></svg>, x: 141.6, w: 70 },
  { label: "Wishlist", icon: <svg viewBox="0 0 24 22" width="100%" height="100%"><path d="M12 21C-6 9 5-3 12 5c7-8 18 4 0 16z" fill="#fff" /></svg>, x: 289, w: 72 },
  { label: "Search", icon: sym("M10 4a6 6 0 1 0 .01 0M14.500 14.500 20 20"), x: 369, w: 22 },
  { label: "Redeem Codes", icon: sym("M3 7h18v10H3zM7 10.500v3M11 10.500v3M15 10.500v3M18 10.500v3"), x: 394, w: 22 },
  { label: "Download List", icon: sym("M12 3v10M8 9.500l4 4 4-4M4 14v6h16v-6"), x: 420, w: 22 },
  { label: "Shopping Cart", icon: sym("M2 4h4l3 11h10l3-8H7M10 20h.01M18 20h.01"), x: 445, w: 22 },
];

export function Pic({ src, style, ratio = 1 }: { src?: string; style: CSSProperties; ratio?: number }) {
  const [ok, setOk] = useState("");
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "linear-gradient(135deg, #9fcbf2, #5c9fdc)", ...style }}>
      {ok !== src && <Shapes />}
      {src && <SmartArt srcs={[src]} ratio={ratio} onReady={() => setOk(src)} />}
    </div>
  );
}

// ───────────── looks ─────────────
/** A place on the console's screen. */
export type At = (x: number, y: number, w: number, h: number) => CSSProperties;
export const atOf = (u: number): At => (x, y, w, h) => ({ position: "absolute", left: x * u, top: y * u, width: w * u, height: h * u, boxSizing: "border-box" });
/** The bright frame of what is selected. */
export const ring = (on: boolean, u: number): CSSProperties => (on ? { boxShadow: `0 0 0 ${1.6 * u}px #e9f5ff, 0 0 ${7 * u}px ${2 * u}px rgba(150,215,255,0.9)`, zIndex: 2 } : {});
export const blue = (on: boolean, u: number): CSSProperties => ({ background: on ? "linear-gradient(#2f9ce8, #0f74c8)" : "linear-gradient(#0c6cbf, #045aa8 60%, #0a66b6)", borderRadius: 2.5 * u, border: `${0.7 * u}px solid ${on ? "#8fd0fb" : "#1b76c4"}`, color: "#e8f5ff" });
export const panel = (u: number): CSSProperties => ({ background: "linear-gradient(160deg, rgba(1,8,40,0.94), rgba(3,18,62,0.92) 70%, rgba(22,66,124,0.9))", borderRadius: 4 * u });
/** Where a scrolled view is and how much of it shows (both 0…1). */
export type Bar = [number, number];
export const ScrollBar = ({ x, y, h, bar, u }: { x: number; y: number; h: number; bar: Bar; u: number }) => (
  <div style={{ ...atOf(u)(x, y, 4, h), background: "#f1f6ff", borderRadius: 1 * u }}><div style={{ position: "absolute", left: 0, right: 0, top: `${bar[0] * 100}%`, height: `${bar[1] * 100}%`, background: "#4258c8", borderRadius: 1 * u }} /></div>
);

/** Publisher and short text of the row in view, looked up after a short rest on it. */
export function useDetails(it?: StoreItem): StoreDetails | null {
  const [d, setD] = useState<StoreDetails | null>(null);
  useEffect(() => {
    setD(null);
    if (!it) return;
    let on = true;
    const t = setTimeout(() => loadStoreDetails(it.id).then((x) => on && setD(x)).catch(() => {}), 250);
    return () => { on = false; clearTimeout(t); };
  }, [it?.id]);
  return d;
}
