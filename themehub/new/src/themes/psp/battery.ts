import { useEffect, useMemo, useRef, useState } from "react";
import { useThemeActive } from "../../performance";
import type { Battery } from "../../steam";
/** The console's battery: the terminal on the left, a thin rounded case and up to three separate bars (which fill up in turn
 *  while charging). Drawn in PSP pixels, measured on a capture. Plain markup, as the question over a running game is not part of the home. */
const SIZE = { w: 24.2, h: 13 }, CYCLE = 1600;
// read off firmware 6.61 at 90, 60, 52, 40, 30, 25 and 12 %: the bars go out from the tip, and charging fills them from the far end
export const batteryBars = (level: number, charging: boolean) => (charging ? 3 : level > 0.55 ? 3 : level > 0.27 ? 2 : level > 0.05 ? 1 : 0);
/** What goes into a box of the class dht-xmb-battery. While it charges, each bar is a picture of its own that only fades: the graphics chip
 *  does that by itself, so that the rhythm holds while Steam or the theme is busy. The rhythm follows the clock, not the moment of drawing:
 *  drawn anew, it goes on where it was (from the start, it would show the empty battery again each time). */
export function batteryDrawing(level: number, charging: boolean, animate: boolean, u: number): string {
  const svg = (inside: string, css = "") => `<svg viewBox="0 0 ${SIZE.w} ${SIZE.h}" width="${SIZE.w * u}" height="${SIZE.h * u}" style="display:block;overflow:visible;${css}">${inside}</svg>`;
  const bars = [16.8, 11.7, 6.6].slice(0, batteryBars(level, charging)).map((x) => `<rect x="${x}" y="3.3" width="3.3" height="6.4" fill="#fff"/>`);
  const shell = `<rect x="0" y="4" width="3.6" height="5" rx="0.6" fill="#fff"/><rect x="3.85" y="0.75" width="19.6" height="11.5" rx="1.3" fill="none" stroke="#fff" stroke-width="1.5"/>`;
  if (!charging || !animate) return svg(shell + bars.join(""));
  const began = -Math.round(performance.now() % CYCLE);
  return `<style>${[25, 50, 75].map((p, i) => `@keyframes dhtPspCharge${i + 1}{0%{opacity:0}${p}%,100%{opacity:1}}`).join("")}</style>${svg(shell)}${bars.map((b, i) => svg(b, `position:absolute;left:0;top:0;will-change:opacity;animation:dhtPspCharge${i + 1} ${CYCLE}ms step-end ${began}ms infinite`)).join("")}`;
}
/** The drawing for the home. ThemeHub halts every animation under a page that covers the home, at whatever picture it is:
 *  the battery stands still with all its bars then, and starts anew afterwards. */
export function useBatteryDrawing(level: number, charging: boolean, animate: boolean, u: number): string {
  const active = useThemeActive(), moves = animate && active, bars = batteryBars(level, charging);
  return useMemo(() => batteryDrawing(level, charging, moves, u), [bars, charging, moves, u]);
}
/** A weak battery or charger makes the Deck report "not charging" for a moment, again and again: the animation goes on meanwhile. */
export const CHARGE_HOLD = 4000;
export function useSteadyBattery(b: Battery | null): Battery | null {
  const last = useRef(0), [, tick] = useState(0);
  if (b?.charging) last.current = Date.now();
  const left = last.current + CHARGE_HOLD - Date.now(), held = !!b && !b.charging && left > 0;
  useEffect(() => { if (!held) return; const t = setTimeout(() => tick((n) => n + 1), left + 20); return () => clearTimeout(t); }, [held, b]);
  return held ? { ...b!, charging: true } : b;
}
