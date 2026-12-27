// The console's download page.
import { CSSProperties, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { fmtBytes, fmtLeft, pauseDownload, removeDownload, resumeDownload, useDownloads } from "../../downloads";
import { playSound } from "../../steam";
import { storages, withoutPaths } from "./storage";
import { Fetched } from "./partners";
import { cut, FADE_IN, FadeIn, KeyHint, PspBar, pspText } from "./ui";

/** What is left on the storage a game is on, as Steam knows it. */
function useFreeSpace(appid: number, on: boolean): { name: string; bytes: number } | null {
  const [v, set] = useState<{ name: string; bytes: number } | null>(null);
  useEffect(() => {
    if (!on) { set(null); return; }
    let alive = true;
    void (async () => {
      const g = globalThis as any, ds = g.appDetailsStore; let i = ds?.GetAppDetails?.(appid)?.iInstallFolder;
      if (i == null) { await ds?.RequestAppDetails?.(appid); i = ds?.GetAppDetails?.(appid)?.iInstallFolder; }
      const f = i == null || i < 0 ? null : (await storages()).find((x) => x.index === i);
      if (alive && f) set({ name: f.name, bytes: f.free });
    })().catch(() => {});
    return () => { alive = false; };
  }, [appid, on]);
  return v;
}
/** The console's download page (positions from the firmware's own: veil, message, file name, bar, amount). */
export function PspDownloadPage({ appid, name, first, u, H, onClose }: { appid: number; name: string; /** the game itself is missing, not an update */ first?: boolean; u: number; H: number; onClose: () => void }) {
  const d = useDownloads().byApp.get(appid), [asked, setAsked] = useState(false);
  const going = !!d && !d.completed && !d.paused && !d.update && !d.scheduled && !d.failed, over = d?.completed, active = going && d!.active;
  useEffect(() => { if (active || over) setAsked(false); }, [active, over]);
  useEffect(() => { if (!asked) return; const t = setTimeout(() => setAsked(false), 6000); return () => clearTimeout(t); }, [asked]); // stopped again at once
  const free = useFreeSpace(appid, !!d?.failed);
  const input = useRef<(b: string) => void>(() => {});
  input.current = (b) => {
    if (b === "b" || (b === "a" && over)) { playSound("back"); onClose(); }
    else if (b === "a") { playSound("select"); if (active) pauseDownload(appid); else { setAsked(true); resumeDownload(appid); } }
    else if (b === "y" && d && !over && !d.update) { playSound("back"); removeDownload(appid); onClose(); }
  };
  useEffect(() => pushModalInput((e) => { if (!e.repeat) input.current(e.btn); return true; }), []);
  const text = over ? "Download completed." : asked && !active ? "Please wait..." : d?.failed ? `The download has stopped.\n${withoutPaths(d.failed)}` : active ? "Downloading...\nPlease wait..." : going ? "Waiting for another download to finish." : d?.paused || (d && d.progress > 0) ? "The download is paused." : first ? "The game is not downloaded completely.\nDo you want to download it?" : "There is an update for this game.\nDo you want to download it?";
  const pct = over ? 1 : d?.progress ?? 0;
  return <Page u={u} H={H} text={text} name={name} value={pct} dim={!active && !over} bytes={d?.bytes ?? 0} total={d?.total ?? 0} rate={active ? d!.rate : 0} left={active ? d!.secondsLeft : 0} free={d?.failed && free ? `Free Space on ${free.name}: ${fmtBytes(free.bytes)}` : ""}
    keys={[["A", over ? "OK" : active ? "Pause" : d?.failed ? "Try Again" : "Download"], ...(d && !over && !d.update ? [["Y", "Cancel Download"]] : []), ...(over ? [] : [["B", "Back"]])]} />;
}
/** A download of another plugin, on the same page. `d` is gone when the plugin has taken it off its list. */
export function PspPartnerDownloadPage({ d, name, u, H, onClose }: { d?: Fetched; name: string; u: number; H: number; onClose: () => void }) {
  const [asked, setAsked] = useState(false), [wrong, setWrong] = useState("");
  const over = !d || d.state === "done" || d.state === "cancelled", failed = d?.state === "failed", active = d?.state === "active";
  useEffect(() => { setAsked(false); setWrong(""); }, [d?.state]);
  const ask = (f?: (id: string) => Promise<string>) => {
    if (!f || asked) return;
    setAsked(true); setWrong("");
    Promise.resolve(f(d!.id)).then((e) => setWrong(e || ""), (e) => setWrong(String(e?.message ?? e))).finally(() => setAsked(false));
  };
  const input = useRef<(b: string) => void>(() => {});
  input.current = (b) => {
    if (b === "b" || (b === "a" && over)) { playSound("back"); onClose(); }
    else if (b === "a" && failed && d!.from.retry) { playSound("select"); ask(d!.from.retry); }
    else if (b === "y" && !over && !failed && d!.from.cancel) { playSound("back"); ask(d!.from.cancel); }
    else if (b === "x" && !over && d!.from.openDownloads) { playSound("open"); d!.from.openDownloads(); }
  };
  useEffect(() => pushModalInput((e) => { if (!e.repeat) input.current(e.btn); return true; }), []);
  const text = wrong || (d?.state === "done" ? "Download completed." : over ? "The download was canceled." : asked ? "Please wait..." : failed ? `The download has stopped.\n${withoutPaths(d!.error ?? "")}` : active ? `${d!.step || "Downloading"}...\nPlease wait...` : `${d!.step || "Waiting"}...`);
  return <Page u={u} H={H} text={text} name={name} value={d?.state === "done" ? 1 : d?.progress ?? 0} dim={!active && d?.state !== "done"} bytes={d?.bytes ?? 0} total={d?.total ?? 0} rate={active ? d!.rate ?? 0 : 0} left={active ? d!.secondsLeft ?? 0 : 0}
    keys={over ? [["A", "OK"]] : [...(failed ? (d!.from.retry ? [["A", "Try Again"]] : []) : d!.from.cancel ? [["Y", "Cancel Download"]] : []), ...(d!.from.openDownloads ? [["X", "Details"]] : []), ["B", "Back"]]} />;
}
function Page({ u, H, text, name, value: pct, dim, bytes, total, rate, left, free, keys }: { u: number; H: number; text: string; name: string; value: number; dim: boolean; bytes: number; total: number; rate: number; left: number; free?: string; keys: string[][] }) {
  const at = (y: number, w: number, css: CSSProperties = {}): CSSProperties => ({ ...pspText, position: "absolute", left: "50%", width: w * u, top: H / 2 - y * u, transform: "translate(-50%,-50%)", textAlign: "center", ...css });
  return (
    <div className="dht-psp-download" style={{ position: "absolute", inset: 0, zIndex: 44, background: "rgba(54,54,54,0.94)", animation: FADE_IN }}>
      <FadeIn />
      <div className="dht-psp-download-text" style={at(67, 380, { fontSize: 15 * u, lineHeight: 1.4, whiteSpace: "pre-line" })}>{text}</div>
      <div style={at(3, 360, { ...cut, fontSize: 15 * u })}>{name}</div>
      <div style={at(-18, 380)}><PspBar value={pct} w={380 * u} h={9 * u} u={u} dim={dim} /></div>
      <div style={at(-37, 380, { display: "flex", justifyContent: "space-between", fontSize: 13 * u })}><span>{total > 0 ? `${fmtBytes(bytes)} / ${fmtBytes(total)}` : ""}</span><span>{Math.floor(Math.max(0, pct) * 100)}%</span></div>
      {!!free && <div className="dht-psp-download-free" style={at(-60, 380, { fontSize: 13 * u })}>{free}</div>}
      {(rate > 0 || left > 0) && <div style={at(-55, 380, { display: "flex", justifyContent: "space-between", fontSize: 13 * u })}><span>{rate ? `${fmtBytes(rate)}/s` : ""}</span><span>{fmtLeft(left)}</span></div>}
      <div style={at(-106, 480, { display: "flex", justifyContent: "center", gap: 16 * u, fontSize: 13.5 * u })}>{keys.map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u} />)}</div>
    </div>
  );
}
