// Where one was in the menu. ThemeHub loads this theme anew every time one comes back from a game or from Steam's own pages, so this is
// kept outside of the theme (until Steam itself starts again).
import type { XItem } from "./home/types";

export interface Level { key?: string; label: string; items: XItem[]; sel: number }
/** An open folder: the row that opened it and the row selected in it. */
interface Step { key?: string; label: string; item?: string; at: number }
export interface Place { cat: string; steps: Step[] }
const kept = globalThis as { __pspXmbPlace?: Place; __pspXmbRows?: Record<string, string> };

export const placeNow = () => kept.__pspXmbPlace;
/** Every folder keeps its row on the console, also after a look into another one or into another section. */
const rows = (kept.__pspXmbRows ??= {}), pathOf = (cat: string, stack: Level[]) => [cat, ...stack.map((l) => l.key ?? l.label)].join("/");
/** The row a folder that is opened now starts on: the one it was left on, if it is still there. */
export const rowIn = (cat: string, stack: Level[], key: string | undefined, label: string, items: XItem[]) => { const k = rows[`${pathOf(cat, stack)}/${key ?? label}`]; return k == null ? 0 : Math.max(0, items.findIndex((x) => x.key === k)); };
export function savePlace(cat: string, stack: Level[]) {
  stack.forEach((l, i) => { const k = l.items[l.sel]?.key; if (k != null) rows[pathOf(cat, stack.slice(0, i + 1))] = k; });
  kept.__pspXmbPlace = { cat, steps: stack.map((l) => ({ key: l.key, label: l.label, item: l.items[l.sel]?.key, at: l.sel })) };
}
/** Opens the same folders again, as far as they are there. `whole`: every one was, with the row that was selected; else some of it (pictures,
 *  videos, downloads) may only not have been read yet. */
export function openAgain(place: Place, column: XItem[]): { stack: Level[]; whole: boolean } {
  const stack: Level[] = [];
  let rows = column, whole = true;
  for (const s of place.steps) {
    const items = rows.find((x) => x.key === s.key)?.children?.();
    if (!items) return { stack, whole: false };
    const at = items.findIndex((x) => x.key === s.item);
    if (at < 0 && s.item) whole = false;
    stack.push({ key: s.key, label: s.label, items, sel: at >= 0 ? at : Math.max(0, Math.min(s.at, items.length - 1)) });
    rows = items;
  }
  return { stack, whole };
}
