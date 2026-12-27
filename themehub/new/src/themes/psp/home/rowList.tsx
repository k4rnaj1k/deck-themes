// The rows on the screen, each at its place.
import { CSSProperties, ReactNode } from "react";
import { Badges } from "../../../badges";
import { fmtLastPlayed } from "../../../library";
import { customProfilePicture } from "../../../profilePicture";
import { showTitle, type Settings, type ThemeFx } from "../../../settings";
import { XmbVisual } from "../../../skins";
import { BakedName, LAYOUT } from "../../Xmb";
import { HudArt, XmbBar } from "../../XmbHud";
import { type PspLayout } from "./layout";
import type { XItem } from "./types";
import type { DownloadState } from "../../../downloads";
import type { Fetched } from "../partners";

export interface RowListInput {
  s: Settings;
  H: number;
  W: number;
  L: PspLayout | (typeof LAYOUT)["psp"];
  fx: ThemeFx;
  vis: (k: XmbVisual) => string | undefined;
  skinIcon: (key: string) => string | undefined;
  nat: number;
  items: XItem[];
  sel: number;
  setSel: (i: number) => void;
  activate: (it: XItem | undefined) => void;
  bar: { w: number; h: number; row?: boolean; tilt?: number; dx?: number; dy?: number; ix?: number; iy?: number; marks?: Record<string, { x: number; y: number; c: string; }>; } | null;
  itemK: number;
  barK: number;
  hang: { x: number; y: number; } | null;
  itemX: number;
  big: boolean;
  bakedNames: Record<string, BakedName>;
  typicalName: BakedName | null;
  native: boolean;
  colX: number;
  lay: PspLayout;
  cell: (it: XItem, selected: boolean) => number[];
  airy: boolean;
  awaySize: (d: number) => number;
  yOf: (i: number) => number;
  lo: number;
  hi: number;
  dlOf: (it: XItem) => DownloadState | undefined;
  theirOf: (it: XItem) => Fetched | undefined;
  liveSub: (it: XItem) => string | undefined;
  art: HudArt | undefined;
  label: CSSProperties;
  withShadow: (it: XItem, selected: boolean, icon: ReactNode) => ReactNode;
  pictureGlow: (it: XItem, selected: boolean, icon: ReactNode) => ReactNode;
  placed: (it: XItem, selected: boolean, icon: ReactNode, away?: number) => ReactNode;
  renderIcon: (it: XItem, selected: boolean) => ReactNode;
  move: string | undefined;
  nativeLabel: (it: XItem, selected: boolean, iw: number, ih: number) => ReactNode;
}

