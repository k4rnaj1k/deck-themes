// The console's icons are about 50 pixels wide. Stretched to the Deck's screen by the browser their edges show steps. This draws them
// four times as large first: a soft curve through the pixels (B-spline, with some of the sharper Catmull-Rom so that small parts stay
// clear), then the outline is made a little firmer again. Colours and the see-through inside of the icons stay as they are.
const K = 4, SOFT = 0.6, BODY = 0.7;
const spline = (x: number) => { x = Math.abs(x); return x < 1 ? (3 * x ** 3 - 6 * x * x + 4) / 6 : x < 2 ? (2 - x) ** 3 / 6 : 0; };
const crisp = (x: number) => { x = Math.abs(x); return x < 1 ? 1.5 * x ** 3 - 2.5 * x * x + 1 : x < 2 ? -0.5 * x ** 3 + 2.5 * x * x - 4 * x + 2 : 0; };
const taps = Array.from({ length: K }, (_, k) => { const f = (k + 0.5) / K - 0.5, at = Math.floor(f); return [-1, 0, 1, 2].map((d) => [at + d, SOFT * spline(f - at - d) + (1 - SOFT) * crisp(f - at - d)] as const); });
const outline = (a: number) => { if (a >= BODY) return a; const t = Math.max(0, (a - 0.15) / (BODY - 0.15)); return BODY * t * t * (3 - 2 * t); };

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export function smoothPixels({ data, width: w, height: h }: Pixels): Pixels {
  const src = new Float32Array(w * h * 4);
  for (let i = 0; i < src.length; i += 4) { const a = data[i + 3] / 255; for (let c = 0; c < 3; c++) src[i + c] = data[i + c] * a; src[i + 3] = a; }
  const W = w * K, H = h * K, wide = new Float32Array(W * h * 4), out = new Uint8ClampedArray(W * H * 4), px = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) for (const [d, f] of taps[x % K]) {
    const s = Math.floor(x / K) + d; if (s < 0 || s >= w) continue; // outside the picture is empty
    for (let c = 0; c < 4; c++) wide[(y * W + x) * 4 + c] += src[(y * w + s) * 4 + c] * f;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    px.fill(0);
    for (const [d, f] of taps[y % K]) { const s = Math.floor(y / K) + d; if (s >= 0 && s < h) for (let c = 0; c < 4; c++) px[c] += wide[(s * W + x) * 4 + c] * f; }
    const o = (y * W + x) * 4, a = Math.min(1, px[3]);
    if (a > 0.004) { for (let c = 0; c < 3; c++) out[o + c] = px[c] / px[3]; out[o + 3] = outline(a) * 255; }
  }
  return { data: out, width: W, height: H };
}
/** A small icon as a larger, smoother picture; nothing for pictures that are large enough already. */
export function smoothIcon(p: Pixels): string | undefined {
  if (p.width > 128 || p.height > 128) return undefined;
  const big = smoothPixels(p), c = document.createElement("canvas"); c.width = big.width; c.height = big.height;
  c.getContext("2d")!.putImageData(new ImageData(big.data as any, big.width, big.height), 0, 0);
  return c.toDataURL();
}
