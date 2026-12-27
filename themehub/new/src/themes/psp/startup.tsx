// The start-up sequence: a dot of light draws thin lines across a black screen, the device's name comes up on them, light in the
// month's colour runs along the lines and rises, and opens onto the menu. Drawn and composed for this theme; the order and the
// lengths of the steps are those of the PSP's own start (measured on firmware 6.61), nothing of it is included.
// It runs once after Steam has started. A video chosen in ThemeHub's "Startup video for this skin" takes its place.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { callable } from "@decky/api";
import { RGB } from "../../color";
import { IntroVideoPlayer } from "../../engine/IntroVideoPlayer";
import { selectedIntroFile } from "../../introIdentity";
import { pushModalInput } from "../../input";
import { getSettings, Settings } from "../../settings";
import { startupIntroEnabled } from "../../startupPreferences";
import { uiWindow } from "../../steam";

const KEY = "dht-psp-startup", g = globalThis as any;
const readVideo = callable<[string], string>("read_intro_video");
export const startupOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const setStartupOn = (on: boolean) => { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "off"); } catch { /* stays as it is */ } };
let replay: (() => void) | null = null;
/** Shows it now (after it was switched on). */
export const playStartup = () => replay?.();

// ───────────── the picture ─────────────
/** Before the lines: the dot. Then the console's 3.5 seconds. */
const DOT = 700, END = DOT + 3500;
/** A value over time: [ms, value] pairs, straight between them (two pairs at one time: a jump). */
const at = (t: number, ...keys: number[][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + ((y - x) * (t - a)) / (b - a); }
  return keys[keys.length - 1][1];
};
const rgba = (c: RGB, a: number) => `rgba(${c.map((v) => Math.round(v)).join(",")},${Math.max(0, Math.min(1, a))})`;

