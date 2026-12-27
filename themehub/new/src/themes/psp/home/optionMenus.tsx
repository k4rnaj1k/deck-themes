// What △ opens, for each kind of row.
import type { Dispatch, SetStateAction } from "react";
import type { Friend } from "../../../activity";
import { MenuItem, themeMenu, type HomeApi, type MenuState } from "../../../common";
import { Game } from "../../../library";
import { fmtSize, LocalVideo, Shot } from "../../../media";
import { musicPlaybackItems, musicPlayer } from "../../../musicPlayer";
import { detectedPluginIntegrations, pluginIntegrationEnabled } from "../../../pluginIntegrationSettings";
import { THEMES, type Settings } from "../../../settings";
import { lookAnew } from "../art";
import { canDelete } from "../delete";
import { openChat } from "../friends";
import { canInstall } from "../installWizard";
import { canPublish, PublishedIcon, whoSees } from "../publish";
import { readyLabel, type Ready } from "../ready";
import { isHere, remoteOf } from "../remote";
import { InfoPage } from "../settingsMenu";
import { dateTime, longClock } from "../time";
import { openArtwork } from "./steamPages";
import type { XCat, XItem, GameBackgroundPicker } from "./types";

export interface OptionMenusInput {
  api: HomeApi;
  s: Settings;
  stockLook: boolean;
  menu: MenuState;
  nat: number;
  setProfile: Dispatch<SetStateAction<boolean | Game>>;
  setInfoPage: Dispatch<SetStateAction<InfoPage | null>>;
  showFriend: (f: Friend) => void;
  setViewer: Dispatch<SetStateAction<{ list: Shot[]; index: number; play?: boolean; } | null>>;
  setPublishing: Dispatch<SetStateAction<{ shot: Shot; name: string; } | null>>;
  downloadMenu: (id: number) => void;
  cat: XCat;
  items: XItem[];
  cur: XItem;
  gameBackgroundPicker: GameBackgroundPicker;
  install: (g: Game) => void;
  ready: (g: Game) => Ready;
  play: (g: Game) => void;
  watchTrailer: (g: Game) => void;
  setDoomed: Dispatch<SetStateAction<Game | null>>;
  gameInfo: (g: Game) => void;
  gameHome: boolean;
  chooseItems: (start?: number) => void;
}

