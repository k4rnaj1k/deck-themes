// Where the rows and the columns stand now.
import { useMemo } from "react";
import { P3tSkin } from "../../../skins";
import { BakedName, LAYOUT, pngDim, pspArtFit } from "../../Xmb";
import { Level } from "../place";
import { type PspLayout } from "./layout";
import type { XCat, XItem } from "./types";
import { useJustMoved } from "./useJustMoved";
import type { Settings } from "../../../settings";

export interface UsePositionsInput {
  s: Settings;
  H: number;
  W: number;
  accurate: boolean;
  fit: number;
  stockLook: boolean;
  L: PspLayout | (typeof LAYOUT)["psp"];
  skin: P3tSkin | null;
  skinIcon: (key: string) => string | undefined;
  nat: number;
  stack: Level[];
  cat: XCat;
  inFolder: boolean;
  items: XItem[];
  sel: number;
}

export function usePositions({ s, H, W, accurate, fit, stockLook, L, skin, skinIcon, nat, stack, cat, inFolder, items, sel }: UsePositionsInput) {
  // ───── geometry ─────
  const catY = H * L.catY;
  // a theme whose category pictures are one wide bar: drawn at native size (480 × 272 pixels scaled to the screen), all in the same
  // place, centred and flush with the bottom edge
  const bar = skin?.catBar ?? null;
  const words = !bar ? skin?.catText ?? null : null;
  // Theme art drawn at the console's size (one-bar category rows, the large family's item pictures) follows the layout in use:
  // 1:1 PSP pixels with "PSP proportions" on, else the default layout's smaller scale (its icons are ~0.63 of the console's),
  // so these themes no longer come out 1.6x bigger than every other PSP theme (Large Original XMB, Midnight Black, Organ, Blackstorm).
  // Kept 1:1: a turned bar (Persona 3: banner and list are one composition) and a bar as wide as the screen (Midnight Black's glass
  // band, Organ's word strip: a frame along the bottom edge that cannot shrink; their item pictures stay with it, as on real shots).
  const wordK = Math.min(W / 480, H / 272) * ((s.iconSizes?.[s.theme] ?? 100) / 100);
  const itemK = wordK * (bar?.tilt || (bar && bar.w >= 470) ? 1 : pspArtFit("psp", accurate, W, H));
  const barK = itemK;
  // …and the item list hangs from the layout's category container, not from the bar: the selected row sits at the container's
  // place (Blackstorm, Midnight Black: the middle of the screen; Persona 3: turned with the bar, just above its left end),
  // the rows above and below it in a column through that place, and the bar is drawn over the rows that run under it
  const hang = bar && bar.ix != null && bar.iy != null ? { x: W / 2 + bar.ix * nat, y: bar.tilt ? H - (136 + bar.iy) * nat : H / 2 - bar.iy * nat } : null;
  const itemX = hang ? hang.x : L.catX; // column centre
  // The "large" XMB family (Large Original, Midnight Black, Blue Neon, Large Black/White, Organ; console_themes sets catBar.big): the
  // item pictures carry their own names and the console's names are patched off the screen. Real shots (pspunk.com, YouTube frames of
  // Settings / Photo / Network / Game) show only the selected item, its picture 1:1 centred on the container (the screen's middle).
  // Our items are not the console's, so the picture's own name is covered and ours is written in its place, in its colour.
  const bigBar = bar as (NonNullable<typeof bar> & { big?: boolean; names?: Record<string, BakedName> }) | null;
  const big = !!(hang && bigBar?.big);
  const bakedNames = (big && bigBar?.names) || {};
  // where the name goes for an item whose picture has none (a game, a folder): the middle one of the theme's own names
  const typicalName = useMemo(() => {
    const v = Object.values(bakedNames).filter((n) => !n.fill).sort((a, b) => a.bottom - a.top - (b.bottom - b.top));
    const all = v.length ? v : Object.values(bakedNames);
    return all.length ? all[Math.floor(all.length / 2)] : null;
  }, [bakedNames]);
  const bigDim = (it: XItem): [number, number] | null => {
    if (!big || it.game || it.video || it.image || !it.p3t) return null;
    const d = pngDim(skinIcon(it.p3t));
    return d ? [d[0] * itemK, d[1] * itemK] : null;
  };
  // The console's own rows and folders (not for themes that replace the category row with one bar or with words)
  const native = accurate && !bar && !words;
  const thumbs = !!(items[0]?.game || items[0]?.slot || (!stockLook && (items[0]?.video || items[0]?.image)));
  // An opened folder slides the first level to the left and takes its place; pictures are wider and push it almost off the screen.
  const dlList = stockLook && !thumbs && items.some((it) => it.pic || it.fetched); // downloads: pictures, and the names stay beside them
  const photoList = stockLook && !thumbs && (cat.key === "photo" || cat.key === "video" || dlList);
  const plainList = stockLook && !thumbs && !photoList; // tracks, albums, colours…: names (and artists) stay readable
  const setList = plainList && items.some((it) => it.set); // single settings: a wrench, the name, the value
  const deep = stack.length > 1;
  const nest = native && inFolder ? (stockLook && (photoList || !thumbs) ? { list: (photoList ? 146 : setList ? 130 : 136) * nat, parent: 49 * nat, cat: deep ? -40 * nat : 49 * nat, arrow: 97 * nat } : thumbs ? { list: 92 * nat, parent: -45 * nat, cat: 0, arrow: 7 * nat } : { list: 131 * nat, parent: 47 * nat, cat: 50 * nat, arrow: 98 * nat }) : null;
  const colX = nest ? nest.list : itemX;
  const nearRows = useJustMoved(`${cat.key}/${stack.length}/${sel}`, 1100);
  const above = (i: number) => hang
    ? hang.y - (L.iconSel[1] / 2 - L.icon[1] / 2 + 18) - (sel - i) * L.gap
    : (L as PspLayout).stock ? catY - 60 * nat - (sel - 1 - i) * L.gap
    : catY - (accurate ? 18.5 * nat : L.catIconSel * 0.5) - 40 - (sel - 1 - i) * L.gap - L.icon[1] / 2; // centre of items above the bar
  const lay = L as PspLayout;
  // the selected row always starts below the category's name, however tall its icon is (game covers are)
  const catLabelBottom = lay.stock ? 36 * nat : (L.catIconSel * 1.3) / 2 + L.labelGap + (L.font - 4) * 1.3;
  const selDrop = () => Math.max(L.selGapBelow, catLabelBottom + L.labelGap + (items[sel] ? cell(items[sel], true)[1] : L.iconSel[1]) / 2);
  const below = (i: number) =>
    (hang ? hang.y : catY + selDrop()) +
    (i === sel ? 0
      : lay.pitch // PSP-accurate: even rows, like the console (a selected game icon pushes them a little further)
        ? (items[sel]?.game ? L.iconSel[1] / 2 - L.icon[1] / 2 : 0) + (i - sel) * lay.pitch
        : L.iconSel[1] / 2 - L.icon[1] / 2 + 18 + (i - sel) * L.gap);
  const cell = (it: XItem, selected: boolean): number[] => stockLook && (it.photo || it.pic || it.pics?.length) ? [72 * nat, 40.5 * nat] : stockLook && it.video ? [72 * nat, 45 * nat] : stockLook && it.image && !it.video && !it.game ? [36 * nat, 36 * nat] : bigDim(it) ?? (lay.box && !it.game && !it.slot ? [lay.box, lay.box] : selected ? L.iconSel : L.icon);
  // large family: the selected picture is centred on the container's place, the rows around it follow in an even column
  const bigPitch = 78 * itemK;
  // inside a folder nothing crosses the list: even rows both ways from the selected one
  // The console packs the games edge to edge, all of one size. Its exact proportions keep that; the usual, smaller size gives them
  // room and lets them shrink with their distance from the selected one.
  const airy = stockLook && !!nest && thumbs && !!(items[sel]?.game || items[sel]?.slot) && fit < 1;
  const awaySize = (d: number) => (airy && d > 1 ? Math.max(0.4, 0.84 ** (d - 1)) : 1);
  const nestY = (i: number) => {
    if (airy && i !== sel) {
      const half = L.icon[1] / 2;
      let d = L.iconSel[1] / 2 + 13 * nat + half;
      for (let k = 2; k <= Math.abs(i - sel); k++) d += half * (awaySize(k - 1) + awaySize(k)) + 11 * nat * awaySize(k);
      return catY + L.selGapBelow + Math.sign(i - sel) * d;
    }
    const y = catY + L.selGapBelow;
    const [first, pitch] = photoList ? [67, 54] : plainList && !setList ? [60, 43] : [items[sel]?.game || items[sel]?.slot || items[sel]?.video || items[sel]?.image ? 73 : 55, 45];
    return i === sel ? y : y + Math.sign(i - sel) * (first + (Math.abs(i - sel) - 1) * pitch) * nat;
  };
  const yOf = (i: number) => (nest ? nestY(i) : big && hang ? (i === sel ? hang.y : i < sel ? hang.y - (sel - i) * bigPitch : hang.y + 22 * itemK + (i - sel) * bigPitch) : i < sel ? above(i) : below(i));
  const lo = Math.max(0, sel - (native ? 9 : 6));
  const hi = Math.min(items.length - 1, sel + (native ? 14 : 9));
  return { catY, bar, words, wordK, itemK, barK, hang, itemX, big, bakedNames, typicalName, bigDim, native, thumbs, dlList, photoList, plainList, setList, deep, nest, colX, nearRows, lay, cell, airy, awaySize, yOf, lo, hi };
}
