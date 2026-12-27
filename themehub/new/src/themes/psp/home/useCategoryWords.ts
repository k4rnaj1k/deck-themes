// Theme files that draw the categories as words: how large the words are, and how far apart.
import { useState } from "react";
import { P3tSkin } from "../../../skins";
import { LAYOUT, wideLabel } from "../../Xmb";
import { type PspLayout } from "./layout";
import type { XCat } from "./types";
import type { Settings, ThemeFx } from "../../../settings";

export interface UseCategoryWordsInput {
  s: Settings;
  L: PspLayout | (typeof LAYOUT)["psp"];
  fx: ThemeFx;
  skin: P3tSkin | null;
  skinIcon: (key: string) => string | undefined;
  cats: XCat[];
}

export function useCategoryWords({ s, L, fx, skin, skinIcon, cats }: UseCategoryWordsInput) {
  // categories drawn as words: one letter size for all of them, the longest word fitting between its neighbours
  const [, setWordsRev] = useState(0);
  const wordsLoaded = () => setWordsRev((r) => r + 1);
  const wordAspect = Math.max(1, ...cats.map((c) => (!skin?.catBar && skinIcon(c.p3t) ? wideLabel(skinIcon(c.p3t)!)?.aspect ?? 0 : 0)));
  // …and the theme's icon size setting scales them like icons (above 100% long words may touch)
  const wordH = Math.min(L.catIconSel * 0.5, (L.catGap * 0.95) / wordAspect) * ((s.iconSizes?.[s.theme] ?? 100) / 100) * (fx.wordLevel / 100);
  // bigger words push the categories apart instead of running into each other
  const catGap = wordAspect > 1 ? Math.max(L.catGap, wordH * wordAspect * 1.08) : L.catGap;
  return { wordsLoaded, wordH, catGap };
}