export function rowList({ s, H, W, L, fx, vis, skinIcon, nat, items, sel, setSel, activate, bar, itemK, barK, hang, itemX, big, bakedNames, typicalName, native, colX, lay, cell, airy, awaySize, yOf, lo, hi, dlOf, theirOf, liveSub, art, label, withShadow, pictureGlow, placed, renderIcon, move, nativeLabel }: RowListInput) {
  const rows = items.slice(lo, hi + 1).map((it, k) => {
          const i = lo + k;
          const selected = i === sel;
          const [iw, ih] = cell(it, selected);
    if(it.key==="me"&&customProfilePicture())return <img src={customProfilePicture()} alt="Custom profile picture" style={{width:iw,height:ih,objectFit:"cover",borderRadius:8}}/>;
          const y = yOf(i);
          // a few rows wait ready beyond both edges: a new one must slide in with the others, not appear in its place
          const spare = (airy ? 2 : 5) * 45 * nat; // (smaller rows need less room)
          if (y < (native ? -spare : -120) || y > H + (native ? spare : 60)) return null;
          // a turned bar (Persona 3): the rows below the selected one run down the left edge, under the bar's blue band and out past its
          // lower edge, where the console shows nothing (real shot: only the selected row's name, on the orange band)
          if (bar?.tilt && i > sel) return null;
          if (bar?.row && y + ih / 2 > H - bar.h * barK) return null; // a row of icons along the bottom: the list stops above it
          if (bar && !bar.row && !bar.tilt && !selected && y + ih / 2 > H - bar.h * barK) return null; // so does a bar's list (the console's bar covers what runs under it)
          if (big && hang) {
            // large family: only the selected item, its picture centred on the container's place
            if (!selected) return null;
            const pic = !it.game && !it.video && !it.image && it.p3t ? skinIcon(it.p3t) : undefined;
            const nm = pic && it.p3t ? bakedNames[it.p3t] : undefined;
            const ref = nm ?? typicalName;
            // the name's band in screen px from the picture's top (its own band, or the typical one hung from this picture's middle)
            const k = itemK;
            // (a tile's band is too small for a name written on the open background: such items get an 11-unit line under the picture)
            const band = nm ? { top: nm.top * k, bottom: nm.bottom * k } : ref?.fill ? { top: ih + 3 * k, bottom: ih + 14 * k } : ref ?{ top: ih / 2 + (ref.top - ref.h / 2) * k, bottom: ih / 2 + (ref.bottom - ref.h / 2) * k } : { top: ih / 2 + 22 * k, bottom: ih / 2 + 33 * k };
            if (!nm && band.top < ih + 2 * k) { const d = ih + 2 * k - band.top; band.top += d; band.bottom += d; } // a cover is taller than a picture
            const tile = !!nm?.fill; // letters inside a tile (Organ): capitals, a little smaller than the band
            // the name's colour: the picture's own; for an item without a picture, the theme's names under icons (a tile's letters
            // would be lost on the background, so those items take the theme's text colour)
            const ink = nm ? nm.color : ref && !ref.fill ? ref.color : undefined;
            // (an open-background name never gets smaller than the layout's own sub-line text: scaled-down pictures keep a readable name)
            const fs = tile ? (band.bottom - band.top) * 0.8 : Math.max((band.bottom - band.top) * 0.95, L.subFont + 2);
            // cover the picture's own name: cut the band out of the picture (a tile's band is then filled with the tile's colour)
            const cut = nm ? (nm.fill && nm.x0 != null && nm.x1 != null
              ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${nm.x0 * k}px ${nm.top * k}px, ${nm.x1 * k}px ${nm.top * k}px, ${nm.x1 * k}px ${nm.bottom * k}px, ${nm.x0 * k}px ${nm.bottom * k}px, ${nm.x0 * k}px ${nm.top * k}px)`
              : `inset(0 0 ${Math.max(0, ih - (nm.top - 1.5) * k)}px 0)`) : undefined; // 1.5 units above the band: the letters' anti-aliased tops stayed as a faint line
            return (
              <div key={it.key} className="dht-xmb-item dht-xmb-item--large" data-selected={selected} data-name={it.label} onClick={() => { setSel(i); activate(it); }}
                style={{ position: "absolute", left: hang.x - iw / 2, top: y - ih / 2, width: iw, height: ih }}>
                {pic && nm
                  ? <img src={pic} alt="" data-icon-source="skin" data-dht-from-skin="" style={{ position: "absolute", inset: 0, width: iw, height: ih, clipPath: cut, WebkitClipPath: cut } as CSSProperties} />
                  : withShadow(it, selected, pictureGlow(it, selected, renderIcon(it, selected)))}
                {nm?.fill && nm.x0 != null && nm.x1 != null && <div style={{ position: "absolute", left: nm.x0 * k, top: nm.top * k, width: (nm.x1 - nm.x0) * k, height: (nm.bottom - nm.top) * k, background: nm.fill }} />}
                <div className="dht-xmb-label" style={{ position: "absolute", left: nm?.fill && nm.x0 != null && nm.x1 != null ? nm.x0 * k : "50%", width: nm?.fill && nm.x0 != null && nm.x1 != null ? (nm.x1 - nm.x0) * k : undefined, top: band.top, transform: nm?.fill ? undefined : "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center", visibility: !it.game || showTitle(s, "psp", selected) ? "visible" : "hidden" }}>
                  <span className="dht-xmb-title" style={{ fontFamily: tile ? "inherit" : "var(--dht-xmb-font, inherit)", color: ink ?? "var(--dht-xmb-text, #fff)", textShadow: ink ? undefined : "0 1px 2px rgba(0,0,0,0.65)", whiteSpace: "nowrap", overflow: tile ? "hidden" : undefined, textOverflow: tile ? "ellipsis" : undefined, maxWidth: tile ? "100%" : W * 0.7, fontSize: `calc(${fs}px * var(--dht-xmb-text-scale, 1))`, lineHeight: `${Math.max(band.bottom - band.top, fs)}px`, textTransform: tile ? "uppercase" : undefined, letterSpacing: tile ? "0.08em" : undefined }}>{it.label}</span>
                  {liveSub(it) && <span style={{ ...label, maxWidth: W * 0.7, fontSize: L.subFont * 0.8, opacity: 0.85, color: ink, textShadow: ink ? "none" : undefined }}>{liveSub(it)}</span>}
                </div>
              </div>
            );
          }
          return (
            <div
              key={it.key}
              className="dht-xmb-item"
              data-selected={selected}
              data-name={it.label}
              onClick={()=>{setSel(i);activate(it);}}
              style={{
                position: "absolute",
                ...(native ? { left: 0, top: 0, width: cell(it, true)[0], height: cell(it, true)[1], transform: `translate3d(${colX - cell(it, true)[0] / 2}px, ${y - cell(it, true)[1] / 2}px, 0)`, willChange: move && "transform", pointerEvents: "none" } : { left: colX - iw / 2, top: y - ih / 2 }),
                display: "flex",
                alignItems: "center",
                gap: L.textGap,
                transition: native ? move && `transform ${move}` : "top 180ms ease-out, left 160ms",
                // PSP: list icons keep full brightness and only the names of unselected rows dim (measured on console screenshots)
                // PS3: the whole row dims (rows above the bar a little more)
                opacity: 1,
              }}
            >
              {native ? <div style={{ opacity: selected ? 1 : fx.iconLevel / 100 }}>{placed(it, selected, withShadow(it, true, pictureGlow(it, selected, renderIcon(it, selected))), awaySize(Math.abs(i - sel)))}</div>
                : !selected && fx.iconLevel < 100 ? <div style={{ opacity: fx.iconLevel / 100 }}>{withShadow(it, selected, pictureGlow(it, selected, renderIcon(it, selected)))}</div> : withShadow(it, selected, pictureGlow(it, selected, renderIcon(it, selected)))}
              {native ? nativeLabel(it, selected, iw, ih) : <>
              {/* the theme's focus line under the selected row */}
              {selected && vis("focusLine") && <img src={vis("focusLine")} alt="" className="dht-xmb-focusline" style={{ position: "absolute", left: 0, top: ih + L.lineGap * 2, width: Math.min(W - (itemX - iw / 2) - 24, iw + L.textGap + 337 * (lay.box ? lay.box / 48 : 1)), height: Math.max(2, 4 * (lay.box ? lay.box / 48 : 1)), pointerEvents: "none" }} />}
              <div className="dht-xmb-label" style={{ opacity: !selected ? fx.textLevel / 100 : 1, boxShadow:"none",filter:"none",background:"transparent",display: "flex", flexDirection: "column", gap: L.lineGap, visibility: !it.game || showTitle(s, "psp", selected) ? "visible" : "hidden" }}>
                <span className="dht-xmb-title" style={{ ...label, fontSize: `calc(${bar?.tilt ? (selected ? 18 : 14) * nat : selected ? L.fontSel : L.font}px * var(--dht-xmb-text-scale, 1))`, textShadow: bar?.tilt ? "1px 2px 2px rgba(0,0,0,0.8)" : "0 1px 2px rgba(0,0,0,0.65)",boxShadow:"none",filter:"none",background:"transparent" }}>{it.label}</span>
                {selected && liveSub(it) && <span style={{ ...label, fontSize: L.subFont, opacity: 0.85 }}>{liveSub(it)}</span>}
                {/* a download's bar sits under its name, selected or not (the PSP's Video download bar) */}
                {it.fetched && theirOf(it) && <XmbBar value={theirOf(it)!.progress} w={Math.min(W - itemX - 240, 300 * (L.font / 22))} h={Math.max(4, L.subFont * 0.32)} base={art?.dlBase ?? art?.progressBase} fill={art?.dlBar ?? art?.progressBar} style={{ marginTop: 2, opacity: theirOf(it)!.state === "active" ? 1 : 0.6 }} />}
                {dlOf(it) && !dlOf(it)!.completed && (
                  <XmbBar value={dlOf(it)!.progress} w={Math.min(W - itemX - 240, 300 * (L.font / 22))} h={Math.max(4, L.subFont * 0.32)} base={art?.dlBase ?? art?.progressBase} fill={art?.dlBar ?? art?.progressBar} style={{ marginTop: 2, opacity: dlOf(it)!.paused ? 0.6 : 1 }} />
                )}
                {selected && it.game && <span style={{ ...label, fontSize: L.subFont - 2, opacity: 0.65 }}>Last played: {fmtLastPlayed(it.game.lastPlayed)}</span>}
                {selected && it.game && <Badges g={it.game} size={L.subFont - 4} style={{ marginTop: 4 }} />}
              </div>
              </>}
            </div>
          );
  });
  return { rows };
}
