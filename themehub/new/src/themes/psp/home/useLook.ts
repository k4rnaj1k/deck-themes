// What the menu looks like now: the theme file with the parts that are switched on, the colour, and the layout.
import { useMemo, useState } from "react";
import { hex } from "../../../color";
import { useCssVar } from "../../../cssvars";
import { themeFx, type Settings } from "../../../settings";
import { P3tSkin, usePsp, XmbVisual } from "../../../skins";
import { LAYOUT, xmbFxKey } from "../../Xmb";
import { PSP_STOCK_MONTHS, pspPaletteFrom } from "../stock";
import { PSP_AUTO_SCALE, pspLayout } from "./layout";

export interface UseLookInput {
  s: Settings;
  W: number;
  H: number;
  now: Date;
}

export function useLook({ s, W, H, now }: UseLookInput) {
  const pspSkin = usePsp();
  // the console's own proportions, unless the smaller layout is chosen (Auto = the console's, with or without a theme file)
  const accurate = s.xmb.pspSize !== "compact";
  const fit = accurate && !pspSkin && s.xmb.pspSize !== "console" ? PSP_AUTO_SCALE : 1;
  const stockLook = accurate && !pspSkin;
  const L = useMemo(() => (accurate ? pspLayout(W, H, s.tvMode, stockLook, fit) : LAYOUT.psp), [accurate, stockLook, fit, W, H, s.tvMode]);
  // settings per theme file; the console's own look without a theme file has its own entry ("psp:" / "ps3:")
  const fx = themeFx(s, xmbFxKey(s, "psp"));
  const rawSkin = pspSkin;
  // the parts of the theme file the user switched off are simply left out
  const skin = useMemo<P3tSkin | null>(
    () =>
      rawSkin && {
        ...rawSkin,
        icons: fx.icons ? rawSkin.icons : {},
        visuals: fx.visuals ? rawSkin.visuals : {},
        backgrounds: fx.background ? rawSkin.backgrounds : [],
        slides: fx.background ? rawSkin.slides : [],
      },
    [rawSkin, fx.icons, fx.visuals, fx.background],
  );
  const vis = (k: XmbVisual) => (k === "focus" ? rawSkin?.visuals?.[k] : skin?.visuals?.[k]);
  const skinIcon=(key:string)=>{
    const aliases:Record<string,string[]>={icon_setting_item:["icon_system_setting"],icon_psn:["icon_psnetwork","icon_accountmanage"],icon_store:["icon_psstore"],icon_photo_album_default:["icon_photo"],icon_music_album_default:["icon_music"],icon_music_default:["icon_music"],icon_video_default:["icon_video"],icon_photo_default:["icon_photo"],icon_poweroff:["icon_setting_item"],icon_chatroom:["icon_chat"]};
    return skin?.icons[key] ?? aliases[key]?.map(k=>skin?.icons[k]).find(Boolean);
  };

  const colorIdx = s.xmb.pspColor;
  const [tryColor, setTryColor] = useState<number | undefined>(undefined); // the colour under the cursor of the choice panel
  const month = tryColor !== undefined ? (tryColor < 0 ? now.getMonth() : tryColor) : colorIdx >= 0 ? colorIdx : now.getMonth();
  const cssColor = useCssVar("--dht-xmb-color");
  // Standard options → Colour picks the wave colour when the XMB's own colour is left on "by month"
  const tint = colorIdx < 0 && /^#/.test(s.tint) ? s.tint : "";
  const ownColor = cssColor || tint;
  const palette = useMemo(() => (ownColor ? pspPaletteFrom(hex(ownColor)) : PSP_STOCK_MONTHS[month]), [ownColor, month]);
  const glassTint = palette.grid[0].map((v) => Math.round(v * 0.58)).join(","); // the panels' colour
  /** One point of the console's 480 x 272 picture, on this screen. */
  const nat = Math.min(W / 480, H / 272) * fit;
  return { accurate, fit, stockLook, L, fx, rawSkin, skin, vis, skinIcon, colorIdx, setTryColor, month, palette, glassTint, nat };
}
