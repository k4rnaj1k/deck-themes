// The picture at the left of a row.
import { CSSProperties, ReactNode } from "react";
import { GameArt, Icon } from "../../../common";
import { LocalVideoView, TrailerVideo } from "../../../media";
import { customProfilePicture } from "../../../profilePicture";
import { XmbVisual } from "../../../skins";
import { glowSize, LAYOUT, XmbImage } from "../../Xmb";
import { PspGameIcon } from "../gamePictures";
import { TrackNumber, Wrench } from "../ui";
import { PspIcon } from "./icons";
import { type PspLayout } from "./layout";
import type { XItem } from "./types";
import type { Settings, ThemeFx } from "../../../settings";

export interface RowPicturesInput {
  s: Settings;
  stockLook: boolean;
  L: PspLayout | (typeof LAYOUT)["psp"];
  fx: ThemeFx;
  vis: (k: XmbVisual) => string | undefined;
  skinIcon: (key: string) => string | undefined;
  nat: number;
  previewKey: string;
  covered: boolean;
  bigDim: (it: XItem) => [number, number] | null;
  native: boolean;
  cell: (it: XItem, selected: boolean) => number[];
  shadowPic: string | undefined;
  glowOn: boolean;
  move: string | undefined;
}

export function rowPictures({ s, stockLook, L, fx, vis, skinIcon, nat, previewKey, covered, bigDim, native, cell, shadowPic, glowOn, move }: RowPicturesInput) {
  const withShadow = (it: XItem, selected: boolean, icon: ReactNode) => {
    const sh = shadowPic;
    if (!sh || !(it.game || it.video || it.image)) return icon;
    const [iw, ih] = cell(it, selected);
    if(it.key==="me"&&customProfilePicture())return <img src={customProfilePicture()} alt="Custom profile picture" style={{width:iw,height:ih,objectFit:"cover",borderRadius:8}}/>;
    return (
      <div className="dht-xmb-shadowed" style={{ position: "relative", width: iw, height: ih, flexShrink: 0 }}>
        <img src={sh} alt="" style={{ position: "absolute", left: -iw * 0.225, top: -ih * 0.225 + ih * 0.04, width: iw * 1.45, height: ih * 1.45, pointerEvents: "none" }} />
        <div style={{ position: "relative" }}>{icon}</div>
      </div>
    );
  };
  const glowPulse: CSSProperties = { ["--dht-glow" as any]: Math.min(1, fx.glowItem / 100), opacity: "var(--dht-glow)", pointerEvents: "none", ...(fx.glowPulse && s.animations ? { animation: "dhtPspGlow 604ms linear infinite alternate" } : {}) };
  const pictureGlow = (it: XItem, selected: boolean, icon: ReactNode) => !native || !(it.game || it.video || it.image) ? icon : (
    <div style={{ position: "relative", flexShrink: 0 }}>
      {selected && glowOn && <div className="dht-xmb-glow" style={{ position: "absolute", inset: 0, boxShadow: `0 0 ${12 * nat}px ${nat}px #fff`, ...glowPulse }} />}
      <div style={{ position: "relative" }}>{icon}</div>
    </div>
  );
  const glyph = (it: XItem, gs: number) => <PspIcon name={it.icon ?? "folder"} size={gs*1.15} px={stockLook ? nat * gs / L.glyphSel : undefined}/>;
  // The console's rows are drawn at the selected size and scaled down, so that scrolling only moves finished pictures.
  // (without a theme file, only game and video pictures grow: everything else keeps one size, as on the console)
  const small = (it: XItem) => it.game || it.slot || (it.video && !stockLook) ? L.icon[0] / L.iconSel[0] : stockLook ? 1 : it.image ? L.icon[0] / L.iconSel[0] : L.glyph / L.glyphSel;
  const placed = (it: XItem, selected: boolean, icon: ReactNode, away = 1) => {
    const [iw, ih] = cell(it, true);
    return <div className="dht-xmb-placed" style={{ position: "absolute", left: 0, top: 0, width: iw, height: ih, pointerEvents: "auto", transform: `scale(${selected ? 1 : small(it) * away})`, transition: move && `transform ${move}`, willChange: move && "transform" }}>{icon}</div>;
  };
  const renderIcon = (it: XItem, selected: boolean) => {
    const [iw, ih] = cell(it, selected || native);
    if(it.key==="me"&&customProfilePicture())return <img src={customProfilePicture()} alt="Custom profile picture" style={{width:iw,height:ih,objectFit:"cover",borderRadius:8}}/>;
    if (it.game)
      return (
        <div className="dht-xmb-game-icon" data-preview={selected && previewKey === it.key} style={{ width: iw, height: ih, boxShadow: selected ? (native ? "0 5px 12px rgba(0,0,0,0.4)" : "0 6px 20px rgba(0,0,0,0.45)") : "0 3px 10px rgba(0,0,0,0.35)", overflow: "hidden", transition: native ? undefined : "width 160ms, height 160ms", position: "relative" }}>
          {vis("defaultThumb") && <img src={vis("defaultThumb")} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
          {stockLook ? <PspGameIcon g={it.game} /> : <GameArt g={it.game} kind="landscape" style={{ width: "100%", height: "100%", position: "relative" }} />}
          {/* like the console's animated icons: after resting on a game, its trailer plays inside the icon */}
          {selected && previewKey === it.key && !covered && <TrailerVideo appid={it.game.appid} seconds={120} sound={s.trailers.sound} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />}
        </div>
      );
    if (it.video)
      return (
        <div style={{ width: iw, height: ih, boxShadow: selected ? "0 6px 20px rgba(0,0,0,0.45)" : "0 3px 10px rgba(0,0,0,0.35)", overflow: "hidden", transition: native ? undefined : "width 160ms, height 160ms", border: stockLook ? undefined : "2px solid rgba(255,255,255,0.85)", boxSizing: "border-box", position: "relative", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {it.image ? <img src={it.image} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <Icon name="video" size={ih * 0.5} color="#fff" />}
          {/* like the console's video thumbnails: after resting on it, the video plays inside the icon */}
          {selected && previewKey === it.key && <LocalVideoView video={it.video} sound={false} loop style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />}
        </div>
      );
    const fk = (it.slot ? 1.9 : 1) * nat; // drawn at the selected size, like the games around it
    if (stockLook && it.inFolder !== undefined)
      return (
        <div className="dht-xmb-photofolder" style={{ position: "relative", width: iw, height: ih, display: "flex", alignItems: "center", justifyContent: "center", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.4))" }}>
          {selected && glowOn && <div className="dht-xmb-glow" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", filter: `drop-shadow(0 0 ${2.6 * nat}px #fff) drop-shadow(0 0 ${3.4 * nat}px rgba(255,255,255,.55))`, ...glowPulse }}><svg viewBox="0 0 36 28" width={36 * fk} height={28 * fk}><path d="M3 1h9l3 4h18q2 0 2 2v18q0 2-2 2H3q-2 0-2-2V3q0-2 2-2z" fill="#fff" /></svg></div>}
          <svg viewBox="0 0 36 28" width={36 * fk} height={28 * fk} style={{ position: "absolute" }}><path d="M3 1h9l3 4h18q2 0 2 2v18q0 2-2 2H3q-2 0-2-2V3q0-2 2-2z" fill="#e6dedd" /></svg>
          {it.inFolder && <img src={it.inFolder} alt="" loading="lazy" decoding="async" style={{ position: "absolute", left: iw / 2 - 13 * fk, top: ih / 2 - 7 * fk, width: 26 * fk, height: 17 * fk, objectFit: "cover" }} />}
        </div>
      );
    if (stockLook && it.pic)
      return (
        <div className="dht-xmb-dl-pic" style={{ position: "relative", width: iw, height: ih, boxShadow: "0 3px 8px rgba(0,0,0,0.4)", overflow: "hidden", background: "rgba(0,0,0,0.25)" }}><PspGameIcon g={it.pic} plain /></div>
      );
    if (stockLook && it.pics?.length)
      return (
        <div className="dht-xmb-dl-pic" style={{ position: "relative", width: iw, height: ih, boxShadow: "0 3px 8px rgba(0,0,0,0.4)", overflow: "hidden", background: "rgba(0,0,0,0.25)" }}>
          {it.pics.reduceRight<ReactNode>((other, src) => <XmbImage src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} fallback={other} />, <PspIcon name="download" size={ih * 0.8} />)}
        </div>
      );
    if (stockLook && it.photo && it.image)
      return (
        <div className="dht-xmb-photo" style={{ width: iw, height: ih, boxShadow: "0 3px 8px rgba(0,0,0,0.4)", overflow: "hidden", background: "rgba(0,0,0,0.25)" }}>
          <XmbImage src={it.image} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} fallback={<PspIcon name="photo" size={ih * 0.8} />} />
        </div>
      );
    if (stockLook && it.set)
      return (
        <div className="dht-xmb-wrench" style={{ position: "relative", width: iw, height: ih, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {selected && glowOn && <div className="dht-xmb-glow" style={{ position: "absolute", left: iw / 2 - 11 * nat, top: ih / 2 - 11 * nat, width: 22 * nat, height: 22 * nat, borderRadius: "50%", boxShadow: `0 0 ${8 * nat}px ${nat}px #fff`, ...glowPulse }} />}
          <div style={{ position: "relative", lineHeight: 0, filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.4))" }}><Wrench u={nat} /></div>
        </div>
      );
    if (stockLook && it.num !== undefined)
      return (
        <div className="dht-xmb-num" style={{ position: "relative", width: iw, height: ih, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {selected && glowOn && <div className="dht-xmb-glow" style={{ position: "absolute", left: iw / 2 - 16 * nat, top: ih / 2 - 16 * nat, width: 32 * nat, height: 32 * nat, borderRadius: 4 * nat, boxShadow: `0 0 ${8 * nat}px ${nat}px #fff`, ...glowPulse }} />}
          <TrackNumber n={it.num} u={nat} />
        </div>
      );
    if (it.image)
      return (
        <div style={{ width: iw, height: ih, boxShadow: selected ? "0 6px 20px rgba(0,0,0,0.45)" : "0 3px 10px rgba(0,0,0,0.35)", overflow: "hidden", transition: native ? undefined : "width 160ms, height 160ms", border: stockLook ? undefined : "2px solid rgba(255,255,255,0.85)", boxSizing: "border-box" }}>
          <XmbImage src={it.image} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} fallback={vis("broken") ? <img src={vis("broken")} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <PspIcon name={it.icon??"photo"} size={ih*.8}/>}/>
        </div>
      );
    const gs = selected || native ? L.glyphSel : L.glyph;
    const nativeSz = bigDim(it);
    const focus = selected && fx.glowItem > 0 && !nativeSz ? vis("focus") : undefined;
    const statePic = (it.visual && vis(it.visual)) || (it.icon === "folder" && !(it.p3t && skinIcon(it.p3t)) ? vis("folder") : undefined);
    return (
      <div style={{ width: iw, height: ih, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", filter: nativeSz ? undefined : focus ? "drop-shadow(0 2px 4px rgba(0,0,0,0.4))" : selected && !native ? "drop-shadow(0 0 10px rgba(255,255,255,0.75))" : "drop-shadow(0 2px 4px rgba(0,0,0,0.4))" }}>
        {selected && glowOn && !focus && !nativeSz && !statePic && !(it.p3t && skinIcon(it.p3t)) && <div className="dht-xmb-glow" style={{ position: "absolute", inset: 0, zIndex: -1, display: "flex", alignItems: "center", justifyContent: "center", filter: `drop-shadow(0 0 ${2.6 * nat}px #fff) drop-shadow(0 0 ${3.4 * nat}px rgba(255,255,255,.55))`, ...glowPulse }}>{glyph(it, gs)}</div>}
        {focus && <img src={focus} alt="" className={`dht-xmb-focus${fx.glowPulse ? "" : " dht-xmb-nopulse"}`} style={{ position: "absolute", left: "50%", top: "50%", width: gs * 1.75 * glowSize(fx.glowItem), height: gs * 1.75 * glowSize(fx.glowItem), ["--dht-glow" as any]: fx.glowItem / 100, transform: "translate(-50%,-50%)", objectFit: "contain", pointerEvents: "none", zIndex: -1 }} />}
        {statePic ? <img src={statePic} alt="" data-icon-source="skin" data-dht-from-skin="" style={{ width: gs * 1.35, height: gs * 1.35, objectFit: "contain" }} /> : it.p3t && skinIcon(it.p3t) ? <XmbImage source="skin" src={skinIcon(it.p3t)!} style={{ width: nativeSz ? nativeSz[0] : gs * 1.35, height: nativeSz ? nativeSz[1] : gs * 1.35,objectFit:"contain" }} fallback={<PspIcon name={it.icon??"folder"} size={gs*1.15}/>}/> : glyph(it, gs)}
      </div>
    );
  };
  return { withShadow, pictureGlow, placed, renderIcon };
}
