// How the list on the screen came in, and the one that is leaving.
import { ReactNode, useEffect, useRef, useState } from "react";
import { LAYOUT } from "../../Xmb";
import { Level } from "../place";
import { type PspLayout } from "./layout";
import type { XCat } from "./types";

export interface UseColumnMotionInput {
  L: PspLayout | (typeof LAYOUT)["psp"];
  nat: number;
  catIdx: number;
  stack: Level[];
  cat: XCat;
  move: string | undefined;
}

export function useColumnMotion({ L, nat, catIdx, stack, cat, move }: UseColumnMotionInput) {
  const columnKey = `${cat.key}/${stack.length}`;
  const entered = useRef<{ key: string; idx: number; depth: number; dx: number }>({ key: columnKey, idx: catIdx, depth: stack.length, dx: 0 });
  const lastColumn = useRef<{ key: string; node: ReactNode } | null>(null);
  const leaving = useRef<{ key: string; node: ReactNode; dx: number } | null>(null);
  if (entered.current.key !== columnKey) {
    const from = entered.current;
    const dx = from.idx !== catIdx ? Math.sign(catIdx - from.idx) * L.catGap : Math.sign(stack.length - from.depth) * 60 * nat;
    leaving.current = move && from.idx !== catIdx && lastColumn.current ? { ...lastColumn.current, dx: -dx } : null;
    entered.current = { key: columnKey, idx: catIdx, depth: stack.length, dx };
  }
  const [, setGone] = useState("");
  useEffect(() => {
    if (!leaving.current) return;
    const t = setTimeout(() => { leaving.current = null; setGone(columnKey); }, 220); // the old list (and a trailer in it) goes away
    return () => clearTimeout(t);
  }, [columnKey]);
  return { columnKey, entered, lastColumn, leaving };
}
