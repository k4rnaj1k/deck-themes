// The panels at the right edge: the options menu (△) and a setting's list of values.
import { RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { playSound } from "../../steam";
import { getSettings } from "../../settings";
import { localizeLabel } from "../../i18n";
import type { useMenu } from "../../common";
import { DIRECTIONS, Order, ORDERS } from "./order";
import { cut, GLOW_CSS, glowStyle, KeyHint, panelGlass, pspText } from "./ui";

const RowBar = ({ u, h, late }: { u: number; h: number; late: boolean }) => <span className="dht-psp-rowbar" style={{ position: "absolute", left: 0, right: 0, top: "50%", height: h, marginTop: -h / 2, ...glowStyle(u, late) }} />;
/** ▶ behind a line that has a menu of its own. */
const MoreArrow = ({ u }: { u: number }) => <span style={{ position: "relative", flex: "none", width: 7 * u, height: 10 * u, background: "linear-gradient(90deg, rgba(255,255,255,0.1), #fff 85%)", clipPath: "polygon(0 0, 100% 50%, 0 100%)" }} />;

/** Panels fade in while they come the last bit from the right; closed ones fade where they stand (Xmb lets the copy fade). */
const panelCss = (u: number) => `@keyframes dhtPspChoice{from{transform:translateX(${56 * u}px)}}@keyframes dhtPspFade{from{opacity:0}}` + GLOW_CSS;
const PANEL_IN = "dhtPspChoice 200ms cubic-bezier(.21,1,.54,.95) both, dhtPspFade 200ms linear both";
function usePanel(ghosts: RefObject<HTMLDivElement | null> | undefined, still: boolean | undefined) {
  const ref = useRef<HTMLDivElement>(null), [quiet] = useState(!!still || !getSettings().animations);
  useLayoutEffect(() => {
    const el = ref.current;
    return () => { const g = ghosts?.current; if (el && g) { const c = el.cloneNode(true) as HTMLElement; c.style.animation = "none"; c.className = "dht-psp-ghost"; g.appendChild(c); } };
  }, []);
  return { ref, animation: quiet ? undefined : PANEL_IN };
}

// ───────────── options (△) ─────────────
/** The console's options menu: a third of the screen, in the theme's colour; its first line stands beside the selected item. */
export function PspOptionsMenu({ menu, tint, u, W, H, mid = H / 2, ghosts, still }: { mid?: number; /** where a closed panel fades away */ ghosts?: RefObject<HTMLDivElement | null>; /** it takes the place of another panel */ still?: boolean; menu: ReturnType<typeof useMenu>; tint: string; u: number; W: number; H: number }) {
  const top = menu.stack[menu.stack.length - 1], box = useRef<HTMLDivElement>(null), panel = usePanel(ghosts, still), at = `${menu.stack.length}/${top?.sel}`, start = useRef(at), moved = useRef(false);
  if (at !== start.current) moved.current = true;
  const pitch = 20 * u, all = (top?.items.length ?? 0) * pitch, y = Math.max(8 * u, Math.min(mid - 19.5 * u, H - 8 * u - all));
  useEffect(() => { const b = box.current, r = b?.children[top?.sel ?? 0] as HTMLElement | undefined; if (b && r) b.scrollTop = Math.max(Math.min(b.scrollTop, r.offsetTop), r.offsetTop + r.offsetHeight - b.clientHeight); }, [top?.sel, menu.stack.length]);
  if (!top) return null;
  return (
    <div ref={panel.ref} className="dht-psp-options" style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: W / 3, background: panelGlass(tint), animation: panel.animation }}>
      <style>{panelCss(u)}</style>
      <div ref={box} style={{ position: "absolute", left: 0, right: 0, top: y, maxHeight: H - y - 8 * u, overflow: "hidden" }}>
        {top.items.map((it, i) => (
          <div key={i} role="button" className="dht-menu-item" data-selected={i === top.sel} aria-disabled={it.disabled || undefined} onClick={() => menu.clickItem(i)}
            style={{ position: "relative", height: pitch, display: "flex", alignItems: "center", gap: 5 * u, padding: `0 ${5 * u}px`, boxSizing: "border-box", opacity: it.disabled ? 0.45 : 1 }}>
            {i === top.sel && <RowBar u={u} h={16.5 * u} late={!moved.current} />}
            <span style={{ ...pspText, ...cut, position: "relative", flex: 1, fontSize: 14 * u, lineHeight: 1.25, textShadow: `${0.8 * u}px ${1 * u}px ${1.8 * u}px rgba(0,0,0,0.85)` }}>{localizeLabel(it.label)}</span>
            {it.checked && <span style={{ ...pspText, position: "relative", fontSize: 12 * u }}>✓</span>}
            {it.sub && <MoreArrow u={u} />}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface PspChoice { /** the panel's own colour, on a page that is not in the menu's */ colour?: string; options: { label: string; /** at the right edge */ note?: string; swatch?: string; /** a row with its own submenu */ open?: () => void }[]; value: number; /** shown live while moving through the list; undefined = the old value again */ preview?: (i: number | undefined) => void; pick: (i: number) => void; title?: string; /** a list to tick: ✕ ticks and the panel stays open */ checked?: (i: number) => boolean; /** a submenu: ○ leads back to the menu it came from */ back?: () => void; /** the row selected at first, when it is not the value */ start?: number }
/** The console's list of values: a panel on the right quarter, the marked value beside the setting it belongs to. */
/** The orders of a list of games; each one opens its two directions. */
export function sortPanels(now: () => { order: Order; turned: boolean }, set: (o: Order, turned: boolean) => void, show: (c: PspChoice) => void) {
  const direction = (o: Order, title?: string, back?: () => void): PspChoice => ({ title, back, options: DIRECTIONS[o].map((label) => ({ label })), value: o === now().order && now().turned ? 1 : 0, pick: (i) => set(o, i === 1) });
  const orders = (title?: string, start?: number, back?: () => void): PspChoice => ({ title, start, back, options: ORDERS.map(([id, label], i) => ({ label, open: () => show(direction(id, label, () => show(orders(title, i, back)))) })), value: ORDERS.findIndex(([id]) => id === now().order), pick: () => {} });
  return { direction, orders };
}
export function PspChoicePanel({ options, value, preview, pick, title, checked, back, start, u, W, H, mid = H / 2, tint, ghosts, still, colour, onClose }: PspChoice & { ghosts?: RefObject<HTMLDivElement | null>; still?: boolean; u: number; W: number; H: number; /** the middle of the row it belongs to */ mid?: number; tint: string; onClose: () => void }) {
  const [sel, setSel] = useState(Math.max(0, start ?? value));
  const moved = useRef(false);
  const list = useRef<HTMLDivElement>(null), panel = usePanel(ghosts, still || !!back || start != null);
  const go = (i: number) => { const n = Math.max(0, Math.min(options.length - 1, i)); if (n !== sel) { moved.current = true; setSel(n); preview?.(n); playSound("move"); } };
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => {
    if (btn === "up") go(sel - 1);
    else if (btn === "down") go(sel + 1);
    else if (options[sel]?.open && (btn === "a" || btn === "right")) { playSound("select"); options[sel].open!(); }
    else if (btn === "a") { playSound("select"); pick(sel); if (!checked) onClose(); }
    else if (btn === "b" || btn === "left") { if (moved.current) preview?.(undefined); playSound("back"); (back ?? onClose)(); }
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const pitch = 20 * u, head = title ? 24 * u : 0, foot = checked ? 22 * u : 0, room = H - 24 * u - head - foot, all = options.length * pitch;
  // the marked value starts beside the setting; a long list starts higher so that it fits
  const top = Math.max(12 * u + head, Math.min(mid - 10 * u - Math.max(0, value) * pitch, H - 12 * u - foot - all));
  useEffect(() => { // not scrollIntoView: it would also scroll the screen towards the panel that is still sliding in
    const l = list.current, r = l?.children[sel] as HTMLElement | undefined;
    if (l && r) l.scrollTop = Math.max(Math.min(l.scrollTop, r.offsetTop), r.offsetTop + r.offsetHeight - l.clientHeight);
  }, [sel]);
  return (
    <div className="dht-psp-choice" style={{ position: "absolute", inset: 0, zIndex: 45 }} onClick={(e) => { if (e.target === e.currentTarget) input.current("b"); }}>
      <style>{panelCss(u)}</style>
      {/* between a menu and its submenu the panel stays where it is */}
      <div ref={panel.ref} style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: checked || options.some((o) => o.note) ? W / 3 : 140 * u, background: panelGlass(colour ?? tint), animation: panel.animation }}>
        {title && <div style={{ ...pspText, ...cut, position: "absolute", left: 6 * u, right: 6 * u, top: top - 20 * u, height: 17 * u, lineHeight: `${16 * u}px`, fontSize: 12 * u, borderBottom: `${Math.max(1, 0.6 * u)}px solid rgba(255,255,255,0.6)` }}>{title}</div>}
        {checked && <div style={{ ...pspText, position: "absolute", left: 6 * u, right: 6 * u, bottom: 5 * u, display: "flex", gap: 10 * u, fontSize: 11 * u }}><KeyHint k="A" u={u} label={options[sel]?.open ? "Enter" : checked(sel) ? "Hide" : "Show"} /><KeyHint k="B" u={u} label="Back" /></div>}
        <div ref={list} style={{ position: "absolute", left: 0, right: 0, top, maxHeight: Math.min(room, H - top - 12 * u - foot), overflow: "hidden" }}>
          {options.map((o, i) => (
            <div key={i} role="button" data-selected={i === sel} aria-checked={o.open ? undefined : checked?.(i)} aria-haspopup={o.open ? "menu" : undefined} onClick={() => { if (o.open) { playSound("select"); o.open(); return; } if (checked) go(i); pick(i); if (!checked) onClose(); }} style={{ ...pspText, ...cut, height: pitch, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 6 * u, padding: `0 ${6 * u}px`, fontSize: 14 * u, position: "relative" }}>
              {i === sel && <RowBar u={u} h={16.5 * u} late={!moved.current} />}
              {checked && (o.open ? <span style={{ width: 11 * u, flex: "none" }} /> : <svg viewBox="0 0 12 12" width={11 * u} height={11 * u} style={{ flex: "none", position: "relative" }}><rect x="0.7" y="0.7" width="10.6" height="10.6" rx="1.4" fill="rgba(0,0,0,0.25)" stroke="#fff" strokeWidth="1.1" />{checked(i) && <path d="M2.8 6.2 5.1 8.600 9.300 3.400" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}</svg>)}
              {o.swatch && <span style={{ width: 13 * u, height: 13 * u, flex: "none", background: o.swatch, boxShadow: "0 1px 2px rgba(0,0,0,0.4)", position: "relative" }} />}<span style={{ ...cut, position: "relative", flex: o.open || o.note ? 1 : undefined }}>{o.label}</span>{o.note && <span style={{ flex: "none", position: "relative", fontSize: 12 * u, opacity: 0.88 }}>{o.note}</span>}
              {o.open && <MoreArrow u={u} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
