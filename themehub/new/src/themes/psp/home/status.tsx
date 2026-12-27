// Date, time and battery at the top right.
import { useEffect, useRef, useState } from "react";
import { useStage } from "../../../input";
import { P3tSkin, ThemeText } from "../../../skins";
import { fmtDate, fmtTime, useBattery } from "../../../steam";
import { BatteryBannerView, BatterySprite, CLOCK_CHAR, CLOCK_HOME, CLOCK_PX } from "../../Xmb";
import { batteryBars, useBatteryDrawing, useSteadyBattery } from "../battery";

export function PspBattery({ level, charging, u, animate, shadow }: { shadow: string; level: number; charging: boolean; u: number; animate: boolean }) {
  return <div className="dht-xmb-battery" data-bars={batteryBars(level, charging)} style={{ position: "relative", filter: shadow }} dangerouslySetInnerHTML={{ __html: useBatteryDrawing(level, charging, animate, u) }} />;
}
export function PspStatus({ now, h24, k = 1, battery, clock, animate = true, size = 1, px = CLOCK_PX, strong }: { /** a dark edge and a soft halo, so that both can be read on a light game background too */ strong?: boolean; size?: number; px?: number; now: Date; h24: boolean; k?: number; battery?: P3tSkin["status"]; clock?: ThemeText; animate?: boolean }) {
  const bat = useSteadyBattery(useBattery());
  const { W, H } = useStage();
  const date = fmtDate(now);
  // The clock is drawn at the layout's size: the console's date and time are about 8.9 layout units per character at object scale 1.
  // The typefaces differ, so the text is measured once drawn: a wider one is made smaller, a narrower one keeps its letter size
  // and is spaced out to the console's width (growing it instead made the capitals up to 40% taller than on the real shots).
  const clockText = `${date} ${fmtTime(now, h24)}`;
  const spanRef = useRef<HTMLSpanElement>(null);
  const [{ fit, ls }, setFitting] = useState({ fit: 1, ls: 0 });
  const clockU = Math.min(W / 480, H / 272) * size, clockK = k * (clock?.scale ?? 1);
  useEffect(() => {
    const measure = () => {
      const el = spanRef.current;
      if (!el) return;
      // the layout width (offsetWidth), not the drawn one: the stage is scaled to the screen, and the drawn width would carry that
      // scale into the size twice (the clock came out 1/scale too big wherever the stage is not drawn 1:1, e.g. the preview or a TV)
      const w = el.offsetWidth || el.getBoundingClientRect().width;
      if (!w) return;
      const n = clockText.length, natural = (w - ls * n) / fit; // the width at fit 1 without spacing
      const want = CLOCK_CHAR * n * clockU * clockK;
      const next = natural > want ? { fit: Math.max(0.4, want / natural), ls: 0 } : { fit: 1, ls: clock ? (want - natural) / n : 0 }; // only a theme file's own font is spaced out
      if (Math.abs(next.fit - fit) > 0.015 || Math.abs(next.ls - ls) > 0.25) setFitting(next);
    };
    measure();
    // a theme's own font arrives after the first drawing: the text changes width, which measures it again
    const ro = typeof ResizeObserver !== "undefined" && spanRef.current ? new ResizeObserver(measure) : null;
    if (ro && spanRef.current) ro.observe(spanRef.current);
    const timers = [150, 500, 1200, 3000].map((ms) => setTimeout(measure, ms)); // …and a few more looks in case the observer misses it
    return () => { ro?.disconnect(); timers.forEach(clearTimeout); };
  }, [clockText, clockU, clockK, fit, ls, !!clock, px]);
  // a theme can move the clock (e.g. to the bottom of the screen)
  const u = clockU;
  // The place is vshmain.prx's, not the layout's: the text's right end and the middle of its line, stock 203 and 123 (layout units
  // from the centre, y up), moved by a theme's module patch (console_themes reads them as "right" and "mid"; checked on 276 real
  // shots). The layout's own x/y are not used by the console.
  const place = clock as (ThemeText & { right?: number; mid?: number }) | undefined;
  const anchorX = size !== 1 ? W - (240 - (place?.right ?? CLOCK_HOME.x)) * u : W / 2 + (place?.right ?? CLOCK_HOME.x) * u;
  const cy = (136 - (place?.mid ?? CLOCK_HOME.y)) * u;
  const banner = battery?.banner;
  const level = bat ? (bat.charging ? 1 : bat.level) : 1;
  return (
    <>
    {battery && !banner && <BatterySprite src={battery.battery} frames={battery.frames} level={bat ? (bat.charging ? 1 : bat.level) : 1} h={u} band />}
    {banner && bat && <BatteryBannerView banner={banner} u={u} W={W} level={level} charging={!!bat.charging} animate={animate} />}
    {/* the text: its right end at the place (stock 443 of 480), its line's middle at the height (stock 13 from the top) */}
    <div className="dht-xmb-clock dht-statusbar" style={{ position: "absolute", left: anchorX, top: cy, transform: `translate(-100%, -50%)`, transformOrigin: "100% 50%", whiteSpace: "nowrap", color: "var(--dht-xmb-clock, #fff)", fontFamily: "var(--dht-xmb-font, inherit)", fontSize: `calc(${px * u * clockK * fit}px * var(--dht-xmb-clock-scale, 1))`, lineHeight: 1, textShadow: `var(--dht-xmb-clock-shadow, ${strong ? `0 ${0.4 * u}px ${0.9 * u}px rgba(0,0,0,0.8), 0 0 ${2.4 * u}px rgba(0,0,0,0.65)` : "0 1px 3px rgba(0,0,0,0.5)"})` }}>
      <span ref={spanRef} style={{ opacity: "var(--dht-xmb-clock-alpha, 1)" as any, letterSpacing: ls ? `${ls}px` : undefined, marginRight: ls ? -ls : undefined }}>
        {clockText}
      </span>
    </div>
    {bat && !banner && (
      <div style={{ position: "absolute", left: size !== 1 ? W - 30 * u : W / 2 + 210 * u, top: cy, transform: "translateY(-50%)" }}>
        {battery ? <BatterySprite src={battery.battery} frames={battery.frames} level={bat.charging ? 1 : bat.level} h={10 * u} /> : <div style={{ marginTop: -2 * u }}><PspBattery level={bat.level} charging={!!bat.charging} u={u} animate={animate} shadow={strong ? `drop-shadow(0 ${0.4 * u}px ${0.45 * u}px rgba(0,0,0,0.8)) drop-shadow(0 0 ${1.7 * u}px rgba(0,0,0,0.5))` : "drop-shadow(0 1px 1px rgba(0,0,0,0.35))"} /></div>}
      </div>
    )}
    </>
  );
}
