// The video player's own pages: Scene Search, Go To and the help (firmware 6.61, in its 480 × 272 units).
import { ReactNode, useEffect, useRef, useState } from "react";
import { LocalVideo, LocalVideoView, TrailerVideo } from "../../media";
import { playSound } from "../../steam";
import { longClock } from "./time";
import { FADE_IN, FadeIn, KeyHint, PadKey, pspText } from "./ui";

type Handler = { current: (btn: string) => void };
const STEPS = [15, 30, 60, 120, 300, 600];
const stepName = (s: number) => (s < 60 ? `${s} Second Intervals` : `${s / 60} Minute Intervals`);
/** The pictures of a video at regular times; ✕ plays from the chosen one. A second, silent player finds them, one after the other. */
export function SceneSearch({ video, store, total, at, W, H, u, input, onAt, onPick, onClose }: { video: LocalVideo; store: boolean; total: number; at: number; W: number; H: number; u: number; input: Handler; onAt: (t: number) => void; onPick: (t: number) => void; onClose: () => void }) {
  const steps = STEPS.filter((s, i) => !i || total / s > 1), [step, setStep] = useState(() => { const i = steps.findIndex((s) => total / s <= 20); return i < 0 ? steps.length - 1 : i; });
  const every = steps[step], count = Math.max(1, Math.ceil(total / every)), [i, setI] = useState(() => Math.min(count - 1, Math.floor(at / every)));
  const helper = useRef<HTMLVideoElement | null>(null), [able, setAble] = useState(false), frames = useRef(new Map<number, HTMLCanvasElement>()), [, drawn] = useState(0);
  useEffect(() => onAt(i * every), [i, every]);
  useEffect(() => {
    const v = helper.current;
    if (!able || !v) return;
    let on = true;
    const next = () => { // the chosen one first, then its neighbours
      if (!on) return;
      const t = [0, 1, -1, 2, -2, 3].map((d) => i + d).filter((k) => k >= 0 && k < count).map((k) => k * every).find((x) => !frames.current.has(x));
      if (t === undefined) return;
      const take = () => {
        if (!on) return;
        const c = v.ownerDocument.createElement("canvas"); c.width = 240; c.height = Math.round(240 * (v.videoHeight / (v.videoWidth || 1) || 9 / 16));
        c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
        frames.current.set(t, c); drawn((n) => n + 1); next();
      };
      v.pause();
      const want = Math.min(t + 0.05, Math.max(0, total - 0.3));
      if (Math.abs(v.currentTime - want) < 0.02 && v.readyState > 1) take();
      else { v.onseeked = () => { v.onseeked = null; take(); }; v.currentTime = want; }
    };
    next();
    return () => { on = false; v.onseeked = null; };
  }, [able, i, every]);
  input.current = (b) => {
    if (b === "b" || b === "x") { playSound("back"); onClose(); }
    else if (b === "a") { playSound("select"); onPick(i * every); }
    else if (b === "left" || b === "right") { const n = i + (b === "left" ? -1 : 1); if (n >= 0 && n < count) { setI(n); playSound("move"); } }
    else if (b === "up" || b === "down") { const n = step + (b === "up" ? 1 : -1); if (steps[n]) { setStep(n); setI(Math.min(Math.ceil(total / steps[n]) - 1, Math.floor((i * every) / steps[n]))); playSound("move"); } }
  };
  const ready = () => { helper.current?.pause(); setAble(true); }, view = { videoRef: (e: HTMLVideoElement | null) => { helper.current = e; }, onReady: ready, style: { position: "absolute" as const, width: 2, height: 2, left: 0, top: 0, opacity: 0, transition: "none" } };
  const cx = W / 2, cy = H / 2, arrow = (up: boolean, on: boolean) => <svg viewBox="0 0 10 6" width={8 * u} height={5 * u} style={{ display: "block", margin: "0 auto", opacity: on ? 1 : 0.25 }}><path fill="#fff" d={up ? "M5 0l5 6H0z" : "M0 0h10L5 6z"} /></svg>;
  const side = (left: boolean) => <span style={{ width: 11 * u, height: 11 * u, borderRadius: "50%", background: "#333", boxShadow: `0 0 0 ${0.8 * u}px #aaa`, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><svg viewBox="0 0 10 10" width={6 * u}><path fill="#fff" d={left ? "M8 0v10L2 5z" : "M2 0v10l6-5z"} /></svg></span>;
  return (
    <div className="dht-psp-scenes" style={{ position: "absolute", inset: 0, background: "#000", overflow: "hidden", animation: FADE_IN }}>
      <FadeIn />
      {store ? <TrailerVideo appid={video.appid} quality="low" loop={false} {...view} /> : <LocalVideoView video={video} sound={false} {...view} />}
      <div style={{ ...pspText, position: "absolute", left: cx, top: cy - 66 * u, transform: "translate(-50%,-50%)", fontSize: 15.5 * u, textAlign: "center" }}>{arrow(true, step < steps.length - 1)}<div className="dht-psp-scenes-step" style={{ lineHeight: `${22 * u}px` }}>{stepName(every)}</div>{arrow(false, step > 0)}</div>
      {Array.from({ length: 7 }, (_, k) => i + k - 3).filter((k) => k >= 0 && k < count).map((k) => { const on = k === i, w = (on ? 91 : 79) * u, h = (on ? 51 : 44) * u, c = frames.current.get(k * every); return (
        <div key={`${every}/${k}`} data-selected={on} style={{ position: "absolute", left: cx + (k - i) * 123 * u, top: cy + 12 * u, width: w, height: h, transform: "translate(-50%,-50%)", transition: "left 160ms ease-out, width 160ms, height 160ms", outline: on ? `${Math.max(1, 0.8 * u)}px solid #ccc` : undefined, outlineOffset: 9 * u, background: "#161616" }}>
          {c && <canvas width={c.width} height={c.height} ref={(e) => { e?.getContext("2d")?.drawImage(c, 0, 0); }} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", background: "#000" }} />}
        </div>); })}
      <div style={{ ...pspText, position: "absolute", left: cx, top: cy + 80 * u, transform: "translate(-50%,-50%)", fontSize: 15.5 * u, display: "flex", alignItems: "center", gap: 6 * u }}>{side(true)}Scene Search{side(false)}</div>
    </div>
  );
}

/** "Go To": the time is set digit by digit. */
export function GoTo({ total, at, u, input, onPick, onClose }: { total: number; at: number; u: number; input: Handler; onPick: (t: number) => void; onClose: () => void }) {
  const [d, setD] = useState(() => longClock(at).replace(/\D/g, "").split("").map(Number)), [n, setN] = useState(3), of = [6, 10, 6, 10, 6, 10];
  const time = (x: number[]) => (x[0] * 10 + x[1]) * 3600 + (x[2] * 10 + x[3]) * 60 + x[4] * 10 + x[5], wrong = time(d) >= total;
  input.current = (b) => {
    if (b === "b") { playSound("back"); onClose(); }
    else if (b === "a") { if (wrong) playSound("end"); else { playSound("select"); onPick(time(d)); } }
    else if (b === "left" || b === "right") { const k = n + (b === "left" ? -1 : 1); if (k >= 0 && k < 6) { setN(k); playSound("move"); } }
    else if (b === "up" || b === "down") { setD(d.map((x, k) => (k === n ? (x + (b === "up" ? 1 : of[k] - 1)) % of[k] : x))); playSound("move"); }
  };
  return (
    <div className="dht-psp-goto" style={{ ...pspText, position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", display: "flex", alignItems: "center", fontSize: 18 * u, padding: `${8 * u}px ${14 * u}px`, background: "rgba(20,20,20,0.7)", animation: FADE_IN }}>
      <FadeIn />
      {d.map((x, k) => <span key={k} style={{ display: "contents" }}>{k > 0 && k % 2 === 0 && ":"}<span data-selected={k === n} style={{ width: 12 * u, textAlign: "center", background: k === n ? "rgba(255,255,255,0.9)" : undefined, color: k === n ? "#222" : undefined, textShadow: k === n ? "none" : undefined }}>{x}</span></span>)}
      <span style={{ opacity: wrong ? 0.5 : 1 }}>&nbsp;/ {longClock(total)}</span>
    </div>
  );
}

const HELP: [string, string][] = [["L1", "Previous"], ["R1", "Next"], ["X", "Scene Search"], ["B", "Stop"], ["A", "Play/Pause"], ["☰", "Play/Pause"], ["▶", "Fast Forward"], ["◀", "Fast Reverse"], ["▲", "Playback Speed (+)"], ["▼", "Playback Speed (-)"], ["Y", "Control Panel"]];
/** What the buttons do. */
export function VideoHelp({ backdrop, tint, u, H, input, onClose }: { backdrop: ReactNode; tint: string; u: number; H: number; input: Handler; onClose: () => void }) {
  input.current = (b) => { if (b === "b" || b === "a") { playSound("back"); onClose(); } };
  return (
    <div className="dht-psp-videohelp" style={{ position: "absolute", inset: 0, zIndex: 3, background: "#000", overflow: "hidden", animation: FADE_IN }}>
      <FadeIn />{backdrop}
      <div style={{ ...pspText, position: "absolute", left: 0, right: 0, top: 0, height: 21.5 * u, display: "flex", alignItems: "center", gap: 8 * u, padding: `0 ${11 * u}px`, background: `rgba(${tint},0.6)`, fontSize: 15 * u }}><b>?</b>Video Help</div>
      <div style={{ ...pspText, position: "absolute", left: "50%", top: H / 2 + 2 * u, transform: "translate(-50%,-50%)", display: "grid", gridTemplateColumns: `${28 * u}px auto`, columnGap: 6 * u, rowGap: 4.5 * u, alignItems: "center", fontSize: 14.5 * u }}>
        {HELP.map(([k, what], i) => <span key={i} style={{ display: "contents" }}><span style={{ justifySelf: "end", display: "flex" }}><PadKey k={k} u={u} plain /></span><span>: {what}</span></span>)}
      </div>
      <KeyHint k="B" label="Back" u={u} style={{ ...pspText, position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: 5 * u, fontSize: 14 * u }} />
    </div>
  );
}
