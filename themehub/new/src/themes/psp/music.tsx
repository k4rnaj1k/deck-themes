// The console's music player.
import { useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { crossfadeName, CROSSFADE_MAX, musicPlayer, REPEAT_NAMES, useFullMusicPlayer, useMusic, usePlayer } from "../../musicPlayer";
import { useSettings } from "../../settings";
import { SYMBOL, useControlPanel } from "./controlPanel";
import { clock } from "./time";
import { cut, FADE_IN, FadeIn, FormatBadge, hintRow, PadKey, pspText, tallHint, TrackNumber } from "./ui";

/** The console's music player: album bar on top, the track on the focus line, time and progress at the bottom right. */
export function PspMusicScreen({ W, H, u, badge }: { W: number; H: number; u: number; badge: string }) {
  const p = usePlayer(), albums = useMusic(), s = useSettings();
  const open = p.open && !!p.album;
  const [panel, setPanel] = useState(false);
  const [left, setLeft] = useState(false); // time: elapsed or remaining
  useFullMusicPlayer(open);
  const album = p.album, track = album?.tracks[p.index];
  const other = (d: number) => {
    const all = albums ?? [], k = all.findIndex((a) => a.id === album?.id), to = all[k + d];
    if (k >= 0 && to?.tracks.length) musicPlayer.play(to, 0);
  };
  const k = (albums ?? []).findIndex((a) => a.id === album?.id);
  const ctl = useControlPanel([
    [
      { id: "pa", label: "Previous Group", icon: SYMBOL.prevAlbum, off: k <= 0, run: () => other(-1) },
      { id: "na", label: "Next Group", icon: SYMBOL.nextAlbum, off: k < 0 || k >= (albums?.length ?? 0) - 1, run: () => other(1) },
      { id: "prev", label: "Previous", icon: SYMBOL.prev, run: () => musicPlayer.prev() },
      { id: "next", label: "Next", icon: SYMBOL.next, run: () => musicPlayer.next() },
      { id: "rew", label: "Fast Reverse", icon: SYMBOL.rewind, run: () => musicPlayer.seek(-10) },
      { id: "ff", label: "Fast Forward", icon: SYMBOL.forward, run: () => musicPlayer.seek(10) },
      { id: "play", label: "Play", icon: SYMBOL.play, on: p.playing, run: () => { if (!p.playing) musicPlayer.toggle(); } },
      { id: "pause", label: "Pause", icon: SYMBOL.pause, on: !p.playing, run: () => { if (p.playing) musicPlayer.toggle(); } },
      { id: "stop", label: "Stop", icon: SYMBOL.stop, run: () => musicPlayer.stop() },
    ],
    [
      { id: "repeat", label: `Repeat: ${REPEAT_NAMES[p.repeat]}`, icon: SYMBOL.repeat, w: 26, on: p.repeat !== "off", run: () => musicPlayer.cycleRepeat() },
      { id: "shuffle", label: p.shuffle ? "Shuffle: On" : "Shuffle", icon: SYMBOL.shuffle, w: 38, on: p.shuffle, run: () => musicPlayer.setShuffle(!p.shuffle) },
      { id: "clear", label: "Clear", icon: SYMBOL.clear, w: 38, off: !p.shuffle && p.repeat === "off", run: () => { musicPlayer.setShuffle(false); musicPlayer.setRepeat("off"); } },
      { id: "fade", label: `Crossfade: ${crossfadeName(p.crossfade)}`, icon: SYMBOL.clock, on: p.crossfade > 0, run: () => musicPlayer.setCrossfade(p.crossfade >= CROSSFADE_MAX ? 0 : p.crossfade + 2) },
      { id: "info", label: left ? "Display: Remaining Time" : "Display: Elapsed Time", icon: SYMBOL.info, on: left, run: () => setLeft(!left) },
    ],
  ], "play", () => setPanel(false));
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => {
    if (btn === "l1" || btn === "l2") { musicPlayer.prev(); return true; }
    if (btn === "r1" || btn === "r2") { musicPlayer.next(); return true; }
    if (btn === "menu") { musicPlayer.stop(); return true; }
    if (btn === "x") { musicPlayer.setShuffle(!p.shuffle); return true; }
    if (panel) return ctl.handle(btn);
    if (btn === "a") musicPlayer.toggle();
    else if (btn === "left") musicPlayer.seek(-10);
    else if (btn === "right") musicPlayer.seek(10);
    else if (btn === "up") musicPlayer.prev();
    else if (btn === "down") musicPlayer.next();
    else if (btn === "y") setPanel(true);
    else if (btn === "b") musicPlayer.show(false); // the music goes on while you browse
    return true;
  };
  useEffect(() => { if (!open) { setPanel(false); return; } return pushModalInput((e) => input.current(e.btn)); }, [open]);
  if (!open || !album) return null;
  const mid = H * 0.5, x = 75 * u;
  const time = left && p.duration ? p.duration - p.time : p.time;
  const ext = /\.(\w{3,4})(?:[?#]|$)/.exec(track?.file ?? "")?.[1]?.toUpperCase();
  return (
    <div className="dht-xmb-music" style={{ position: "absolute", inset: 0, zIndex: 25, animation: s.animations ? FADE_IN : undefined }}>
      <FadeIn />
      <div className="dht-psp-music-bar" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 22 * u, background: "rgba(0,0,0,0.2)", display: "flex", alignItems: "center", padding: `0 ${14 * u}px 0 ${9 * u}px`, gap: 10 * u }}>
        <svg viewBox="0 0 12 14" width={11 * u} height={13 * u} style={{ flex: "none", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.5))" }}><path d="M3.500 0H12v11a2.300 2 0 1 1-1.600-2V3H5.100v9a2.300 2 0 1 1-1.600-2z" fill="#fff" /></svg>
        <span className="dht-psp-music-album" style={{ ...pspText, ...cut, fontSize: 14.5 * u, flex: 1 }}>{album.name}</span>
        <span style={{ ...pspText, fontSize: 14.5 * u }}>({p.index + 1}/{album.tracks.length})</span>
      </div>
      {/* the picture of the album, or the track's number, left of the line */}
      <div style={{ position: "absolute", left: 37 * u, top: mid, transform: "translate(-50%,-50%)" }}>
        {album.cover ? <img src={album.cover} alt="" style={{ display: "block", width: 54 * u, height: 54 * u, objectFit: "cover", boxShadow: "0 2px 6px rgba(0,0,0,0.5)" }} /> : <TrackNumber n={p.index + 1} u={u} />}
      </div>
      <div className="dht-psp-music-title" style={{ ...pspText, ...cut, position: "absolute", left: x, right: 6 * u, top: mid - 10 * u, transform: "translateY(-50%)", fontSize: 14.5 * u, lineHeight: 1.25 }}>{track?.title ?? ""}</div>
      <div style={{ position: "absolute", left: x, right: 6 * u, top: mid - 0.5 * u, height: Math.max(1, 0.9 * u), background: "rgba(255,255,255,0.92)", boxShadow: "0 1px 2px rgba(0,0,0,0.3)" }} />
      <div style={{ ...pspText, ...cut, position: "absolute", left: x, width: W - x - 60 * u, top: mid + 10.5 * u, transform: "translateY(-50%)", fontSize: 10.5 * u, lineHeight: 1.25 }}>{p.error || album.artist || track?.disc || "-"}</div>
      {ext && <FormatBadge text={ext} sound u={u} color={badge} style={{ position: "absolute", right: 6 * u, top: mid + 2.5 * u }} />}
      <div className="dht-psp-music-state" data-playing={p.playing} style={{ position: "absolute", left: 15 * u, bottom: 4 * u, width: 21 * u, height: 16 * u, color: "#fff", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.5))" }}>{p.playing ? SYMBOL.play : SYMBOL.pause}</div>
      {/* shuffle and repeat stay visible while they are on */}
      <div style={{ position: "absolute", left: 44 * u, bottom: 4 * u, display: "flex", gap: 6 * u, color: "#fff" }}>
        {p.shuffle && <div style={{ width: 32 * u, height: 16 * u }}>{SYMBOL.shuffle}</div>}
        {p.repeat !== "off" && <div style={{ ...pspText, display: "flex", alignItems: "center", fontSize: 10 * u }}><div style={{ width: 20 * u, height: 16 * u }}>{SYMBOL.repeat}</div>{p.repeat === "one" ? "1" : ""}</div>}
        {p.crossfade > 0 && <div style={{ ...pspText, display: "flex", alignItems: "center", fontSize: 10 * u, opacity: p.fading ? 1 : 0.7 }} title="Crossfade">⇌ {p.crossfade}s</div>}
      </div>
      <div className="dht-psp-music-time" style={{ ...pspText, position: "absolute", right: 6 * u, bottom: 16 * u, fontSize: 14.5 * u, lineHeight: 1.1 }}><span style={{ color: "#2c49dc", fontWeight: 600, textShadow: "0 0 2px rgba(255,255,255,.55)" }}>{left && p.duration ? "-" : ""}{clock(time)}</span> / {p.duration ? clock(p.duration) : "--:--"}</div>
      <div style={{ position: "absolute", right: 6 * u, bottom: 10 * u, width: 233 * u, height: 3 * u, background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.35)" }} role="progressbar" aria-valuenow={Math.round((p.duration ? p.time / p.duration : 0) * 100)}>
        <div style={{ height: "100%", width: `${Math.min(100, (p.duration ? p.time / p.duration : 0) * 100)}%`, background: "#3853d8" }} />
      </div>
      {panel && ctl.view(u, { right: 21 * u, bottom: 38 * u })}
      {!panel && <MusicHint u={u} />}
    </div>
  );
}
function MusicHint({ u }: { u: number }) {
  const [on, setOn] = useState(true);
  useEffect(() => { const t = setTimeout(() => setOn(false), 3000); return () => clearTimeout(t); }, []);
  return <div style={{ ...tallHint(u), bottom: 36 * u, opacity: on ? 1 : 0, transition: "opacity 400ms" }}><div style={hintRow(u)}><PadKey k="B" u={u} />XMB™</div><div style={hintRow(u)}><PadKey k="Y" u={u} />Control Panel</div></div>;
}
