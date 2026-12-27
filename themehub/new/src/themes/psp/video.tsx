// The console's video player (buttons, control panel and places measured on firmware 6.61, in its 480 × 272 units).
import { ReactNode, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { LocalVideo, LocalVideoView, TrailerVideo } from "../../media";
import { playSound } from "../../steam";
import { holdVideoAudio } from "../../videoAudio";
import { SYMBOL, useControlPanel } from "./controlPanel";
import { dateTime, longClock } from "./time";
import { KeyHint, PadKey, pspText, Spinner } from "./ui";
import { GoTo, SceneSearch, VideoHelp } from "./videoPages";
import { StatusBox, TitleBar } from "./viewer";

/** A game's store trailer as an entry of the video player. */
export const trailerEntry = (appid: number, name: string): LocalVideo & { trailer: true } => ({ id: `trailer-${appid}`, kind: "clip", name, appid, created: 0, duration: 0, size: 0, thumb: "", folder: "", trailer: true });

const MODES = ["Normal", "Zoom", "Full Screen", "Original", "4:3"] as const, REPEAT = ["Repeat Off", "Repeat One", "Repeat All"] as const;
const SCAN = [0, 8, 24, 64]; // Forward and Reverse 1 to 3, in seconds of the video per second
const INFO = "dht-psp-video-display"; // "Display" stays as it was left
const shownInfo = () => { try { return localStorage.getItem(INFO) === "1"; } catch { return false; } };
const BLUE = "#4a68ff";

export function PspVideoPlayer({ list, index, nameOf, tint, backdrop, W, H, u, onClose }: { list: LocalVideo[]; index: number; nameOf: (v: LocalVideo) => string; tint: string; backdrop?: ReactNode; W: number; H: number; u: number; onClose: (index: number) => void }) {
  const [i, setI] = useState(index), [page, setPage] = useState<"" | "panel" | "scenes" | "goto" | "help">("");
  const [info, setInfo] = useState(shownInfo), [mode, setMode] = useState(0), [speed, setSpeed] = useState(1), [repeat, setRepeat] = useState(0), [shuffle, setShuffle] = useState(false), [ab, setAb] = useState<number[]>([]);
  const [scan, setScan] = useState(0), [slow, setSlow] = useState(false), [paused, setPaused] = useState(false), [failed, setFailed] = useState(false), [started, setStarted] = useState(false), [hint, setHint] = useState(true);
  const [t, setT] = useState([0, 0]), [note, setNote] = useState<{ text: string; mode?: boolean } | null>(null), [awake, setAwake] = useState(1); // the time shows for a moment after every button
  const v = useRef<HTMLVideoElement | null>(null), video = list[i], store = !!(video as { trailer?: boolean } | undefined)?.trailer;
  const total = Number.isFinite(t[1]) && t[1] > 0 ? t[1] : video?.duration ?? 0, now = useRef({ total, ab, speed, slow, repeat }); now.current = { total, ab, speed, slow, repeat };

  useEffect(() => { if (!hint || !started) return; const k = setTimeout(() => setHint(false), 3500); return () => clearTimeout(k); }, [hint, started]);
  useEffect(() => { setFailed(false); setStarted(false); setPaused(false); setScan(0); setSlow(false); setAb([]); setT([0, 0]); setAwake((n) => n + 1); }, [i]);
  useEffect(() => { if (!awake || (!started && !failed)) return; const k = setTimeout(() => setAwake(0), 4000); return () => clearTimeout(k); }, [awake, started, failed]);
  useEffect(() => { if (!note) return; const k = setTimeout(() => setNote(null), 2500); return () => clearTimeout(k); }, [note]);
  const scanning = useRef(0); scanning.current = scan;
  useEffect(() => {
    const k = setInterval(() => {
      const e = v.current, { ab, speed, slow } = now.current;
      if (!e || scanning.current) return;
      if (ab.length === 2 && e.currentTime >= ab[1]) e.currentTime = ab[0];
      setT([e.currentTime, e.duration]); setPaused(e.paused && !e.ended && e.readyState > 1);
      const rate = slow ? 0.5 : speed; if (e.playbackRate !== rate) e.playbackRate = rate;
    }, 200);
    return () => clearInterval(k);
  }, []);
  // fast forward and reverse: a jump every quarter of a second, without sound
  const playAfter = useRef(true);
  useEffect(() => {
    const e = v.current;
    if (!scan || !e) return;
    const release = holdVideoAudio(); // (no other music in between)
    let at = e.currentTime;
    playAfter.current = true; e.pause();
    const k = setInterval(() => {
      const end = now.current.total - 0.3;
      at += Math.sign(scan) * SCAN[Math.abs(scan)] * 0.25;
      if (at <= 0 || (end > 0 && at >= end)) { at = Math.max(0, Math.min(end, at)); setScan(0); }
      if (!e.seeking) e.currentTime = at;
      setT([at, e.duration]);
    }, 250);
    return () => { clearInterval(k); e.currentTime = Math.max(0, at); if (playAfter.current && e.isConnected) void e.play().catch(() => {}); release(); };
  }, [scan]);

  const say = (text: string, m?: boolean) => setNote({ text, mode: m });
  const close = () => { playSound("back"); onClose(i); };
  const file = (d: number, sound = true) => { const k = shuffle && list.length > 1 ? (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length : i + d; if (!list[k]) return false; setI(k); if (sound) playSound("move"); return true; };
  /** To the beginning first, then to the file before, as on the console. */
  const previous = () => { if (v.current && t[0] > 3) { setScan(0); v.current.currentTime = 0; playSound("move"); } else file(-1); };
  const seek = (to: number) => { const e = v.current; if (!e) return; setScan(0); e.currentTime = Math.max(0, total ? Math.min(total - 0.3, to) : to); setT([to, e.duration]); void e.play().catch(() => {}); setPaused(false); };
  const play = () => { setScan(0); setSlow(false); void v.current?.play().catch(() => {}); setPaused(false); };
  const pause = () => { playAfter.current = false; setScan(0); v.current?.pause(); setPaused(true); };
  const toggle = () => (scan || slow || v.current?.paused ? play() : pause());
  const wind = (d: number) => { const n = Math.sign(scan) === d ? (Math.abs(scan) % 3) + 1 : 1; setSlow(false); setScan(d * n); say(`${d > 0 ? "Forward" : "Reverse"} ${n}`); };
  const slowly = () => { setScan(0); setSlow(true); void v.current?.play().catch(() => {}); setPaused(false); say("Slow Motion"); };
  const step = () => { const e = v.current; if (!e) return; pause(); e.currentTime = Math.min(total ? total - 0.05 : Infinity, e.currentTime + 1 / 30); };
  const faster = (d: number) => { const n = Math.round(Math.max(5, Math.min(20, speed * 10 + d))) / 10; if (n !== speed) setSpeed(n); };
  const show = () => setInfo((x) => { try { localStorage.setItem(INFO, x ? "0" : "1"); } catch { /* until the next start */ } return !x; });
  const resume = useRef(false), open = (p: "scenes" | "goto" | "help") => { resume.current = !v.current?.paused || !!scan; pause(); setPage(p); }, shut = () => { setPage(""); if (resume.current) play(); };
  const canSearch = total >= 30 && !failed, loops = repeat || shuffle || ab.length;
  const ended = () => { if (repeat === 1) return; if (store && list.length < 2) { if (!repeat) close(); return; } if (!file(1, false)) { if (repeat === 2) { if (i) setI(0); else seek(0); } else close(); } };

  const key = (k: string) => <PadKey k={k} u={u} plain />;
  const ctl = useControlPanel([
    [
      { id: "scenes", label: "Scene Search", hint: key("X"), icon: SYMBOL.scenes, off: !canSearch, run: () => open("scenes") },
      { id: "goto", label: "Go To", icon: SYMBOL.goTo, off: !total, run: () => open("goto") },
      { id: "audio", label: "Audio Options", icon: SYMBOL.note, off: true, run: () => {} },
      { id: "subtitles", label: "Subtitle Options", icon: SYMBOL.subtitle, off: true, run: () => {} },
      { id: "mode", label: "Screen Mode", icon: SYMBOL.viewMode, run: () => { const n = (mode + 1) % MODES.length; setMode(n); say(MODES[n], true); } },
      { id: "info", label: "Display", icon: SYMBOL.display, on: info, run: show },
      { id: "help", label: "Help", icon: SYMBOL.help, run: () => open("help") },
    ],
    [
      { id: "prev", label: "Previous", hint: key("L1"), icon: SYMBOL.prev, run: previous },
      { id: "next", label: "Next", hint: key("R1"), icon: SYMBOL.next, off: !list[i + 1] && !shuffle, run: () => { file(1); } },
      { id: "rew", label: "Fast Reverse", hint: key("◀"), icon: SYMBOL.rewind, run: () => wind(-1) },
      { id: "ff", label: "Fast Forward", hint: key("▶"), icon: SYMBOL.forward, run: () => wind(1) },
      { id: "slow", label: "Slow Motion", icon: SYMBOL.slow, on: slow, run: slowly },
      { id: "frame", label: "Frame Advance", icon: SYMBOL.frame, run: step },
      { id: "play", label: "Play", icon: SYMBOL.play, run: play },
      { id: "faster", label: "Playback Speed (+)", hint: key("▲"), icon: SYMBOL.faster, off: speed >= 2, run: () => faster(1) },
      { id: "slower", label: "Playback Speed (-)", hint: key("▼"), icon: SYMBOL.slower, off: speed <= 0.5, run: () => faster(-1) },
      { id: "pause", label: "Pause", icon: SYMBOL.pause, run: toggle },
      { id: "stop", label: "Stop", hint: key("B"), icon: SYMBOL.stop, run: close },
    ],
    [
      { id: "ab", label: "A-B Repeat", icon: SYMBOL.ab, w: 28, on: !!ab.length, run: () => { const at = v.current?.currentTime ?? 0; if (ab.length === 1 && at > ab[0] + 0.5) { setAb([ab[0], at]); say("A-B Repeat"); } else if (ab.length === 2) { setAb([]); say("Repeat Off"); } else { setAb([at]); say("A-"); } } },
      { id: "repeat", label: "Repeat", icon: SYMBOL.repeat, w: 26, on: !!repeat, run: () => { const n = (repeat + 1) % 3; setRepeat(n); say(REPEAT[n]); } },
      { id: "shuffle", label: "Shuffle", icon: SYMBOL.shuffle, w: 38, on: shuffle, off: list.length < 2, run: () => { setShuffle(!shuffle); say(shuffle ? "Shuffle Off" : "Shuffle On"); } },
      { id: "clear", label: "Clear", icon: SYMBOL.clear, w: 38, off: !loops, run: () => { setRepeat(0); setShuffle(false); setAb([]); say("Repeat Off"); } },
    ],
  ], "info", () => setPage(""));
  const sub = useRef<(b: string) => void>(() => {}), hold = useRef<{ t?: ReturnType<typeof setTimeout> }>({});
  useEffect(() => () => clearTimeout(hold.current.t), []);
  const input = useRef<(b: string, again: boolean) => void>(() => {});
  input.current = (btn, again) => {
    if (page === "scenes" || page === "goto" || page === "help") { if (!(again && (btn === "a" || btn === "b" || btn === "x"))) sub.current(btn); return; }
    setAwake((n) => n + 1);
    if (btn === "b") { if (!again) { if (page) ctl.handle(btn); else close(); } return; }
    if (btn === "l1" || btn === "r1") { if (!again) { if (btn === "l1") previous(); else file(1); } return; }
    if (btn === "menu") { if (!again) toggle(); return; }
    if (page) { ctl.handle(btn); return; }
    if ((btn === "left" || btn === "right") && again) { // held: as long as the button is down
      clearTimeout(hold.current.t); hold.current.t = setTimeout(() => (slow ? pause() : play()), 500);
    } else if (btn === "left" || btn === "right") { clearTimeout(hold.current.t); if (btn === "right" && paused && !scan) slowly(); else wind(btn === "left" ? -1 : 1); }
    else if (btn === "up" || btn === "down") faster(btn === "up" ? 1 : -1);
    else if (again) return;
    else if (btn === "a") toggle();
    else if (btn === "x") { if (canSearch) { playSound("select"); open("scenes"); } }
    else if (btn === "y") { playSound("menu"); setPage("panel"); }
  };
  useEffect(() => pushModalInput((e) => { input.current(e.btn, e.repeat); return true; }), []);

  const showTime = info || paused || !!scan || slow || !!awake || page === "scenes" || page === "goto";
  const box = mode === 4 ? { left: (W - (H * 4) / 3) / 2, top: 0, width: (H * 4) / 3, height: H, objectFit: "fill" as const } : { left: 0, top: 0, width: W, height: H, objectFit: (["contain", "cover", "fill", "none"] as const)[mode] };
  const common = { sound: true, loop: repeat === 1, videoRef: (e: HTMLVideoElement | null) => { v.current = e; }, onReady: () => setStarted(true), onNone: () => setFailed(true), onEnded: ended, style: { position: "absolute" as const, ...box } };
  const sign = scan ? <>{scan > 0 ? SYMBOL.forward : SYMBOL.rewind}</> : paused ? SYMBOL.pause : slow ? SYMBOL.slow : SYMBOL.play, left = Math.max(0, total - t[0]);
  return (
    <div className="dht-psp-video" style={{ position: "absolute", inset: 0, zIndex: 40, background: "#000", overflow: "hidden" }}>
      {video && !failed && (store ? <TrailerVideo key={video.id} appid={video.appid} quality="high" {...common} /> : <LocalVideoView key={video.id} video={video} {...common} />)}
      {!failed && !started && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Spinner size={26 * u} /></div>}
      {failed && <div style={{ ...pspText, position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 * u }}>{store ? "There is no trailer for this game." : "This video cannot be played."}</div>}
      {page === "scenes" && <SceneSearch video={video} store={store} total={total} at={t[0]} W={W} H={H} u={u} input={sub} onAt={(x) => setT([x, total])} onPick={(x) => { setPage(""); seek(x); }} onClose={shut} />}
      {(info || page === "scenes") && video && <TitleBar kind="video" name={nameOf(video)} right={video.created ? dateTime(video.created) : undefined} tint={tint} u={u} />}
      {store && !page && <div className="dht-psp-video-back" style={{ ...pspText, position: "absolute", left: 0, right: 0, bottom: 34 * u, display: "flex", justifyContent: "center", fontSize: 14 * u, opacity: hint || failed ? 1 : 0, transition: "opacity 300ms" }}><KeyHint k="B" label="Back" u={u} /></div>}
      {!failed && <div className="dht-psp-video-time" style={{ opacity: showTime ? 1 : 0, transition: "opacity 250ms", pointerEvents: "none", ...pspText }}>
        <div style={{ position: "absolute", left: 14 * u, bottom: 3.5 * u, display: "flex", alignItems: "center", gap: 2 * u, visibility: page === "scenes" ? "hidden" : undefined }}>
          <span style={{ width: (scan ? 22 : 18) * u, height: 18 * u, filter: "drop-shadow(0 1px 2px rgba(0,0,0,.7))" }}>{sign}</span>
          {!!scan && <span style={{ width: 11 * u, height: 11 * u, borderRadius: "50%", background: "#fff", color: "#222", fontSize: 9.5 * u, lineHeight: `${11 * u}px`, fontWeight: 800, textAlign: "center", textShadow: "none" }}>{Math.abs(scan)}</span>}
          {!scan && speed !== 1 && <span className="dht-psp-video-speed" style={{ fontSize: 12.5 * u }}>x{speed.toFixed(1)}</span>}
        </div>
        {total > 0 && <span className="dht-psp-video-left" style={{ position: "absolute", left: W - 304 * u, bottom: 18 * u, fontSize: 13 * u, lineHeight: 1.3 }}>-{longClock(left)}</span>}
        <span className="dht-psp-video-clock" style={{ position: "absolute", right: 6 * u, bottom: 17.5 * u, fontSize: 15 * u, lineHeight: 1.3, padding: `0 ${2 * u}px`, background: "rgba(10,10,16,0.45)" }}><span style={{ color: BLUE }}>{longClock(t[0])}</span>/{total ? longClock(total) : "--:--:--"}</span>
        <div style={{ position: "absolute", right: 6 * u, bottom: 10 * u, width: 298 * u, height: 4 * u, background: "linear-gradient(#fff, #cfcfcf)", boxShadow: "0 1px 3px rgba(0,0,0,.6)" }}><div style={{ height: "100%", width: `${total ? Math.min(100, (t[0] / total) * 100) : 0}%`, background: `linear-gradient(${BLUE}, #2a3fc0)` }} /></div>
      </div>}
      {note && !page.match(/scenes|help/) && <StatusBox {...note} u={u} />}
      {page === "goto" && <GoTo total={total} at={t[0]} u={u} input={sub} onPick={(x) => { setPage(""); seek(x); }} onClose={shut} />}
      {page === "help" && <VideoHelp backdrop={backdrop} tint={tint} u={u} H={H} input={sub} onClose={() => { setPage("panel"); if (resume.current) play(); }} />}
      {page === "panel" && ctl.view(u, { left: 189.5 * u, top: 49 * u, transform: "translateX(-50%)" }, true)}
    </div>
  );
}