export function optionMenus({ api, s, stockLook, menu, nat, setProfile, setInfoPage, showFriend, setViewer, setPublishing, downloadMenu, cat, items, cur, gameBackgroundPicker, install, ready, play, watchTrailer, setDoomed, gameInfo, gameHome, chooseItems }: OptionMenusInput) {
  // the SteamGridDB plugin's own page for a game, when it is installed; what is chosen there is Steam's custom artwork, which comes first here
  const artworkItem = (g: Game): MenuItem[] => detectedPluginIntegrations().some((p) => p.id === "steamgriddb") && pluginIntegrationEnabled("steamgriddb") ? [{ label: "Change Artwork", action: () => { lookAnew(g.appid); openArtwork(g.appid); } }] : [];
  const homeItems = (): MenuItem[] => [
      { label: "Presets", sub: () => themeMenu(s.theme, api.switchTheme, THEMES) },
      { label: "Home", action: api.showSteamHome },
    ];
  const gameOptions = (g: Game) => {
    const start: MenuItem = { label: stockLook ? readyLabel(ready(g)) : g.installed ? "Start" : "Install", action: () => play(g) }, trailer: MenuItem = { label: "Watch Trailer", action: () => watchTrailer(g) };
    // the console's menu of a game is short: everything that is not about the game itself is one level down
    if (stockLook) menu.open([
      start, ...(remoteOf(g) && canInstall(g) ? [{ label: "Install", action: () => install(g) }] : []),
      ...(g.shortcut ? [] : [{ label: "Trophies", action: () => setProfile(g) }]),
      { label: "Information", action: () => gameInfo(g) },
      ...(isHere(g) && canDelete(g) ? [{ label: "Delete", action: () => setDoomed(g) }] : []),
      { label: "More", sub: () => [trailer, { ...gameBackgroundPicker.item(g), label: "Background Picture" }, ...artworkItem(g), { label: "Steam Options", action: () => { lookAnew(g.appid); api.nativeMenu(g); } }, { label: "Steam Home", action: api.showSteamHome }] },
    ], g.name, { page: true });
    else menu.open([start, trailer, gameBackgroundPicker.item(g), { label: "Information", action: () => api.details(g) }, { label: "Game Options", action: () => api.nativeMenu(g) }, ...homeItems()], g.name);
  };
  const videoName = (v: LocalVideo) => (v.kind === "file" || "trailer" in v ? v.name : (v.appid && api.lib.byId.get(v.appid)?.name) || "Steam");
  /** △ on a screenshot and on a video, as on the console; "Publish" stands where the console sends a picture to another PSP. */
  const shotOptions = (it: XItem) => {
    const sh = it.shot!, list = items.filter((x) => x.shot).map((x) => x.shot!), index = list.indexOf(sh), game = api.lib.byId.get(sh.appid)?.name;
    menu.open([
      { label: "View", action: () => setViewer({ list, index }) },
      ...(list.length > 1 ? [{ label: "Slideshow", action: () => setViewer({ list, index, play: true }) }] : []),
      ...(canPublish(sh) ? [{ label: "Publish", action: () => setPublishing({ shot: sh, name: it.label }) }] : []),
      { label: "Information", action: () => setInfoPage({ image: <img src={sh.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />, rows: [["Title", it.label], ...(game ? [["Game", game] as [string, string]] : []), ["Date", sh.created ? dateTime(sh.created) : "-"], ...(sh.w && sh.h ? [["Size", `${sh.w} × ${sh.h}`] as [string, string]] : []), ["Published", sh.uploaded ? <span style={{ display: "inline-flex", alignItems: "center", gap: 5 * nat }}><PublishedIcon size={11 * nat} />{whoSees(sh)}</span> : "No"]] }) },
    ], it.label, { page: true });
  };
  const videoOptions = (it: XItem) => {
    const v = it.video!;
    menu.open([
      { label: "Play", action: () => it.action?.() },
      { label: "Information", action: () => setInfoPage({ image: v.thumb ? <img src={v.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : undefined, rows: [["Title", it.label], ...(v.kind !== "file" && v.appid ? [["Game", videoName(v)] as [string, string]] : []), ["Date", v.created ? dateTime(v.created) : "-"], ["Length", v.duration > 0 ? longClock(v.duration) : "-"], ...(v.size > 0 ? [["Size", fmtSize(v.size)] as [string, string]] : [])] }) },
    ], it.label, { page: true });
  };
  const options = () => {
    if (stockLook && cur?.shot) return shotOptions(cur);
    if (stockLook && cur?.video) return videoOptions(cur);
    const extra = homeItems();
    // music (a track, the album folders, "Now Playing", "Music Player"): the options of the console's music player —
    // Shuffle and Repeat like the PS3's mini control panel, Crossfade like its Music Settings
    if (cur && (cur.track || cat?.key === "music")) {
      const playing = musicPlayer.state().album;
      menu.open([...musicPlaybackItems(), ...(playing ? [{ label: "Stop", action: () => musicPlayer.stop() }] : []), ...extra], "Music");
      return;
    }
    if (stockLook && cur?.dl != null) return downloadMenu(cur.dl);
    if (cur?.friend) return menu.open([{ label: "Information", action: () => showFriend(cur.friend!) }, { label: "Send Message", action: openChat }]);
    if (cur?.game) return gameOptions(cur.game);
    menu.open([...(gameHome ? [{ label: "Items to Show", action: () => chooseItems() }] : []), ...extra]);
  };
  return { gameOptions, videoName, options };
}
