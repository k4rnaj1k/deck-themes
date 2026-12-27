// Where everything stands on the screen: the console's own places, measured on firmware 6.61, in the units of its 480 x 272 picture.
import { LAYOUT } from "../../Xmb";

export type PspLayout = (typeof LAYOUT)["psp"] & { box?: number; pitch?: number; stock?: boolean };
/** The PSP's own proportions, measured on console screenshots (480 × 272) and fitted to the
 *  screen. TV mode's safe margins shrink the stage, so they are respected automatically; its
 *  larger text applies here too. The per-theme icon size slider still scales the icons.
 *  `stock`: no theme file, so the drawn icons stand where the firmware's pictures do (their boxes have less empty edge). */
export function pspLayout(W: number, H: number, tv: boolean, stock: boolean, fit = 1): PspLayout {
  const u = Math.min(W / 480, H / 272) * fit;
  const t = tv ? 1.08 : 1;
  return {
    catY: ((stock ? 70 : 64) * u) / H,
    catX: 109 * u,
    catGap: 80 * u,
    catIcon: (stock ? 32 : 31) * u,
    catIconSel: (stock ? 54 : 37) * u,
    gap: 63 * u,
    selGapBelow: (stock ? 66 : 72) * u,
    iconSel: [144 * u, 80 * u], // ICON0's own size
    icon: [80 * u, 44 * u],
    glyphSel: 40 * u,
    glyph: 30 * u,
    font: (stock ? 16.6 : 14.5) * u * t, // stock: the widths of the firmware's own words, in the PSP look's font
    fontSel: (stock ? 16.6 : 14.5) * u * t,
    subFont: (stock ? 13 : 10) * u * t,
    labelGap: 3 * u,
    textGap: 8 * u,
    lineGap: 2 * u,
    box: 48 * u, // non-game rows: the icon cell is the focus box, not a game-icon frame
    pitch: 63 * u, // row spacing below the selected item
    stock,
  };
}
/** How large the console's screen is drawn when the size is Auto; "Console proportions" fills the screen like the PSP's own. */
export const PSP_AUTO_SCALE = 0.85;
/** The firmware's own motion for the category row and the lists: 200 ms, each 60th of a second covering 32 % of what is left.
 *  The curve below follows that to within half a percent. */
export const PSP_MOVE = "200ms cubic-bezier(.21,1,.54,.95)";
