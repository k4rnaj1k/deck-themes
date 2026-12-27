// The PSP's own "Original" background, drawn without firmware files: a gradient per month and the slow,
// unlined sheet of light in front of it.
//
// Colours, light and motion were measured on firmware 6.61's own menu (the 480 x 272 picture, with and without the sheet).
import { darken, lighten, mix, RGB } from "../../color";

export interface PspPalette {
  /** the gradient behind the sheet: left, middle, right of the top edge, of the middle and of the bottom edge */
  grid: RGB[];
  /** what the sheet of light adds to the picture behind it at its brightest, 0…255 per channel */
  sheet: RGB;
}

const pal = (grid: string, sheet: RGB): PspPalette => ({ grid: grid.split(" ").map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB), sheet });

/** January → December. */
export const PSP_STOCK_MONTHS: PspPalette[] = [
  pal("dcdcdc d1d1d1 c7c7c7 bcbcbc bababa d0d0d0 acadae c1c1c2 b5b6b6", [39, 39, 37]),
  pal("f2e148 f2de46 f1d845 e9cf2d e9c42c efd74b ece73b eee047 eecd4d", [24, 48, 0]),
  pal("8be215 aeec1d c8d316 94c61b 8ad60c a2e510 8fbe11 90e205 5fbb04", [81, 42, 5]),
  pal("f282a0 efa3b1 ecafbb f66893 f18aa5 edb3bc fa4b84 f4658b ed7c8f", [60, 90, 25]),
  pal("0a900a 0ab60a 0ada0a 0a950a 0ab70a 0ad70a 0a9a0a 0ab80a 0ad30a", [98, 74, 25]),
  pal("995aa2 ce78e7 dc93f0 855da6 ad72e5 b87cf0 725fad 8a67e2 9067f1", [113, 68, 37]),
  pal("00a689 00c5ad 02dfd1 00afa2 02ccc2 09e5dc 00b7bb 05d2d6 11eae5", [85, 57, 28]),
  pal("000039 051772 055abc 0c3699 0c65b3 0195ca 3ea7d8 2bb5dd 0bb8e8", [61, 70, 40]),
  pal("cc5fde a83dae 8b3899 cd5fe0 b442bf a23bb4 d061e6 c553d7 ad3ec5", [68, 36, 51]),
  pal("ecbd1c ecb11a f0a40e efbf0f edaf15 f0b317 e8da05 eec00c edc21d", [50, 61, 0]),
  pal("744715 744715 744715 855c20 855c20 855c20 9c7831 9c7831 9c7831", [83, 53, 8]),
  pal("ea1b17 fc1b17 fc1915 e71916 fa1915 fd1a16 e31916 f91815 fc1a16", [60, 123, 16]),
];

/** The same gradient around any colour (Standard options → Colour, `--dht-xmb-color`). */
export const pspPaletteFrom = (x: RGB): PspPalette => ({
  grid: [darken(x, 0.4), darken(x, 0.24), darken(x, 0.1), darken(x, 0.3), darken(x, 0.14), x, darken(x, 0.18), darken(x, 0.04), lighten(x, 0.08)],
  sheet: mix([62, 62, 62], x, 0.12),
});

const backdrops = new Map<string, string>();
/** The gradient as a small picture, stretched over the screen by CSS. */
export function pspBackdrop(p: PspPalette): string {
  const key = JSON.stringify(p);
  const known = backdrops.get(key);
  if (known) return known;
  const w = 160, h = 100;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return "";
  const img = g.createImageData(w, h);
  // one smooth curve through the three colours of each direction (no crease in the middle of the screen)
  const curve = (k: number) => [2 * (1 - k) * (0.5 - k), 4 * k * (1 - k), 2 * k * (k - 0.5)];
  for (let y = 0; y < h; y++) {
    const v = curve(y / (h - 1));
    for (let x = 0; x < w; x++) {
      const u = curve(x / (w - 1)), o = (y * w + x) * 4;
      for (let i = 0; i < 3; i++) img.data[o + i] = p.grid.reduce((sum, c, n) => sum + c[i] * v[(n / 3) | 0] * u[n % 3], 0); // clamped by the array
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const url = cv.toDataURL();
  if (backdrops.size >= 24) backdrops.delete(backdrops.keys().next().value!);
  backdrops.set(key, url);
  return url;
}

/**
 * The sheet of light: one long, low swell with a crisp edge and no outline. At its edge it adds three fifths of its light and
 * grows to all of it a quarter of the screen further down; a second, much fainter sheet shows only where it rises above the first.
 * The canvas is added to the backdrop (mix-blend-mode: plus-lighter), as the console does.
 */
export const pspSheetWave = (sheet: RGB) => (ctx: CanvasRenderingContext2D, t: number, w: number, h: number) => {
  const N = 48, edge: number[] = [];
  // the console's edge, fitted over seven seconds (within 1 % of the height)
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    edge.push(0.545 + 0.086 * Math.sin(u * 4.05 - t * 0.159 + 1.26) + 0.13 * Math.sin(u * 3.56 - t * 0.305 - 0.08));
  }
  const fill = (k: number, y: (i: number) => number) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= N; i++) ctx.lineTo((i / N) * w, y(i) * h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = `rgb(${sheet.map((v) => Math.round(v * k)).join(",")})`;
    ctx.fill();
  };
  ctx.save();
  fill(0.24, (i) => edge[i] - 0.004 - 0.028 * Math.sin((i / N) * 7.2 - t * 0.21 + 0.6));
  // each step replaces what is under it: the light grows evenly from the edge down
  const STEPS = 20;
  for (let n = 0; n <= STEPS; n++) {
    const k = n / STEPS;
    fill(0.59 + 0.41 * k * k * (3 - 2 * k), (i) => edge[i] + (n ? 0.05 + 0.21 * k : 0));
  }
  ctx.restore();
};
