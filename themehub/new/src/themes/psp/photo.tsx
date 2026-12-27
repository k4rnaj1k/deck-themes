// The console's photo viewer.
import { CSSProperties, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import type { Shot } from "../../media";
import { playSound } from "../../steam";
import { SYMBOL, useControlPanel } from "./controlPanel";
import { shotName } from "./mediaLists";
import { canPublish, PspPublishPage, PublishedIcon } from "./publish";
import { dateTime } from "./time";
import { FadeIn, hintRow, PadKey, pspText, tallHint } from "./ui";
import { StatusBox, TitleBar } from "./viewer";

const VIEW_MODES = ["Normal", "Zoom", "Original"] as const;
/** A screenshot over the whole screen, with the console's control panel (zoom, turn, move, slideshow). */
export function PspPhotoViewer({ list, index, play, tint, W, H, u, onClose }: { list: Shot[]; index: number; play?: boolean; tint: string; W: number; H: number; u: number; onClose: (index: number) => void }) {
  const [i, setI] = useState(index);
  const [panel, setPanel] = useState(false);
  const [hint, setHint] = useState(true);
  const [mode, setMode] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  const [at, setAt] = useState([0, 0]);
  const [show, setShow] = useState(!!play);
  const [publishing, setPublishing] = useState(false), [note, setNote] = useState("");
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 2500); return () => clearTimeout(t); }, [note]);
  const [info, setInfo] = useState(false);
  const [loaded, setLoaded] = useState("");
  const [size, setSize] = useState([0, 0]);
  const shot = list[i];
  const go = (d: number) => {
    const next = i + d;
    if (next < 0 || next >= list.length) return;
    setI(next); setZoom(1); setTurn(0); setAt([0, 0]); // silent, like on the console
  };
  useEffect(() => { const t = setTimeout(() => setHint(false), 3000); return () => clearTimeout(t); }, []);
  useEffect(() => { // the neighbours are ready before they are asked for
    [i + 1, i - 1].forEach((k) => { if (list[k]) new Image().src = list[k].url; });
    if (!show) return;
    if (publishing) return;
    const t = setTimeout(() => (i + 1 < list.length ? go(1) : setShow(false)), 5000);
    return () => clearTimeout(t);
  }, [i, show, publishing]);
  const move = (dx: number, dy: number) => setAt(([x, y]) => [Math.max(-0.5, Math.min(0.5, x + dx)), Math.max(-0.5, Math.min(0.5, y + dy))]);
  const zoomed = zoom > 1 || mode > 0;
  const zoomBy = (k: number) => setZoom((z) => Math.max(1, Math.min(8, z * k)));
  const say = (k: number) => setNote(k > 1 ? `Zoom ${Math.round(k * 100)}%` : "Normal");
  const ctl = useControlPanel([
    [
      ...(shot && shot.handle !== undefined ? [{ id: "publish", label: shot.uploaded ? "Published" : "Publish", icon: SYMBOL.send, off: !canPublish(shot), run: () => { setShow(false); setPublishing(true); } }] : []),
      { id: "mode", label: "View Mode", icon: SYMBOL.viewMode, run: () => { const n = (mode + 1) % VIEW_MODES.length; setMode(n); setNote(VIEW_MODES[n]); setAt([0, 0]); } },
      { id: "info", label: "Display", icon: SYMBOL.display, on: info, run: () => setInfo(!info) },
    ],
    [
      { id: "one", label: "Clear Zoom", icon: SYMBOL.zoomOne, off: zoom === 1, run: () => { setZoom(1); say(1); setAt([0, 0]); } },
      { id: "out", label: "Zoom Out", icon: SYMBOL.zoomOut, off: zoom === 1, run: () => { zoomBy(1 / 1.5); say(Math.max(1, zoom / 1.5)); } },
      { id: "in", label: "Zoom In", icon: SYMBOL.zoomIn, off: zoom >= 8, run: () => { zoomBy(1.5); say(Math.min(8, zoom * 1.5)); } },
      { id: "tl", label: "Rotate Left", icon: SYMBOL.left, run: () => setTurn(turn - 90) },
      { id: "tr", label: "Rotate Right", icon: SYMBOL.right, run: () => setTurn(turn + 90) },
      { id: "up", label: "Up", icon: SYMBOL.arrowUp, off: !zoomed, run: () => move(0, 0.1) },
      { id: "down", label: "Down", icon: SYMBOL.arrowDown, off: !zoomed, run: () => move(0, -0.1) },
      { id: "left", label: "Left", icon: SYMBOL.arrowLeft, off: !zoomed, run: () => move(0.1, 0) },
      { id: "right", label: "Right", icon: SYMBOL.arrowRight, off: !zoomed, run: () => move(-0.1, 0) },
    ],
    [
      { id: "prev", label: "Previous", icon: SYMBOL.prev, off: i === 0, run: () => go(-1) },
      { id: "next", label: "Next", icon: SYMBOL.next, off: i === list.length - 1, run: () => go(1) },
      { id: "show", label: show ? "Stop Slideshow" : "Slideshow", icon: show ? SYMBOL.stop : SYMBOL.play, on: show, run: () => { setShow(!show); setPanel(false); } },
    ],
  ], "mode", () => setPanel(false));
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => {
    if (btn === "l1" || btn === "l2") { go(-1); return true; }
    if (btn === "r1" || btn === "r2") { go(1); return true; }
    if (panel) return ctl.handle(btn);
    if (btn === "b") { playSound("back"); onClose(i); }
    else if (btn === "y" || btn === "menu") setPanel(true);
    else if (zoom > 1 && btn in { left: 1, right: 1, up: 1, down: 1 }) move(btn === "left" ? 0.1 : btn === "right" ? -0.1 : 0, btn === "up" ? 0.1 : btn === "down" ? -0.1 : 0);
    else if (btn === "left" || btn === "up") go(-1);
    else if (btn === "right" || btn === "down") go(1);
    else if (btn === "a") setHint(!hint);
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const side = Math.abs(turn / 90) % 2 === 1;
  const fit: CSSProperties = mode === 2 ? { width: "auto", height: "auto", maxWidth: "none", maxHeight: "none" } : { width: W, height: H, objectFit: mode === 1 ? "cover" : "contain" };
  // turned on its side, the picture is scaled to the screen again: it turns in one movement, without changing shape on the way
  const fits = (a: number, b: number) => (mode === 1 ? Math.max(W / a, H / b) : Math.min(W / a, H / b)), turned = side && mode !== 2 && size[0] ? fits(size[1], size[0]) / fits(size[0], size[1]) : 1;
  return (
    <div className="dht-psp-photo" style={{ position: "absolute", inset: 0, zIndex: 40, background: "#000", overflow: "hidden", animation: "dhtPspPanel 250ms ease-out both" }}>
      <FadeIn />
      {shot && <img key={shot.url} src={shot.url} alt="" onLoad={(e) => { setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight]); setLoaded(shot.url); }} style={{ position: "absolute", left: "50%", top: "50%", ...fit, transform: `translate(-50%,-50%) translate(${at[0] * W * zoom}px, ${at[1] * H * zoom}px) rotate(${turn}deg) scale(${zoom * turned})`, transition: "transform 160ms ease-out, opacity 200ms", opacity: loaded === shot.url ? 1 : 0 }} />}
      {shot && loaded !== shot.url && <div style={{ ...pspText, position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 * u }}>Please wait...</div>}
      {info && shot && <TitleBar kind="photo" name={shotName(shot, i)} right={<>{shot.uploaded && <PublishedIcon size={12 * u} />}{`(${i + 1}/${list.length})${shot.created ? ` ${dateTime(shot.created)}` : ""}`}</>} tint={tint} u={u} />}
      {note && <StatusBox mode text={note} u={u} />}
      <div className="dht-psp-photohint" style={{ ...tallHint(u), bottom: 30 * u, opacity: hint && !panel ? 1 : 0, transition: "opacity 400ms" }}><div style={hintRow(u)}><PadKey k="B" u={u} />XMB™</div><div style={hintRow(u)}><PadKey k="Y" u={u} />Control Panel</div></div>
      {panel && ctl.view(u, { left: 158 * u, top: 49 * u, transform: "translateX(-50%)" }, true)}
      {publishing && shot && <PspPublishPage shot={shot} name={shotName(shot, i)} u={u} W={W} H={H} solid={`rgb(${tint})`} onClose={() => setPublishing(false)} />}
    </div>
  );
}
