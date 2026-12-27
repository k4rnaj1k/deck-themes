// The Settings column: pages of single settings with their values on the right, as on the console.
import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { MONTH_NAMES, rgb } from "../../color";
import type { IconName } from "../../common";
import { fmtSize } from "../../media";
import { getSettings, updateSettings } from "../../settings";
import { currencyOf, knownStoreCountry, setStoreCountryChoice, STORE_COUNTRIES, storeCountry, storeCountryChoice } from "../../storeCountry";
import { CACHE_LIMITS, clearTrailerCache, setTrailerCache, setTrailerLimit, setTrailersAhead, trailerCacheOn, trailerCacheSize, trailerLimit, trailersAhead } from "../../trailerCache";
import type { XItem } from "./home/types";
import { gridKeySet, gridOn, gridRefused, setGrid } from "./grid";
import type { PspChoice } from "./menus";
import { DIRECTIONS, Order, ORDERS } from "./order";
import { playStartup, setStartupOn, startupOn } from "./startup";
import { PspPalette, PSP_STOCK_MONTHS } from "./stock";
import { setTriggersSwitch, triggersSwitch } from "./triggers";

/** A page over the menu: name and value pairs, the battery, or a question. */
export interface InfoPage { image?: ReactNode; square?: boolean; rows: [string, ReactNode][]; battery?: boolean; question?: { text: string; done: string; run: () => void } }

export interface SettingsContext {
  user: string;
  themes: () => XItem[];
  openThemeOptions: () => void;
  openSteamSettings: () => void;
  /** the order of the games now (the open list is not made anew when it changes) */
  sorted: RefObject<{ order: Order; turned: boolean }>;
  orderChoice: () => PspChoice;
  directionChoice: (o: Order) => PspChoice;
  setColor: (i: number) => void;
  /** the colour under the cursor of its list */
  tryColor: (i: number | undefined) => void;
  /** asks for the SteamGridDB key */
  writeKey: () => void;
  gridChanged: () => void;
  countryAsked: { current: boolean };
  countryChanged: () => void;
  cacheChanged: () => void;
  show: Dispatch<SetStateAction<InfoPage | null>>;
}

/** The console's page: its software version, name and address on the network. */
function systemInfo(user: string, show: SettingsContext["show"]) {
  const g = globalThis as any, page: InfoPage = { rows: [] }, mac = String(g.SystemNetworkStore?.wirelessNetworkDevice?.mac ?? "").toUpperCase();
  const fill = (version: string) => { page.rows = [["System Software", version ? `Version ${version}` : "-"], ["Nickname", user], ["MAC Address", mac || "-"]]; };
  fill(""); show(page);
  void Promise.resolve().then(() => g.SteamClient?.System?.GetSystemInfo?.()).then((i: any) => {
    const v = String(i?.sOSVersionId || i?.nSteamVersion || "");
    if (v) { fill(v); show((now) => (now === page ? { ...page } : now)); }
  }).catch(() => {});
}

