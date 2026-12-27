// What the menu looks like right now, for other Decky plugins that want their own pages to match it. They share this window:
//   const look = globalThis.__pspXmbLook; if (look?.active()) …   and the event "psp-xmb-look" when it has changed.
// It stays after the home is gone (Steam leaves it for a plugin's page), so ask active() each time.
import { getSettings } from "../../settings";
import type { DrawFn } from "../../canvas";
import { PSP_FAMILY, PSP_FONT_FACE } from "./font";
import { PspPalette, pspBackdrop, pspSheetWave } from "./stock";

export interface PspLook {
  api: 1;
  /** Is this theme still the one in use? */
  active: () => boolean;
  /** The menu's letters: the font-family, and the @font-face that brings it. */
  family: string;
  face: string;
  /** What is behind everything: a value for CSS `background`. */
  background: string;
  /** Draws the wave at `t` seconds; its canvas is added to the background (mix-blend-mode: plus-lighter). Null with a wallpaper. */
  wave: DrawFn | null;
  animate: boolean;
  /** The panels' colour, "r,g,b". */
  glass: string;
}

let active = () => getSettings().theme === "psp";
export const lookActive = (f: () => boolean) => { active = f; };

export function shareLook(palette: PspPalette, wallpaper: string | null, animate: boolean) {
  const look: PspLook = {
    api: 1, active: () => { try { return active(); } catch { return false; } }, family: PSP_FAMILY, face: PSP_FONT_FACE, animate,
    background: wallpaper ? `linear-gradient(rgba(0,0,0,.3),rgba(0,0,0,.3)), url(${JSON.stringify(wallpaper)}) center / cover no-repeat, #000` : `url("${pspBackdrop(palette)}") center / 100% 100% no-repeat, rgb(${palette.grid[4].map(Math.round)})`,
    wave: wallpaper ? null : pspSheetWave(palette.sheet), glass: palette.grid[0].map((v) => Math.round(v * 0.58)).join(","),
  };
  (globalThis as any).__pspXmbLook = look;
  globalThis.dispatchEvent?.(new Event("psp-xmb-look"));
}
