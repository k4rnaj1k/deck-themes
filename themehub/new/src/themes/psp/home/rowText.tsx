// The text beside a row's picture.
import { CSSProperties } from "react";
import { Badges } from "../../../badges";
import { rgb } from "../../../color";
import { fmtLastPlayed } from "../../../library";
import { showTitle, type Settings, type ThemeFx } from "../../../settings";
import { XmbVisual } from "../../../skins";
import { LAYOUT } from "../../Xmb";
import { HudArt, XmbBar } from "../../XmbHud";
import { PspChoice } from "../menus";
import { PublishedIcon } from "../publish";
import { FormatBadge, PspBar } from "../ui";
import { type PspLayout } from "./layout";
import type { XCat, XItem } from "./types";
import type { PspPalette } from "../stock";
import type { DownloadState } from "../../../downloads";
import type { Fetched } from "../partners";

export interface RowTextInput {
  s: Settings;
  W: number;
  stockLook: boolean;
  L: PspLayout | (typeof LAYOUT)["psp"];
  fx: ThemeFx;
  vis: (k: XmbVisual) => string | undefined;
  palette: PspPalette;
  nat: number;
  choice: PspChoice | null;
  cat: XCat;
  nameless: boolean;
  thumbs: boolean;
  dlList: boolean;
  photoList: boolean;
  plainList: boolean;
  setList: boolean;
  nest: { list: number; parent: number; cat: number; arrow: number; } | null;
  colX: number;
  nearRows: boolean;
  dlOf: (it: XItem) => DownloadState | undefined;
  theirOf: (it: XItem) => Fetched | undefined;
  liveSub: (it: XItem) => string | undefined;
  art: HudArt | undefined;
  label: CSSProperties;
  move: string | undefined;
}

export function rowText({ s, W, stockLook, L, fx, vis, palette, nat, choice, cat, nameless, thumbs, dlList, photoList, plainList, setList, nest, colX, nearRows, dlOf, theirOf, liveSub, art, label, move }: RowTextInput) {
  /** The console's row text: the name on the focus line, the details under it; the line runs to the edge of the screen. */
  const nativeLabel = (it: XItem, selected: boolean, iw: number, ih: number) => {
    const u = nat, sub = (selected || (nest && (plainList || dlList))) && !(stockLook && it.game && !dlOf(it)) ? liveSub(it) : undefined, d = dlOf(it), line = selected && (!!sub || !!it.help || (!!it.value && !!it.set) || (!!nest && !stockLook));
    // the Settings column stands a little further right on the console, clear of its wide icons
    const left = it.slot ? (selected ? 43 : 27) * u : nest && stockLook && !it.game ? (photoList ? 43 : setList ? 22 : 35) * u : iw / 2 + (cat.key === "settings" && !nest ? 18 * u : L.textGap);
    const room = W - (colX + left);
    const face: CSSProperties = { ...label, display: "block", maxWidth: (room - 16 * u), lineHeight: 1.25 };
    const at = (y: number): CSSProperties => ({ position: "absolute", left: 0, top: y * u, transform: "translateY(-50%)" });
    // two lines sit evenly around the line; a game's third line (last played) moves all of them up
    const three = !!it.game && !stockLook, lineY = !sub ? 10 : three ? -5.5 : 0;
    const pic = vis("focusLine");
    // the names around the selected row show while you scroll and then fade; a folder of plain rows keeps them, dimmed
    const near = (nest && !thumbs && (!photoList || dlList)) || nearRows || (stockLook && it.slot) ? 1 : 0; // folders among the games keep their names
    void ih;
    return (
      <div className="dht-xmb-label" style={{ position: "absolute", left: "50%", top: "50%", transform: `translateX(${left}px)`, width: room, height: 0, pointerEvents: "auto", opacity: selected ? 1 : choice ? 0 : (near * fx.textLevel) / 100, transition: move ? `transform ${move}, opacity ${selected || near ? move : "350ms ease-out"}` : undefined, visibility: !it.game || (showTitle(s, "psp", selected) && !(stockLook && (!selected || nameless))) ? "visible" : "hidden" }}>
        {line && (pic
          ? <img src={pic} alt="" className="dht-xmb-focusline" style={{ position: "absolute", left: 0, top: (lineY - 1) * u, width: "100%", height: Math.max(2, 4 * u), pointerEvents: "none" }} />
          : <div className="dht-xmb-focusline" style={{ position: "absolute", left: 0, right: 0, top: lineY * u, height: Math.max(1, 0.9 * u), background: "linear-gradient(90deg, rgba(255,255,255,0.95), rgba(255,255,255,0.8))", boxShadow: "0 1px 2px rgba(0,0,0,0.3)", pointerEvents: "none" }} />)}
        {it.value && !choice && <span className="dht-xmb-value" style={{ ...face, position: "absolute", left: W - 104 * u - colX - left, width: 98 * u, maxWidth: 98 * u, top: 0, transform: "translateY(-50%)", fontSize: 12.5 * u }}>{it.value()}</span>}
        {selected && it.help && <span style={{ ...face, ...at(20.5), fontSize: L.subFont }}>{it.help}</span>}
        {selected && it.shot?.uploaded && <PublishedIcon size={11 * u} style={{ position: "absolute", right: 37 * u, top: 3 * u }} />}
        {selected && it.format && <FormatBadge text={it.format} sound={it.num !== undefined} u={u} color={rgb(palette.grid[1])} style={{ position: "absolute", right: 6 * u, top: 2.5 * u }} />}
        <span className="dht-xmb-title" style={{ ...face, ...at(!sub ? 0 : three ? -14 : -9.5), fontSize: `calc(${selected ? L.fontSel : L.font}px * var(--dht-xmb-text-scale, 1))`, textShadow: "var(--dht-xmb-text-shadow, 0 1px 2px rgba(0,0,0,0.5))", boxShadow: "none", filter: "none", background: "transparent" }}>{it.label}</span>
        {sub && <span style={{ ...face, ...at(three ? 3.5 : 10.5), fontSize: L.subFont, textShadow: "var(--dht-xmb-text-shadow, 0 1px 2px rgba(0,0,0,0.5))" }}>{sub}</span>}
        <div style={{ position: "absolute", left: 0, top: (!sub ? 12 : three ? 11 : stockLook ? 20 : 17) * u, display: "flex", flexDirection: "column", gap: L.lineGap }}>
          {/* a download's bar sits under its name, selected or not (the PSP's Video download bar) */}
{stockLook && theirOf(it) && <PspBar value={theirOf(it)!.progress} w={Math.min(room - 24 * u, 190 * u)} h={Math.max(5, 5 * u)} u={u} dim={theirOf(it)!.state !== "active"} />}
{d && !d.completed && (stockLook ? (d.progress > 0 || d.active) && <PspBar value={d.progress} w={Math.min(room - 24 * u, 190 * u)} h={Math.max(5, 5 * u)} u={u} dim={!d.active || d.paused} />
            : <XmbBar value={d.progress} w={Math.min(room - 24 * u, 115 * u)} h={Math.max(4, 3 * u)} base={art?.dlBase ?? art?.progressBase} fill={art?.dlBar ?? art?.progressBar} style={{ opacity: d.paused ? 0.6 : 1 }} />)}
          {selected && it.game && !stockLook && <span style={{ ...face, fontSize: L.subFont * 0.85, opacity: 0.75 }}>Last played: {fmtLastPlayed(it.game.lastPlayed)}</span>}
          {selected && it.game && <Badges g={it.game} size={L.subFont * 0.8} style={{ marginTop: 4 }} />}
        </div>
      </div>
    );
  };
  return { nativeLabel };
}