export function pspSettings(c: SettingsContext): XItem[] {
  const onOff = (get: () => boolean, set: (v: boolean) => void) => ({ value: () => (get() ? "On" : "Off"), choice: (): PspChoice => ({ options: [{ label: "Off" }, { label: "On" }], value: get() ? 1 : 0, pick: (i) => set(i === 1) }) });
  const swatch = (p: PspPalette) => `linear-gradient(135deg, ${rgb(p.grid[0])}, ${rgb(p.grid[4])} 50%, ${rgb(p.grid[8])})`;
  const sizes = [["auto", "Automatic"], ["console", "Console"], ["compact", "Compact"]] as const;
  const S = getSettings, icon = "gear" as IconName, { sorted } = c, shell = (globalThis as any).__pspXmbShell;
  return [
    { key: "set-video", p3t: "icon_video_setting", label: "Video Settings", icon: "video", children: () => [
      { key: "tprev", label: "Animated Icons", icon, set: true, help: "Plays a game's trailer in its icon while you rest on it.", ...onOff(() => S().trailers.preview, (v) => updateSettings((p) => ({ trailers: { ...p.trailers, preview: v } }))) },
      { key: "tvideo", label: "Game Trailers", icon, set: true, help: "Lists the store trailers of your games under Video.", ...onOff(() => S().trailers.video, (v) => updateSettings((p) => ({ trailers: { ...p.trailers, video: v } }))) },
    ] },
    { key: "set-theme", p3t: "icon_theme_setting", label: "Theme Settings", icon: "palette", children: () => [
      { key: "theme", label: "Theme", icon, set: true, help: "Sets a console and one of its looks.", children: c.themes },
      { key: "color", label: "Color", icon, set: true, value: () => (S().xmb.pspColor >= 0 ? MONTH_NAMES[S().xmb.pspColor] : "By Month"), choice: () => ({ options: [{ label: "By Month" }, ...PSP_STOCK_MONTHS.map((p, i) => ({ label: MONTH_NAMES[i], swatch: swatch(p) }))], value: S().xmb.pspColor + 1, preview: (i) => c.tryColor(i === undefined ? undefined : i - 1), pick: (i) => { c.setColor(i - 1); c.tryColor(undefined); } }) },
      { key: "size", label: "Screen Size", icon, set: true, value: () => sizes.find(([id]) => id === S().xmb.pspSize)?.[1] ?? "Automatic", choice: () => ({ options: sizes.map(([, label]) => ({ label })), value: Math.max(0, sizes.findIndex(([id]) => id === S().xmb.pspSize)), pick: (i) => updateSettings((p) => ({ xmb: { ...p.xmb, pspSize: sizes[i][0] } })) }) },
      { key: "sort", label: "Sort Games", icon, set: true, help: "Sets the order of the games in the Memory Stick™.", value: () => ORDERS.find(([id]) => id === sorted.current.order)![1], choice: () => c.orderChoice() },
      { key: "sortdir", label: "Sort Direction", icon, set: true, value: () => DIRECTIONS[sorted.current.order][sorted.current.turned ? 1 : 0], choice: () => c.directionChoice(sorted.current.order) },
      { key: "art", label: "Artwork", icon, set: true, help: gridOn() && gridRefused() ? "SteamGridDB did not accept the key." : "Sets where the pictures of games come from.", value: () => (gridOn() ? "SteamGridDB" : "Steam"), choice: () => ({ options: [{ label: "Steam" }, { label: "SteamGridDB" }], value: gridOn() ? 1 : 0, pick: (i) => { setGrid(i === 1); c.gridChanged(); if (i === 1 && !gridKeySet()) c.writeKey(); } }) },
      { key: "artkey", label: "SteamGridDB Key", icon, set: true, help: "Your free key from steamgriddb.com (Preferences, API).", value: () => (gridKeySet() ? "Set" : "Not Set"), action: () => c.writeKey() },
      // only where the theme shows it (installed as a ThemeHub native theme)
      ...(shell ? [{ key: "startup", label: "Startup Screen", icon, set: true, help: "Plays once after Steam has started. Any button skips it.", ...onOff(startupOn, (v) => { setStartupOn(v); if (v) playStartup(); }) }] : []),
      { key: "home", label: "Theme Options", icon, set: true, help: "Icons, brightness, theme file, sounds and more in ThemeHub.", action: c.openThemeOptions },
    ] },
    { key: "set-clock", p3t: "icon_datetime_setting", label: "Date & Time Settings", icon: "clock", children: () => [
      { key: "clock", label: "Time Format", icon, set: true, value: () => (S().clock24 ? "24 Hour Clock" : "12 Hour Clock"), choice: () => ({ options: [{ label: "12 Hour Clock" }, { label: "24 Hour Clock" }], value: S().clock24 ? 1 : 0, pick: (i) => updateSettings({ clock24: i === 1 }) }) },
    ] },
    { key: "set-sound", p3t: "icon_sound_setting", label: "Sound Settings", icon: "sound", children: () => [
      { key: "sfx", label: "Key Tone", icon, set: true, ...onOff(() => S().sounds, (v) => updateSettings({ sounds: v })) },
      { key: "tsound", label: "Trailer Sound", icon, set: true, help: "Plays the sound of the trailers in game icons.", ...onOff(() => S().trailers.sound, (v) => updateSettings((p) => ({ trailers: { ...p.trailers, sound: v } }))) },
    ] },
    { key: "set-system", p3t: "icon_system_setting", label: "System Settings", icon: "steam", children: () => [
      { key: "steam", label: "Steam Settings", icon, set: true, help: "Opens the settings of SteamOS and Steam.", action: c.openSteamSettings },
      // only where the theme can take the button (installed as a ThemeHub native theme)
      ...(shell ? [{ key: "psbutton", label: "PS Button", icon, set: true, help: "Sets what the Steam button shows while a game runs.", value: () => (shell?.button === "steam" ? "Steam Menu" : "Quit Game"), choice: (): PspChoice => ({ options: [{ label: "Quit Game" }, { label: "Steam Menu" }], value: shell?.button === "steam" ? 1 : 0, pick: (i) => shell?.setButton(i ? "steam" : "quit") }) }] : []),
      { key: "triggers", label: "L2 / R2 Buttons", icon, set: true, help: "Sets whether they switch to another ThemeHub theme.", value: () => (triggersSwitch() ? "Switch Theme" : "Off"), choice: () => ({ options: [{ label: "Off" }, { label: "Switch Theme" }], value: triggersSwitch() ? 1 : 0, pick: (i) => setTriggersSwitch(i === 1) }) },
      { key: "country", label: "Store Country", icon, set: true, help: "Sets the prices shown in PlayStation®Store.", value: () => { const own = storeCountryChoice(); if (!own && !c.countryAsked.current) { c.countryAsked.current = true; void storeCountry().then(() => c.countryChanged()); } return own ? STORE_COUNTRIES.find(([x]) => x === own)?.[1] ?? own : knownStoreCountry() ? `Automatic (${currencyOf(knownStoreCountry()) || knownStoreCountry()})` : "Automatic"; },
        choice: (): PspChoice => ({ title: "Store Country", options: [{ label: "Automatic" }, ...STORE_COUNTRIES.map(([, name, money]) => ({ label: `${name} (${money})` }))], value: STORE_COUNTRIES.findIndex(([x]) => x === storeCountryChoice()) + 1, pick: (i) => { setStoreCountryChoice(i ? STORE_COUNTRIES[i - 1][0] : ""); c.countryChanged(); } }) },
      { key: "vcache", label: "Video Cache", icon, set: true, help: "Sets how the trailers of game icons are kept on this device.", children: () => {
        const again = c.cacheChanged, mb = (n: number) => (n < 1000 ? `${n} MB` : `${n / 1000} GB`);
        return [
          { key: "vc-on", label: "Save Videos", icon, set: true, help: "Off also deletes the saved videos.", ...onOff(trailerCacheOn, (v) => { setTrailerCache(v); again(); }) },
          { key: "vc-ahead", label: "Download in Advance", icon, set: true, help: "Downloads their beginnings while the menu is not in use.", ...onOff(trailersAhead, (v) => { setTrailersAhead(v); again(); }) },
          { key: "vc-limit", label: "Maximum Size", icon, set: true, help: "The oldest videos are deleted first.", value: () => mb(trailerLimit()), choice: (): PspChoice => ({ options: CACHE_LIMITS.map((n) => ({ label: mb(n) })), value: CACHE_LIMITS.indexOf(trailerLimit()), pick: (i) => { void setTrailerLimit(CACHE_LIMITS[i]).then(again); } }) },
          { key: "vc-clear", label: "Delete Video Cache", icon, set: true, value: () => fmtSize(trailerCacheSize()) || "Empty", action: () => c.show({ rows: [], question: { text: "Do you want to delete the saved videos?", done: "The video cache has been deleted.", run: () => { clearTrailerCache(); again(); } } }) },
        ];
      } },
      { key: "battery", label: "Battery Information", icon, set: true, action: () => c.show({ rows: [], battery: true }) },
      { key: "sysinfo", label: "System Information", icon, set: true, action: () => systemInfo(c.user, c.show) },
    ] },
  ];
}
