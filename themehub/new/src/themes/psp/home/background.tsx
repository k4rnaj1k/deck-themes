// The gradient, the wave and whatever a theme file or the user puts behind the menu.
import { useEffect, useMemo } from "react";
import { backgroundMediaKind } from "../../../backgroundMedia";
import { AnimCanvas } from "../../../canvas";
import { PSP_FIRMWARE_MONTHS, PSP_FIRMWARE_WAVE, rgb } from "../../../color";
import { useCssVar } from "../../../cssvars";
import { clamp, useStage } from "../../../input";
import { getSettings, ThemeFx } from "../../../settings";
import { P3tSkin } from "../../../skins";
import { useWallpaper } from "../../../steam";
import { BackgroundMedia } from "../../../WallpaperMedia";
import { PspThemeBg, XmbSlides } from "../../Xmb";
import { shareLook } from "../look";
import { pspBackdrop, PspPalette, pspSheetWave } from "../stock";

export function PspBackground({ animate, now, skin, fx, palette, month = now.getMonth() }: { palette: PspPalette; animate: boolean; now: Date; skin: P3tSkin | null; fx: ThemeFx; month?: number }) {
  const { W, H } = useStage();
  const userWall = useWallpaper("psp");
  const slides = !userWall ? skin?.slides ?? [] : [];
  const wall = userWall ?? skin?.backgrounds[0] ?? null;
  // CSS hooks for the drawn backgrounds (all optional, see CSS-THEMING.md)
  const cssPspScene = useCssVar("--dht-psp-scene").toLowerCase();
  const cssPspFps = Math.round(clamp(parseFloat(useCssVar("--dht-psp-scene-fps")) || 30, 5, 60));
  const cssPspLevel = parseFloat(useCssVar("--dht-psp-wave-level"));
  const cssWave = useCssVar("--dht-xmb-wave").toLowerCase() !== "off";
  const pspWave = useMemo(() => pspSheetWave(palette.sheet), [palette]);
  const shared = userWall ?? (skin && !(skin as { stock?: boolean }).stock ? skin.slides?.[0] ?? skin.backgrounds[0] ?? null : null); // for other plugins' pages, see psp/look
  useEffect(() => { shareLook(palette, shared && backgroundMediaKind(shared) === "image" ? shared : null, getSettings().animations); }, [palette, shared, getSettings().animations]);
  const drawnWave = <AnimCanvas className="dht-xmb-wave" half width={W} height={H} animate={animate} fps={30} draw={pspWave} deps={[palette]} style={{ mixBlendMode: "plus-lighter" }} />;
  const slideshow = slides.length ? (
    <XmbSlides urls={slides} animate={animate} fx={fx} staticSlides={!!skin?.staticSlides} fallback={wall ? <BackgroundMedia src={wall} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : (cssWave ? drawnWave : null)} />
  ) : null;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div className="dht-xmb-bg" style={{ position: "absolute", inset: 0, background: `var(--dht-xmb-bg, url("${pspBackdrop(palette)}") center / 100% 100% no-repeat, ${rgb(palette.grid[4])})` }} />
      {skin?.scene && (!userWall||backgroundMediaKind(userWall)==="image") && fx.background && cssPspScene !== "off" ? (
        <PspThemeBg fps={cssPspFps} scene={skin.scene} background={skin.backgrounds[0] ?? null} wallpaper={userWall ?? ((skin as P3tSkin & { wallpaper?: boolean }).wallpaper ? skin.backgrounds[0] ?? null : null)} animate={animate && fx.sceneAnim} wave={fx.wave && cssWave} level={Number.isFinite(cssPspLevel) ? clamp(cssPspLevel, 0, 100) : fx.waveLevel} tint={skin.stock ? PSP_FIRMWARE_MONTHS[month] : null} waveTint={skin.stock ? PSP_FIRMWARE_WAVE[month] : null} />
      ) : slides.length ? slideshow
: wall ? (
        <>
          <BackgroundMedia src={wall} data-dht-from-skin={userWall ? undefined : ""} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          {/* your own wallpaper is dimmed for legibility; a theme's background is shown as the console shows it */}
          {userWall && <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.3)" }} />}
        </>
      ) : cssWave ? drawnWave : null}
    </div>
  );
}
