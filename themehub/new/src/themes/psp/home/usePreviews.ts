// Resting on a game: its background, its moving icon, and what is fetched ahead for the games around it.
import { useEffect, useRef, useState, type RefObject } from "react";
import { Game } from "../../../library";
import { cacheTrailers } from "../../../media";
import { useThemeActive } from "../../../performance";
import { aheadHeroes, usePspArt, usePspHero } from "../art";
import type { XItem, GameBackgroundPicker } from "./types";
import { useJustMoved } from "./useJustMoved";
import type { HomeApi } from "../../../common";
import type { Settings } from "../../../settings";
import type { Downloads } from "../../../downloads";
import type { Fetched } from "../partners";

export interface UsePreviewsInput {
  api: HomeApi;
  s: Settings;
  stockLook: boolean;
  mark: RefObject<HTMLElement | null>;
  downloads: Downloads;
  theirsRef: RefObject<Fetched[]>;
  cacheRun: number;
  items: XItem[];
  sel: number;
  cur: XItem;
  gameBackgroundPicker: GameBackgroundPicker;
  customBackground: { file: string; url: string; } | null;
}

export function usePreviews({ api, s, stockLook, mark, downloads, theirsRef, cacheRun, items, sel, cur, gameBackgroundPicker, customBackground }: UsePreviewsInput) {
  // Rest on a game for a moment → its trailer plays inside the icon and its art becomes the backdrop.
  const [previewKey, setPreviewKey] = useState("");
  const [backdrop, setBackdrop] = useState<Game | null>(null);
  useEffect(() => {
    setPreviewKey("");
    setBackdrop(null);
    if ((!s.trailers.preview && !stockLook) || !cur || api.busy || customBackground || gameBackgroundPicker.isOpen) return;
    const g = cur.game ?? (cur.video?.appid ? api.lib.byId.get(cur.video.appid) : undefined);
    if (!cur.game && !cur.video) return;
    const backdropDelay = stockLook ? 800 : 2500;
    const trailerDelay = 3200;
    const t1 = g ? setTimeout(() => setBackdrop(g), backdropDelay) : 0;
    const t2 = setTimeout(() => s.trailers.preview && (cur.video || (cur.game && !cur.game.shortcut)) && setPreviewKey(cur.key), trailerDelay);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [cur?.key, s.trailers.preview, api.busy, customBackground?.url, gameBackgroundPicker.isOpen]);

  // as on the console, a game that brings its own background shows no name: only games without one do
  const pictures = stockLook;
  // the icons' trailers are fetched ahead of time while nothing else needs the connection
  const pressed = useRef(0); // nothing is fetched ahead while the menu is in use
  const shown = useThemeActive(), quiet = useRef<() => boolean>(() => true);
  quiet.current = () => shown && Date.now() - pressed.current > 12_000 && !api.busy && !downloads.running && !theirsRef.current.some((d) => d.state === "active") && !mark.current?.ownerDocument.hidden && navigator.onLine !== false && !(globalThis as any).DFL?.Router?.MainRunningApp;
  useEffect(() => (stockLook && s.trailers.preview ? cacheTrailers(api.lib.games, s.trailers.sound, 18, () => quiet.current()) : undefined), [stockLook, s.trailers.preview, s.trailers.sound, api.lib.games, cacheRun]);

  const passing = useJustMoved(cur?.key ?? "", 150); // still scrolling: Steam is asked for the details of a game one stays on
  const curArt = usePspArt(cur?.game, stockLook, !passing);
  const hero = usePspHero(curArt, pictures);
  const shownHero = !!hero.url || hero.none;
  useEffect(() => { // this game's picture is there: now the ones next to it
    if (!pictures || !cur?.game || !shownHero || api.busy) return;
    let stop = () => {};
    const t = setTimeout(() => { stop = aheadHeroes([1, -1, 2].map((d) => items[sel + d]?.game)); }, 300);
    return () => { clearTimeout(t); stop(); };
  }, [pictures, cur?.key, shownHero, api.busy]);
  const nameless = pictures && !!cur?.game && (!!customBackground || !hero.none);
  return { previewKey, backdrop, pressed, shown, nameless };
}
