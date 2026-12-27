// The Deck's buttons that ThemeHub does not hand to a theme: SELECT, L2 and R2.
import { useEffect, useRef, type RefObject } from "react";
import { playSound } from "../../../steam";
import { PspChoice } from "../menus";
import { triggersSwitch } from "../triggers";
import type { HomeApi, MenuState } from "../../../common";
import type { GameBackgroundPicker } from "./types";

export interface UseDeckButtonsInput {
  api: HomeApi;
  stockLook: boolean;
  menu: MenuState;
  mark: RefObject<HTMLElement | null>;
  nestGames: boolean;
  choice: PspChoice | null;
  library: boolean;
  sortLibrary: () => void;
  download: { appid: number; name: string; } | null;
  their: { key: string; name: string; } | null;
  gameBackgroundPicker: GameBackgroundPicker;
  shown: boolean;
  gameHome: boolean;
  chooseItems: (start?: number) => void;
  pageOpen: boolean;
}

export function useDeckButtons({ api, stockLook, menu, mark, nestGames, choice, library, sortLibrary, download, their, gameBackgroundPicker, shown, gameHome, chooseItems, pageOpen }: UseDeckButtonsInput) {
  // SELECT (the Deck's ⧉ View button) is not one of ThemeHub's own buttons: taken from Steam's event, only while the column itself is in front
  const pressSelect = useRef<() => boolean>(() => false);
  pressSelect.current = () => {
    if (library && !(pageOpen || menu.isOpen || choice || download || their || api.busy || gameBackgroundPicker.isOpen)) { sortLibrary(); return true; }
    if (!gameHome || !shown || pageOpen || menu.isOpen || choice || api.busy || gameBackgroundPicker.isOpen) return false;
    playSound("select"); chooseItems();
    return true;
  };
  useEffect(() => {
    const view = mark.current?.ownerDocument.defaultView, home = mark.current?.closest("[data-dht-root],[data-psp-xmb]");
    if (!nestGames || !view || !home) return;
    const press = (e: any) => { if (e.detail?.button === 13 && !e.detail.is_repeat && home.contains(e.target) && pressSelect.current()) { e.preventDefault(); e.stopPropagation(); } };
    view.addEventListener("vgp_onbuttondown", press, true);
    return () => view.removeEventListener("vgp_onbuttondown", press, true);
  }, [nestGames]);
  // L2 and R2 change the theme everywhere in ThemeHub. The PSP has no such buttons: here they do nothing, unless wanted (System Settings)
  useEffect(() => {
    const view = mark.current?.ownerDocument.defaultView, home = mark.current?.closest("[data-dht-root],[data-psp-xmb]");
    if (!stockLook || !view || !home) return;
    const press = (e: any) => { if ((e.detail?.button === 7 || e.detail?.button === 8) && home.contains(e.target) && !triggersSwitch()) { e.preventDefault(); e.stopPropagation(); } };
    view.addEventListener("vgp_onbuttondown", press, true);
    return () => view.removeEventListener("vgp_onbuttondown", press, true);
  }, [stockLook]);
}
