// The video of an announcement.
import { useEffect, useRef, useState } from "react";
import { Navigation } from "@decky/ui";
import { pushModalInput } from "../../input";
import { playSound } from "../../steam";
import type { NewsMedia } from "./markup";
import { KeyHint, pspText, Spinner } from "./ui";

export const openWeb = (url: string) => { try { Navigation.NavigateToExternalWeb(url); } catch { /* no Steam around */ } };

/** A video of an announcement over the whole screen: the file itself, or YouTube's player with the console's buttons. */
export function NewsVideo({ media, W, H, u, onClose }: { media: Extract<NewsMedia, { kind: "video" | "youtube" }>; W: number; H: number; u: number; onClose: () => void }) {
  const tube = media.kind === "youtube" ? media.id : "", frame = useRef<HTMLIFrameElement>(null), file = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"wait" | "play" | "pause" | "failed">("wait"), [hint, setHint] = useState(true), time = useRef(0);
  const tell = (func: string, ...args: unknown[]) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  useEffect(() => {
    if (!tube) return;
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      let d: any; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
      if (d?.event === "onError") { setState("failed"); return; }
      const i = d?.event === "onStateChange" ? { playerState: d.info } : d?.info;
      if (typeof i?.currentTime === "number") time.current = i.currentTime;
      if (i?.playerState === 1) setState("play"); else if (i?.playerState === 2) setState((s) => (s === "wait" ? s : "pause")); else if (i?.playerState === 0) onClose();
    };
    const view = frame.current?.ownerDocument.defaultView ?? window; // (not the window this code runs in: Steam draws the home in another one)
    view.addEventListener("message", hear);
    // the player only reports back once it has been spoken to
    const t = setInterval(() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"), 500), late = setTimeout(() => setState((s) => (s === "wait" ? "failed" : s)), 15000);
    return () => { view.removeEventListener("message", hear); clearInterval(t); clearTimeout(late); };
  }, [tube]);
  useEffect(() => { if (state === "wait" || !hint) return; const t = setTimeout(() => setHint(false), 3500); return () => clearTimeout(t); }, [state, hint]);
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => {
    const v = file.current;
    if (btn === "b") { playSound("back"); onClose(); }
    else if (btn === "x" && tube) openWeb(`https://www.youtube.com/watch?v=${tube}`);
    else if (state === "failed" || state === "wait") return true;
    else if (btn === "a") { if (v) { if (v.paused) void v.play().catch(() => {}); else v.pause(); } else tell(state === "play" ? "pauseVideo" : "playVideo"); setHint(true); }
    else if (btn === "left" || btn === "right") { const d = btn === "left" ? -10 : 10; if (v) v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 0.3, v.currentTime + d)); else tell("seekTo", Math.max(0, time.current + d), true); }
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const show = hint || state !== "play";
  return (
    <div className="dht-psp-news-video" data-state={state} style={{ position: "absolute", inset: 0, zIndex: 45, background: "#000", overflow: "hidden" }}>
      {media.kind === "video" ? <video ref={file} autoPlay playsInline loop={media.loop} poster={media.poster} onPlaying={() => setState("play")} onPause={() => setState("pause")} onEnded={onClose} onError={() => setState("failed")} style={{ width: W, height: H, objectFit: "contain" }}>{media.urls.map((x, i) => <source key={x} src={x} onError={i === media.urls.length - 1 ? () => setState("failed") : undefined} />)}</video>
        : state !== "failed" && <iframe ref={frame} title="YouTube" tabIndex={-1} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media" src={`https://www.youtube-nocookie.com/embed/${tube}?${new URLSearchParams({ autoplay: "1", controls: "0", rel: "0", playsinline: "1", iv_load_policy: "3", disablekb: "1", enablejsapi: "1", origin: location.origin })}`} style={{ position: "absolute", inset: 0, width: W, height: H, border: 0, pointerEvents: "none" }} />}
      {state === "wait" && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Spinner size={26 * u} /></div>}
      {state === "failed" && <div style={{ ...pspText, position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 * u }}>This video cannot be played here.</div>}
      <div style={{ ...pspText, position: "absolute", left: 0, right: 0, bottom: 5 * u, display: "flex", justifyContent: "center", gap: 14 * u, fontSize: 14 * u, opacity: show ? 1 : 0, transition: "opacity 300ms" }}>
        {[...(state === "failed" || state === "wait" ? [] : [["A", state === "pause" ? "Play" : "Pause"]]), ["B", "Back"], ...(tube ? [["X", "YouTube"]] : [])].map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u} />)}
      </div>
    </div>
  );
}
