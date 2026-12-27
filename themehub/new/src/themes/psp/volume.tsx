// The console's volume display: a speaker and thirty steps along the bottom of the screen, bars up to the volume and dots after it.
// Steam's own bar stays hidden while the menu is on the screen (over a game, and on Steam's pages, it is Steam's).
import { useEffect, useRef, useState } from "react";
import { useThemeActive } from "../../performance";

const STEPS = 30, SHOWN = 2000;
const HIDE = '.WcupY86KdX0-,[class*="volumeindicator_VolumePopin_"],[class*="volumeindicator_VolumeIndicatorContainer_"]{visibility:hidden!important}';

export function PspVolume({ u, W, H }: { u: number; W: number; H: number }) {
  const on = useThemeActive(), [level, setLevel] = useState<number | null>(null), known = useRef<number | null>(null);
  const audio = (globalThis as any).SteamClient?.System?.Audio, usable = typeof audio?.GetDevices === "function" && typeof audio?.RegisterForVolumeButtonPressed === "function";
  useEffect(() => {
    if (!on || !usable) return;
    let alive = true, output: number | undefined, until = 0, news = 0, later: ReturnType<typeof setTimeout> | undefined, hide: ReturnType<typeof setTimeout> | undefined;
    const regs: any[] = [], listen = (name: string, f: (...a: any[]) => void) => { try { regs.push(audio[name]?.(f)); } catch { /* another version of Steam */ } };
    const show = () => { if (alive && known.current !== null && performance.now() < until) setLevel(known.current); };
    const read = () => { const at = news; return Promise.resolve(audio.GetDevices()).then((d: any) => {
      if (at !== news) return; // Steam has told a newer value in the meantime
      const all: any[] = d?.vecDevices ?? [], dev = all.find((x) => x.id === d.activeOutputDeviceId) ?? all.find((x) => x.bIsDefaultOutputDevice);
      if (dev && Number.isFinite(dev.flOutputVolume)) { output = dev.id; known.current = dev.flOutputVolume; show(); }
    }).catch(() => {}); };
    void read();
    listen("RegisterForVolumeButtonPressed", () => {
      until = performance.now() + SHOWN; clearTimeout(hide); hide = setTimeout(() => setLevel(null), SHOWN);
      show(); void read(); clearTimeout(later); later = setTimeout(read, 200); // (the button may come before the change)
    });
    listen("RegisterForDeviceVolumeChanged", (id: number, type: number, v: number) => { if (type === 1 && id === output && Number.isFinite(v)) { news++; known.current = v; show(); } });
    return () => { alive = false; clearTimeout(hide); clearTimeout(later); setLevel(null); regs.forEach((r) => { try { r?.unregister?.(); } catch { /* gone */ } }); };
  }, [on, usable]);
  if (!on || !usable) return null;
  // measured in the console's own 480 × 272 pixels
  const lit = level === null ? 0 : Math.round(Math.max(0, Math.min(1, level)) * STEPS), x = (n: number) => W / 2 + (n - 240) * u, y = (n: number) => H + (n - 272) * u, shade = `0 ${0.8 * u}px ${1.6 * u}px rgba(0,0,0,.6)`;
  return (
    <>
      <style>{HIDE}</style>
      {level !== null && <div className="dht-psp-volume" data-level={lit} style={{ position: "absolute", inset: 0, zIndex: 95, pointerEvents: "none" }}>
        <svg viewBox="0 0 24 24" style={{ position: "absolute", left: x(33), top: y(224), width: 22 * u, height: 22 * u, filter: `drop-shadow(${shade})` }}>
          <path d="M3 9h4.500L13 4.500v15L7.500 15H3z" fill="#fff" />
          <path d={lit ? "M15.800 8.800q2.600 3.200 0 6.400M18.300 6.300q4.600 5.700 0 11.400" : "M16 9.500l5 5M21 9.500l-5 5"} fill="none" stroke="#fff" strokeWidth="1.700" strokeLinecap="round" />
        </svg>
        {Array.from({ length: STEPS }, (_, i) => i < lit
          ? <div key={i} data-on="" style={{ position: "absolute", left: x(64.5 + 12 * i), top: y(228), width: 3 * u, height: 14 * u, background: "#fff", boxShadow: shade }} />
          : <div key={i} style={{ position: "absolute", left: x(65 + 12 * i), top: y(239), width: 2 * u, height: 2 * u, background: "#c5c5c5", boxShadow: shade }} />)}
      </div>}
    </>
  );
}
