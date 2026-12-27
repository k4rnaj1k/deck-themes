// What the video player and the photo viewer have in common (measured on firmware 6.61, in its 480 × 272 units).
import type { ReactNode } from "react";
import { SYMBOL } from "./controlPanel";
import { cut, pspText } from "./ui";

/** "Display": a bar at the upper edge with the name on the left and the date on the right. */
export function TitleBar({ kind, name, right, tint, u }: { kind: "video" | "photo"; name: string; right?: ReactNode; tint: string; u: number }) {
  return (
    <div className="dht-psp-titlebar" style={{ ...pspText, position: "absolute", left: 0, right: 0, top: 0, height: 21.5 * u, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 4 * u, padding: `0 ${5.5 * u}px`, background: `rgba(${tint},0.55)`, fontSize: 15 * u }}>
      <svg viewBox="0 0 24 24" width={18 * u} height={18 * u} style={{ flex: "none" }}>{kind === "video"
        ? <path fill="#fff" fillRule="evenodd" d="M1 4h22v16H1zM3 6v2h2V6zM3 11v2h2v-2zM3 16v2h2v-2zM19 6v2h2V6zM19 11v2h2v-2zM19 16v2h2v-2zM7.500 6v5h9V6zM7.500 13v5h9v-5z" />
        : <path fill="#fff" fillRule="evenodd" d="M2 7h5l1.500-3h7L17 7h5v13H2zM12 9a4.300 4.300 0 1 0 .01 0zM12 11.500a1.800 1.800 0 1 1-.01 0z" />}</svg>
      <span style={{ ...cut, flex: 1, minWidth: 0 }}>{name}</span>
      <span style={{ flex: "none", whiteSpace: "pre", display: "flex", alignItems: "center", gap: 5 * u }}>{right}</span>
    </div>
  );
}

/** What has just been changed ("Normal", "Forward 1"), at the lower left for a moment. */
export const StatusBox = ({ text, mode, u, bottom = 29 }: { text: string; mode?: boolean; u: number; bottom?: number }) => (
  <div className="dht-psp-status" style={{ ...pspText, position: "absolute", left: 5 * u, bottom: bottom * u, height: 16.5 * u, padding: `0 ${4 * u}px`, display: "flex", alignItems: "center", gap: 4 * u, background: "rgba(20,20,20,0.5)", fontSize: 14.5 * u, pointerEvents: "none" }}>
    {mode && <span style={{ width: 13 * u, height: 13 * u }}>{SYMBOL.viewMode}</span>}{text}
  </div>
);
