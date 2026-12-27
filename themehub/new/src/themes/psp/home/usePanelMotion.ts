// The △ menu and the value lists (6.61): the clock goes, what is not selected dims, and △ moves the menu 20 to the left.
import { useLayoutEffect, useRef, useState } from "react";
import { PspChoice } from "../menus";
import type { XItem } from "./types";
import type { MenuState } from "../../../common";
import type { ThemeFx } from "../../../settings";

export interface UsePanelMotionInput {
  stockLook: boolean;
  menu: MenuState;
  fx: ThemeFx;
  nat: number;
  choice: PspChoice | null;
  cur: XItem;
  nest: { list: number; parent: number; cat: number; arrow: number; } | null;
  move: string | undefined;
}

export function usePanelMotion({ stockLook, menu, fx, nat, choice, cur, nest, move }: UsePanelMotionInput) {
  // ───── the △ menu and the value lists (6.61): the clock goes, what is not selected dims, and △ moves the menu 20 to the left ─────
  const optionsOpen = stockLook && menu.isOpen && !menu.stack[menu.stack.length - 1]?.settingsMenu, panelOpen = optionsOpen || (stockLook && !!choice);
  const shifted = panelOpen && !cur?.set, aside = shifted ? `translateX(${-20 * nat}px)` : undefined;
  const ghosts = useRef<HTMLDivElement>(null), hadPanel = useRef(false), [closing, setClosing] = useState(false), sideways = useRef(false);
  if (panelOpen) sideways.current = shifted;
  useLayoutEffect(() => {
    if (panelOpen) { hadPanel.current = true; setClosing(false); return; }
    if (!hadPanel.current) return;
    hadPanel.current = false;
    if (!move) return;
    setClosing(true);
    const t = setTimeout(() => setClosing(false), 220);
    return () => clearTimeout(t);
  }, [panelOpen, !!move]);
  useLayoutEffect(() => { // a closed panel left a copy of itself: it fades, unless another panel took its place
    const box = ghosts.current;
    if (!box?.childElementCount) return;
    for (const c of [...box.children] as HTMLElement[]) {
      if (panelOpen || !move) c.remove();
      else if (!c.dataset.leaving) { c.dataset.leaving = "1"; const a = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }); a.onfinish = a.oncancel = () => c.remove(); }
    }
  });
  const dimmed = (panelOpen || closing) && (() => {
    const run = (name: string) => `animation:${name} ${move ? "200ms linear" : "0s"} both${panelOpen ? "" : " reverse"}`;
    const cats = nest ? "" : `.dht-xmb-cat[data-selected=false]{${run("dhtPspDimCat" + (panelOpen ? "" : "X"))}}`;
    const names = ["", "X"].map((x) => `@keyframes dhtPspDim${x}{to{opacity:.42}}@keyframes dhtPspDimCat${x}{to{opacity:${(0.42 * fx.catLevel) / 100}}}@keyframes dhtPspDimUp${x}{to{opacity:.15}}`).join("");
    return names + `.dht-xmb-item[data-selected=false]{${run("dhtPspDim" + (panelOpen ? "" : "X"))}}.dht-xmb-parent[data-open=false]{${run("dhtPspDimUp" + (panelOpen ? "" : "X"))}}` + cats;
  })();
  return { panelOpen, aside, shifted, closing, sideways, ghosts, hadPanel, dimmed };
}