/** One moment of the sequence; returns how strongly the name shows. */
export function drawStartup(ctx: CanvasRenderingContext2D, ms: number, W: number, H: number, month: RGB): number {
  const t = ms - DOT, u = Math.min(W / 480, H / 272), mid = H / 2;
  const tone = at(t, [0, 0], [3000, 1]), color = month.map((v) => 255 + (v - 255) * tone) as RGB;
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(0,0,0,${at(t, [2650, 1], [3300, 0])})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";

  // light from below, rising over the whole screen at the end
  const glow = at(t, [0, 0], [2450, 0.41], [2800, 1], [3000, 1], [3500, 0]), rise = at(t, [2450, 0], [2800, 1]) ** 2;
  if (glow > 0) {
    const top = -H * rise, fill = ctx.createLinearGradient(0, H, 0, top);
    for (let i = 0; i <= 12; i++) fill.addColorStop(i / 12, rgba(color, glow * Math.exp((-8.7 * i) / 12)));
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
  }
  // the cloud of light behind the name, which opens
  const cloud = at(t, [500, 0], [2450, 0.49], [3000, 0]), open = at(t, [2450, 0], [3000, 1]) ** 2;
  if (cloud > 0) {
    const rx = 256 * u * (at(t, [2000, 1], [2450, 2]) + 8 * open), ry = 26 * u * (1 + 59 * open);
    ctx.save();
    ctx.translate(W / 2, mid);
    ctx.scale(rx, ry);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (let i = 0; i <= 8; i++) fill.addColorStop(i / 8, rgba(color, cloud * 0.72 * Math.cos((i / 8) * (Math.PI / 2)) ** 2));
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  // three lights running along the lines from the left
  const run = (y: number, alpha: number, length: number, thick: number) => {
    if (alpha <= 0 || length <= 0) return;
    const w = W * length, x = ctx.createLinearGradient(0, 0, w, 0);
    for (const [k, a] of [[0, 0.75], [0.35, 0.62], [0.6, 0.3], [0.8, 0.1], [1, 0]]) x.addColorStop(k, rgba(color, a * alpha));
    ctx.fillStyle = x;
    for (const [h, a] of [[thick * 3, 0.22], [thick * 1.6, 0.4], [thick * 0.6, 1]]) { ctx.globalAlpha = a; ctx.fillRect(0, mid + y * u - (h * u) / 2, w, h * u); }
    ctx.globalAlpha = 1;
  };
  run(-5.5, at(t, [500, 0], [1000, 1], [1500, 0]), at(t, [500, 0], [1000, 1], [1500, 1], [1500, 0], [2000, 2]), 1.6);
  run(1, at(t, [0, 0], [500, 1], [1000, 0], [1500, 1], [2000, 0.5], [2450, 0]) * 0.7, at(t, [0, 0], [500, 1], [1000, 1], [1000, 0], [1500, 1], [2000, 1], [2000, 0], [2450, 2]), 1.2);
  run(5.5, at(t, [0, 0], [500, 0.9], [1000, 0], [1500, 0.9], [2000, 0.8], [2450, 0]), at(t, [0, 0], [500, 1], [1000, 2], [1000, 0], [1500, 1], [2000, 2], [3000, 3]), 1.6);

  // the lines: drawn outwards from the dot, spread and gone when the menu comes
  const drawn = at(t, [-250, 0], [350, 1]), seen = at(t, [-250, 0], [100, 0.8], [2450, 1], [3300, 0]), spread = 1 + 5 * at(t, [2300, 0], [3400, 1]) ** 2;
  if (seen > 0 && drawn > 0) {
    const reach = (W / 2) * (1 - (1 - drawn) ** 3), fill = ctx.createLinearGradient(W / 2 - reach, 0, W / 2 + reach, 0);
    for (const [k, a] of [[0, drawn < 1 ? 0 : 0.8], [0.25, 0.8], [0.5, 1], [0.75, 0.8], [1, drawn < 1 ? 0 : 0.8]]) fill.addColorStop(k, rgba(color.map((v) => (v + 255) / 2) as RGB, a * seen * 0.5));
    ctx.strokeStyle = fill;
    [-6.2, -3.6, -1.2, 4.4, 5.8].forEach((y, n) => {
      ctx.lineWidth = Math.max(1, (n === 4 ? 0.6 : 0.4) * u);
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const k = i / 40, x = W / 2 + (k * 2 - 1) * reach;
        const swell = Math.sin(k * 3.1 + n * 0.9 + ms * 0.0007) * 0.9 + Math.sin(k * 5.3 - n + ms * 0.0011) * 0.35;
        ctx[i ? "lineTo" : "moveTo"](x, mid + (y * spread + swell * (1 + (spread - 1) * 3)) * u);
      }
      ctx.stroke();
    });
  }
  // the dot: comes in from the left, slows down and turns into the lines
  const dot = at(ms, [0, 0], [120, 1], [DOT - 250, 1], [DOT + 80, 0]);
  if (dot > 0) {
    const k = 1 - (1 - Math.min(1, ms / (DOT - 200))) ** 3, x = W * (0.12 + 0.38 * k), r = (9 + 30 * at(ms, [DOT - 250, 0], [DOT + 80, 1])) * u;
    const fill = ctx.createRadialGradient(x, mid, 0, x, mid, r);
    for (const [p, a] of [[0, 1], [0.22, 0.95], [0.32, 0.4], [0.6, 0.1], [1, 0]]) fill.addColorStop(p, `rgba(255,255,255,${a * dot})`);
    ctx.fillStyle = fill;
    ctx.fillRect(x - r, mid - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "source-over";
  return at(t, [0, 0], [500, 1], [1500, 1], [2100, 0]);
}

// ───────────── the sound ─────────────
/** A soft chord that opens with the light, a bell for each run along the lines, and a long last chord. */
export function startupSound(c: BaseAudioContext, out: AudioNode, t0: number) {
  const hall = c.createConvolver(), wet = c.createGain(), dry = c.createGain(), len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  hall.buffer = ir; wet.gain.value = 1.25; dry.gain.value = 1.75;
  hall.connect(wet).connect(out); dry.connect(out);
  const tone = (f: number, start: number, attack: number, hold: number, release: number, level: number, type: OscillatorType = "sine", pan = 0) => {
    const o = c.createOscillator(), a = c.createGain(), p = c.createStereoPanner(), s = t0 + start;
    o.type = type; o.frequency.value = f; p.pan.value = pan;
    a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(level, s + attack); a.gain.setValueAtTime(level, s + attack + hold); a.gain.exponentialRampToValueAtTime(0.0001, s + attack + hold + release);
    o.connect(a).connect(p); p.connect(dry); p.connect(hall);
    o.start(s); o.stop(s + attack + hold + release + 0.05);
  };
  const bell = (f: number, start: number, level: number, pan: number) => { tone(f, start, 0.006, 0, 1.6, level, "sine", pan); tone(f * 2.76, start, 0.004, 0, 0.5, level * 0.22, "sine", pan); };
  [110, 164.81, 220, 277.18].forEach((f, i) => { tone(f, 0.55, 1.7, 0.5, 1.5, 0.05, "triangle", (i - 1.5) / 3); tone(f * 1.004, 0.55, 1.9, 0.3, 1.5, 0.04, "sine", (1.5 - i) / 3); });
  bell(1318.5, 0.05, 0.05, -0.5);
  [[659.26, 0.75], [880, 1.25], [830.61, 1.75], [1108.73, 2.25]].forEach(([f, s], i) => bell(f, s, 0.09, i % 2 ? 0.35 : -0.35));
  [146.83, 220, 369.99, 554.37, 739.99].forEach((f, i) => tone(f, 3.1, 0.35, 0.25, 2.4, i > 2 ? 0.05 : 0.075, i ? "sine" : "triangle", (i - 2) / 4));
}
/** Starts the sound at the volume of the menu's sounds; returns how to fade it out. */
function ring(): () => void {
  const s = getSettings();
  try {
    const AC = (uiWindow() as any).AudioContext ?? g.AudioContext;
    if (!s.sounds || !AC) return () => {};
    const c: AudioContext = new AC(), out = c.createGain();
    out.gain.value = Math.max(0, Math.min(1, s.sfxVolume / 100)); out.connect(c.destination);
    startupSound(c, out, c.currentTime + 0.03);
    const close = () => { void c.close().catch(() => {}); }, over = setTimeout(close, 9000);
    return () => { clearTimeout(over); try { out.gain.setTargetAtTime(0, c.currentTime, 0.08); } catch { /* closed */ } setTimeout(close, 500); };
  } catch { return () => {}; }
}

// ───────────── when ─────────────
const calm = () => { try { return getSettings().animations === false || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
const inGame = () => { try { return !!(g.DFL?.Router ?? g.Router)?.MainRunningApp; } catch { return false; } };

/** `host`: ThemeHub's own settings; `color`: the month's (or the chosen) colour. Steam keeps what is on `globalThis` until it is started again. */
export function PspStartup({ host, color }: { host: Settings; color: RGB }) {
  // (a video or picture that ThemeHub itself shows at the start is enough)
  const [run, setRun] = useState(() => (!g.__pspXmbStarted && !calm() && !inGame() && !host.startupSplash && !selectedIntroFile(host) && startupOn() && startupIntroEnabled() ? 1 : 0));
  useEffect(() => { g.__pspXmbStarted = true; const mine = () => setRun((n) => n + 1); replay = mine; return () => { if (replay === mine) replay = null; }; }, []);
  return run ? <Sequence key={run} color={color} onDone={() => setRun(0)} /> : null;
}

function Sequence({ color, onDone }: { color: RGB; onDone: () => void }) {
  const file = selectedIntroFile(getSettings());
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), name = useRef<HTMLDivElement>(null), hush = useRef(() => {}), over = useRef(false);
  const [video, setVideo] = useState<string | null | undefined>(file ? undefined : null); // undefined: being looked up, null: the drawn one
  const [leaving, setLeaving] = useState(false), [u, setU] = useState(0);
  const finish = (skipped = true) => {
    if (over.current) return;
    over.current = true;
    if (!skipped) return onDone();
    hush.current(); setLeaving(true); setTimeout(onDone, 260);
  };
  useEffect(() => pushModalInput(() => { finish(); return true; }), []);
  useEffect(() => {
    if (!file) return;
    let live = true;
    const give = setTimeout(() => { if (live) { live = false; setVideo(null); } }, 4000);
    readVideo(file).then((url) => { if (live) setVideo(url || null); }, () => { if (live) setVideo(null); }).finally(() => { live = false; clearTimeout(give); });
    return () => { live = false; clearTimeout(give); };
  }, []);
  useLayoutEffect(() => { const b = box.current!; setU(Math.min(b.clientWidth / 480, b.clientHeight / 272)); }, []);
  useEffect(() => {
    const cv = canvas.current, ctx = cv?.getContext("2d"), b = box.current!;
    if (video !== null) return;
    if (!cv || !ctx) return finish(false);
    const win = cv.ownerDocument.defaultView ?? window, W = (cv.width = b.clientWidth || 1280), H = (cv.height = b.clientHeight || 800);
    let raf = 0, t0 = -1;
    const tick = (now: number) => { // (does not run while Steam's window is hidden: it starts when it can be seen)
      if (t0 < 0) { t0 = now; hush.current = ring(); }
      const t = now - t0;
      if (t >= END) return finish(false);
      const shown = drawStartup(ctx, t, W, H, color);
      if (name.current) name.current.style.opacity = String(shown);
      b.style.background = "transparent"; // the canvas has its own black, which clears onto the menu
      b.dataset.t = String(Math.round(t));
      raf = win.requestAnimationFrame(tick);
    };
    raf = win.requestAnimationFrame(tick);
    return () => win.cancelAnimationFrame(raf);
  }, [video]);
  useEffect(() => () => { if (over.current) return; hush.current(); }, []);
  return (
    <div ref={box} className="dht-psp-startup" data-kind={video ? "video" : "drawn"} onClick={() => finish()} style={{ position: "absolute", inset: 0, zIndex: 95, background: "#000", opacity: leaving ? 0 : 1, transition: "opacity 240ms" }}>
      {video ? <IntroVideoPlayer url={video} onDone={() => finish()} onFailure={() => setVideo(null)} /> : null}
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: video ? "none" : "block" }} />
      {!video && <div ref={name} style={{ position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-52%)", textAlign: "center", opacity: 0, color: "#fff", font: `600 ${17 * u}px/1 var(--dht-xmb-font, inherit)`, letterSpacing: `${0.6 * u}px`, textShadow: `0 0 ${3 * u}px rgba(255,255,255,.55)` }}>Steam Deck</div>}
    </div>
  );
}
