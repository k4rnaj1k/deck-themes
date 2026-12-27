// What each button does in the menu.
import { useEffect, useRef, useState, type RefObject, type Dispatch, type SetStateAction } from "react";
import { clamp, Press } from "../../../input";
import { playSound } from "../../../steam";
import { groupOf, stepGroup, type Order, type Times } from "../order";
import { Level, type Place } from "../place";
import type { XCat, XItem, GameBackgroundPicker } from "./types";
import type { MenuState } from "../../../common";

export interface UseButtonsInput {
  stockLook: boolean;
  menu: MenuState;
  order: Order;
  arrived: Times | null;
  library: boolean;
  libraryInput: RefObject<((b: string) => void) | null>;
  cats: XCat[];
  catIdx: number;
  setCatIdx: (v: number | ((p: number) => number)) => void;
  back: RefObject<Place | undefined>;
  setStack: Dispatch<SetStateAction<Level[]>>;
  inFolder: boolean;
  items: XItem[];
  sel: number;
  cur: XItem;
  gameBackgroundPicker: GameBackgroundPicker;
  pressed: RefObject<number>;
  setSel: (i: number) => void;
  sectionSound: () => void;
  backSound: () => void;
  activate: (it: XItem | undefined) => void;
  options: () => void;
}

export function useButtons({ stockLook, menu, order, arrived, library, libraryInput, cats, catIdx, setCatIdx, back, setStack, inFolder, items, sel, cur, gameBackgroundPicker, pressed, setSel, sectionSound, backSound, activate, options }: UseButtonsInput) {
  // Holding a direction moves 20 rows a second on the console (measured on 6.61). Steam repeats a held button more slowly, so
  // the rows between two repeats are filled in; they stop with the next press or, after the button is let go, within one repeat.
  const held = useRef<{ at: number; timers: ReturnType<typeof setTimeout>[] }>({ at: 0, timers: [] });
  const stepRow = useRef<(d: number) => void>(() => {});
  stepRow.current = (d) => {
    const next = clamp(sel + d, 0, items.length - 1);
    if (next === sel) return;
    setSel(next);
    playSound("move");
  };
  const stopHeld = () => { held.current.timers.forEach(clearTimeout); held.current.timers = []; };
  useEffect(() => stopHeld, []);

  const [jumped, setJumped] = useState<{ now: string; n: number } | null>(null); // the letter is shown for a moment
  useEffect(() => { if (!jumped) return; const t = setTimeout(() => setJumped(null), 1500); return () => clearTimeout(t); }, [jumped]);
  const onInput = (p: Press): boolean => {
    pressed.current = Date.now(); back.current = undefined;
    stopHeld();
    if(gameBackgroundPicker.handle(p))return true;
    if (menu.handle(p)) return true;
    if (library && libraryInput.current) { libraryInput.current(p.btn); return true; }
    const n = items.length;
    switch (p.btn) {
      case "up":
      case "down": {
        const d = p.btn === "up" ? -1 : 1, now = performance.now();
        const gap = p.repeat ? Math.min(260, now - held.current.at) : 0;
        held.current.at = now;
        stepRow.current(d);
        for (let t = 50; t < gap - 20; t += 50) held.current.timers.push(setTimeout(() => stepRow.current(d), t));
        return true;
      }
      case "l1":
      case "r1": {
        const d = p.btn === "l1" ? -1 : 1, byGroup = stockLook && inFolder && items.filter((x) => x.game && !x.trailer).length > 8; // (a short list is quicker by rows)
        const groups = byGroup ? items.map((x) => (x.game ? groupOf(x.game, order, arrived) : "")) : [], real = [...new Set(groups.filter(Boolean))], jumps = real.length > 1;
        const to = jumps ? stepGroup(groups, sel, d) : -1, next = jumps ? (to < 0 ? sel : to) : clamp(sel + d * 8, 0, n - 1);
        if (jumps && groups[next]) setJumped((j) => ({ now: groups[next], n: (j?.n ?? 0) + 1 }));
        if (next !== sel) {
          setSel(next);
          playSound("move");
        }
        return true;
      }
      case "left":
      case "right": {
        if (inFolder) {
          if (p.btn === "left") {
            setStack((st) => st.slice(0, -1));
            backSound();
          }
          return true;
        }
        const next = clamp(catIdx + (p.btn === "left" ? -1 : 1), 0, cats.length - 1);
        if (next !== catIdx) {
          setCatIdx(next);
          sectionSound();
        }
        return true;
      }
      case "a":
        activate(cur);
        return true;
      case "b":
        if (inFolder) {
          setStack((st) => st.slice(0, -1));
          backSound();
          return true;
        }
        return false;
      case "y":
        options();
        return true;
      case "menu":
        if (cur?.game) options();
        return true;
    }
    return false;
  };
  return { jumped, onInput };
}
