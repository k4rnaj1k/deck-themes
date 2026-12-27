import { useEffect, useState } from "react";
import { smoothIcon } from "./smooth";

/** Where the drawing sits in a console icon: some of the PSP's icon files keep empty space on one side. */
type ArtBox = { w: number; h: number; cx: number; cy: number; smooth?: string };
const artBoxes = new Map<string, ArtBox>();
export function useArtBox(src?: string): ArtBox | undefined {
  const [, seen] = useState("");
  useEffect(() => {
    if (!src || artBoxes.has(src)) return;
    let alive = true;
    const im = new Image();
    im.onload = () => {
      const w = im.naturalWidth, h = im.naturalHeight;
      let x0 = w, x1 = -1, y0 = h, y1 = -1, smooth: string | undefined;
      try {
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d")!;
        g.drawImage(im, 0, 0);
        const all = g.getImageData(0, 0, w, h), a = all.data;
        smooth = smoothIcon(all);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      } catch { /* centre the whole picture */ }
      artBoxes.set(src, x1 < 0 ? { w, h, cx: w / 2, cy: h / 2 } : { w, h, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, smooth });
      if (alive) seen(src);
    };
    im.src = src;
    return () => { alive = false; };
  }, [src]);
  return src ? artBoxes.get(src) : undefined;
}
