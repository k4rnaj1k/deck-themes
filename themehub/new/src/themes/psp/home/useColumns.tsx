// The columns of the menu and everything in them.
import { useMemo, type Dispatch, type SetStateAction, type RefObject } from "react";
import type { Friend } from "../../../activity";
import { MONTH_NAMES } from "../../../color";
import { IconName, type HomeApi } from "../../../common";
import { openDestination } from "../../../destinations";
import { Game, openSteam } from "../../../library";
import { fmtDuration, fmtSize, LocalVideo, Shot } from "../../../media";
import { MusicAlbum, musicPlayer, type PlayerState } from "../../../musicPlayer";
import { applyPreset, currentPresetId, presetGroups } from "../../../presets";
import { updateSettings, type Settings } from "../../../settings";
import { P3tSkin, XmbVisual } from "../../../skins";
import { pngDim } from "../../Xmb";
import { friendItems } from "../friends";
import { musicCard, photoCard, videoCard } from "../mediaLists";
import { PspChoice } from "../menus";
import { InfoPage, pspSettings } from "../settingsMenu";
import { withoutPaths } from "../storage";
import { steamPage } from "./steamPages";
import type { XCat, XItem } from "./types";
import type { Partner } from "../partners";
import type { Order, Times } from "../order";

export interface UseColumnsInput {
  api: HomeApi;
  s: Settings;
  stockLook: boolean;
  shots: Shot[] | null;
  vids: LocalVideo[] | null;
  partners: [string, Partner][];
  partnerRows: string;
  music: MusicAlbum[] | null;
  player: PlayerState;
  skin: P3tSkin | null;
  colorIdx: number;
  setTryColor: Dispatch<SetStateAction<number | undefined>>;
  gameItem: (g: Game) => XItem;
  order: Order;
  turned: boolean;
  arrived: Times | null;
  sorted: RefObject<{ order: "installed" | "played" | "name" | "time"; turned: boolean; }>;
  orderChoice: (title?: string, start?: number, back?: () => void) => PspChoice;
  directionChoice: (o: Order, title?: string, back?: () => void) => PspChoice;
  setWriting: Dispatch<SetStateAction<boolean>>;
  setGridRev: Dispatch<SetStateAction<number>>;
  gridRev: number;
  remote: boolean;
  onStick: number;
  nestGames: boolean;
  setStoreOpen: Dispatch<SetStateAction<boolean>>;
  setProfile: Dispatch<SetStateAction<boolean | Game>>;
  hidden: string[];
  setInfoPage: Dispatch<SetStateAction<InfoPage | null>>;
  showFriend: (f: Friend) => void;
  countryAsked: RefObject<boolean>;
  setCountryRev: Dispatch<SetStateAction<number>>;
  setCacheRun: Dispatch<SetStateAction<number>>;
  setPlaying: Dispatch<SetStateAction<{ list: LocalVideo[]; index: number; } | null>>;
  setViewer: Dispatch<SetStateAction<{ list: Shot[]; index: number; play?: boolean; } | null>>;
  colItems: () => XItem[];
  msItems: () => XItem[];
  setLibrary: (on: boolean) => void;
  downloadItems: () => XItem[];
}

export function useColumns({ api, s, stockLook, shots, vids, partners, partnerRows, music, player, skin, colorIdx, setTryColor, gameItem, order, turned, arrived, sorted, orderChoice, directionChoice, setWriting, setGridRev, gridRev, remote, onStick, nestGames, setStoreOpen, setProfile, hidden, setInfoPage, showFriend, countryAsked, setCountryRev, setCacheRun, setPlaying, setViewer, colItems, msItems, setLibrary, downloadItems }: UseColumnsInput) {
  const cats: XCat[] = useMemo(() => {
    const themeItems = (): XItem[] => presetGroups().map(group=>({key:group.name,label:group.name,icon:"folder",children:()=>group.presets.map(p=>({key:p.id,label:p.label,icon:"palette",sub:p.id===currentPresetId()?"Current preset":undefined,action:()=>applyPreset(p)}))}));
    const colorItems = (): XItem[] => [
      { key: "c-auto", label: "Automatic (by month)", icon: "palette", sub: colorIdx < 0 ? "Selected" : undefined, action: () => setColor(-1) },
      ...MONTH_NAMES.map((m, i) => ({ key: `c-${i}`, label: m, icon: "palette" as IconName, sub: colorIdx === i ? "Selected" : undefined, action: () => setColor(i) })),
    ];
    const setColor = (i: number) => updateSettings((p) => ({ xmb: { ...p.xmb, ["pspColor"]: i } }));
    const games: XItem[] = [];
    games.push({ key: "lib", p3t: "icon_gamedata", label: "Library", icon: "library", sub: stockLook ? `${api.lib.all.length} games` : "All games and collections", action: () => (stockLook ? setLibrary(true) : openSteam("library")) });
    if (!nestGames) games.push(...colItems());
    const firstGame = games.length;
    // like the console, the games are inside the Memory Stick, which opens to the right (the Compact layout lists them in the column)
    if (nestGames) games.push({ key: "ms", p3t: "icon_ms", label: "Memory Stick™", icon: "card", sub: `${onStick} game${onStick === 1 ? "" : "s"}`, children: msItems });
    else api.lib.games.forEach((g) => games.push(gameItem(g)));
    const settingsCat: XCat = {
      key: "settings",
      label: "Settings",
      icon: "gear",
      p3t: "icon_setting",
      items: [
        { key: "theme", p3t: "icon_theme_setting", label: "Presets", icon: "palette", sub: "Switch console + skin", children: themeItems },
        { key: "color", p3t: "icon_display_setting", label: "Background Colour", icon: "palette", sub: colorIdx < 0 ? "Automatic" : MONTH_NAMES[colorIdx], children: colorItems },
        { key: "clock", p3t: "icon_datetime_setting", label: "Date and Time Settings", icon: "clock", sub: s.clock24 ? "24-hour clock" : "12-hour clock", action: () => updateSettings({ clock24: !s.clock24 }) },
        { key: "sfx", p3t: "icon_sound_setting", label: "Sound Settings", icon: "sound", sub: s.sounds ? "Sound effects on" : "Sound effects off", action: () => updateSettings({ sounds: !s.sounds }) },
        { key: "tsound", p3t: "icon_sound_setting", label: "Trailer Sound", icon: "video", sub: s.trailers.sound ? "On: trailers in game icons play with sound" : "Off: trailers in game icons are silent", action: () => updateSettings((p) => ({ trailers: { ...p.trailers, sound: !p.trailers.sound } })) },
        { key: "tprev", p3t: "icon_video", label: "Animated Icons", icon: "video", sub: s.trailers.preview ? "On: resting on a game plays its trailer" : "Off", action: () => updateSettings((p) => ({ trailers: { ...p.trailers, preview: !p.trailers.preview } })) },
        { key: "home", p3t: "icon_setting_item", label: "Theme Options", icon: "gear", sub: "Icons, brightness, theme file, intro, sounds…", action: api.openSettings },
        { key: "steam", p3t: "icon_system_setting", label: "System Settings", icon: "steam", sub: "Steam settings", action: () => openSteam("settings") },
      ],
    };
    if (stockLook) {
      settingsCat.items = pspSettings({ user: api.user, themes: themeItems, openThemeOptions: api.openSettings, openSteamSettings: () => steamPage("/settings"), sorted, orderChoice, directionChoice, setColor, tryColor: setTryColor, writeKey: () => setWriting(true), gridChanged: () => setGridRev((n) => n + 1), countryAsked, countryChanged: () => setCountryRev((n) => n + 1), cacheChanged: () => setCacheRun((n) => n + 1), show: setInfoPage });
    }
    const network: XCat = {
      key: "network",
      label: "Network",
      icon: "globe",
      p3t: "icon_network",
      items: [

        { key: "web", p3t: "icon_browser", label: "Internet Browser", icon: "globe", action: () => openSteam("browser") },
        { key: "dl", p3t: "icon_download", label: "Downloads", icon: "download", children: downloadItems },
      ],
    };
    // Photo: Steam screenshots, one folder per game (like the console's photo albums)
    const photoItems: XItem[] = [{ key: "shots", p3t: "icon_photo_album_default", visual: "photoAlbum", label: "All Screenshots", icon: "photo", sub: shots ? `${shots.length} pictures` : "Loading…", action: () => api.openMedia() }];
    if (shots) {
      const byApp = new Map<number, typeof shots>();
      shots.forEach((sh) => byApp.set(sh.appid, [...(byApp.get(sh.appid) ?? []), sh]));
      for (const [appid, list] of byApp) {
        const name = api.lib.byId.get(appid)?.name ?? (appid ? `App ${appid}` : "Steam");
        photoItems.push({
          key: `ph${appid}`,
          visual: "photoShots",
          label: name,
          sub: `${list.length} screenshot${list.length === 1 ? "" : "s"}`,
          icon: "photo",
          p3t: "icon_photo_album_default",
          children: () => list.map((sh, i) => ({ key: sh.url, label: sh.created ? new Date(sh.created * 1000).toLocaleString() : `Screenshot ${i + 1}`, sub: name, image: sh.url, icon: "photo" as IconName, p3t: "icon_photo_default", action: () => api.openMedia(appid, i) })),
        });
      }
    }
    if (stockLook) {
      photoItems.splice(0, photoItems.length, photoCard(shots, (appid) => api.lib.byId.get(appid)?.name, (list, index) => setViewer({ list, index })));
    }
    const photo: XCat = { key: "photo", label: "Photo", icon: "photo", p3t: "icon_photo", items: photoItems };
    // Video: videos stored on the Deck (Steam recordings, files); store trailers optional
    const videoItems: XItem[] = [];
    if (s.trailers.video)
      videoItems.push({
        key: "trailers",
        label: "Game Trailers",
        icon: "folder",
        p3t: "icon_video",
        sub: "Store trailers for your games",
        children: () => api.lib.games.filter((g) => !g.shortcut).map((g) => ({ key: `v${g.appid}`, label: g.name, sub: "Trailer", game: g, trailer: true })),
      });
    if (vids === null) videoItems.push({ key: "vload", label: "Looking for videos…", icon: "video", p3t: "icon_video", visual: "loading" });
    else {
      for (const v of vids) {
        const g = v.appid ? api.lib.byId.get(v.appid) : undefined;
        const kind = v.kind === "clip" ? "Clip" : v.kind === "recording" ? "Recording" : withoutPaths(v.folder ?? "");
        const date = v.created ? new Date(v.created * 1000).toLocaleDateString() : "";
        videoItems.push({
          key: `lv${v.id}`,
          label: v.kind === "file" ? v.name : g?.name ?? (v.appid ? `App ${v.appid}` : "Steam"),
          sub: [kind, date, fmtDuration(v.duration) || fmtSize(v.size)].filter(Boolean).join(" · "),
          icon: "video",
          p3t: "icon_video",
          image: v.thumb || g?.art.landscape[0],
          video: v,
          action: () => api.playVideo(v),
        });
      }
      if (!vids.length) videoItems.push({ key: "vnone", label: "No videos", icon: "video", p3t: "icon_video", visual: "unknown", sub: "Steam game recordings and videos in Videos, Downloads or on an SD card show up here" });
    }
    if (stockLook) {
      videoItems.splice(0, videoItems.length, ...videoItems.filter((v) => v.key === "trailers"), videoCard(videoItems, vids, (list, index) => setPlaying({ list, index })));
    }
    const video: XCat = { key: "video", label: "Video", icon: "video", p3t: "icon_video", items: videoItems };
    // PSP: Extras only exists when the theme has an Extras ("+") icon, like on firmware that shows it
    // …and only when that icon belongs to the theme's category row: a one-bar theme whose bar has no "+" (Large Original Midnight
    // Black: 7 icons, its icon_extras is a lone "+") would otherwise show the "+" alone in place of the whole row (the bar vanished)
    const cb = skin?.catBar;
    const extrasOn = !!skin?.icons?.icon_extras
      && (!cb || cb.tilt != null || (cb.row ? !!cb.marks?.icon_extras : pngDim(skin.icons.icon_extras)?.[0] === cb.w));
    if (api.lib.apps.length && !extrasOn)
      network.items.push({ key: "apps", p3t: "icon_setting_item", label: "Applications", icon: "apps", sub: `${api.lib.apps.length} apps`, children: () => api.lib.apps.map((g) => ({ key: `a${g.appid}`, label: g.name, game: g, sub: "Application" })) });
    // Music: soundtracks and music files on the Deck, one folder per album, played by the music player
    const playAlbum = (al: MusicAlbum, i: number) => {
      musicPlayer.play(al, i); // the PS3 plays music while you keep browsing
    };
    const musicItems: XItem[] = [];
    if (player.album) {
      const t = player.album.tracks[player.index];
      musicItems.push({ key: "m-now", label: t?.title ?? "Now Playing", icon: "music", p3t: "icon_music", visual: "musicTrack", sub: `Now playing · ${player.album.name}`, track: { album: player.album.id, index: player.index }, action: () => musicPlayer.show(true) });
    }
    if (music === null) musicItems.push({ key: "m-load", label: "Looking for music…", icon: "music", p3t: "icon_music", visual: "loading" });
    else {
      for (const al of music)
        musicItems.push({
          key: `al${al.id}`,
          label: al.name,
          icon: "folder",
          p3t: "icon_music",
          visual: al.cover ? undefined : "musicAlbum",
          image: al.cover || undefined,
          sub: [`${al.tracks.length} track${al.tracks.length === 1 ? "" : "s"}`, al.artist, al.source === "steam" ? "Steam soundtrack" : "Music folder"].filter(Boolean).join(" · "),
          children: () => al.tracks.map((t, i) => ({ key: `tr${t.id}`, label: t.title, icon: "music" as IconName, p3t: "icon_music", visual: "musicTrack" as XmbVisual, sub: [al.name, t.disc].filter(Boolean).join(" · "), track: { album: al.id, index: i }, action: () => playAlbum(al, i) })),
        });
      if (!music.length) musicItems.push({ key: "m-none", label: "No music", icon: "music", p3t: "icon_music", visual: "unknown", sub: "Steam soundtracks and music in Music or on an SD card show up here" });
    }
    musicItems.push({ key: "player", label: "Music Player", icon: "music", p3t: "icon_music", sub: "Albums, queue, shuffle and repeat", action: () => openDestination({ place: "music" }) });
    if (stockLook) {
      musicItems.splice(0, musicItems.length, ...musicItems.filter((x) => x.key === "m-now"), musicCard(music, playAlbum));
    }
    const music_: XCat = { key: "music", label: "Music", icon: "music", p3t: "icon_music", items: musicItems };
    const psn: XCat = {key:"psn",label:"PlayStation Network",icon:"psn",p3t:"icon_psn",items:[{key:"store",label:"PlayStation Store",sub:stockLook?undefined:"Steam Store catalog",icon:"store",p3t:"icon_store",action:()=>stockLook?setStoreOpen(true):openSteam("store")},...partners.map(([id,p]):XItem=>({key:`pt-${id}`,label:p.label,sub:p.sub,icon:"library",p3t:"icon_gamedata",action:()=>{try{p.open();}catch(e){console.error("[psp-xmb] open",id,e);}}})),{key:"account",label:"Account",icon:"user",p3t:"icon_user",action:()=>stockLook?setProfile(true):openSteam("friends")},...(stockLook?[{key:"friends",label:"Friends",icon:"friends" as IconName,p3t:"icon_friend",children:()=>friendItems(showFriend)}]:[])]};
    // a PSP opens every category on its top entry; the PS3 starts the Game column on the first game
    const game: XCat = { key: "game", label: "Game", icon: "game", p3t: "icon_game", items: games, start: !nestGames ? 0 : Math.min(firstGame, games.length - 1) };
    // Extras (the "+" category of later PSP firmware): Steam's tools, non-Steam shortcuts and apps
    const shortcuts = api.lib.games.filter((g) => g.shortcut);
    const extras: XCat = {
      key: "extras",
      label: "Extras",
      icon: "plus",
      p3t: "icon_extras",
      items: [
        ...(shortcuts.length ? [{ key: "x-short", label: "Non-Steam Games", icon: "folder" as IconName, p3t: "icon_savedata", sub: `${shortcuts.length} shortcuts`, children: () => shortcuts.map(gameItem) }] : []),
        ...(api.lib.apps.length ? [{ key: "x-apps", label: "Applications", icon: "apps" as IconName, p3t: "icon_setting_item", sub: `${api.lib.apps.length} apps`, children: () => api.lib.apps.map((g) => ({ key: `a${g.appid}`, label: g.name, game: g, sub: "Application" })) }] : []),
        { key: "x-search", label: "Search", icon: "search", p3t: "icon_inet_search", sub: "Search Steam", action: () => openSteam("search") },
        { key: "x-notes", label: "Notifications", icon: "bell", p3t: "icon_rss", action: () => openSteam("notifications") },
        { key: "x-qam", label: "Steam Quick Access", icon: "dots", sub: "Steam's side menu: notifications, plugins, options for all themes", action: () => openSteam("qam") },
      ],
    };
    return extrasOn ? [settingsCat, extras, photo, music_, video, game, network, psn] : [settingsCat, photo, music_, video, game, network, psn];
}, [api.lib, s.theme, s.clock24, s.sounds, colorIdx, s.xmb.collectionFolders, hidden, remote, arrived, order, turned, gridRev, nestGames, api.user, shots, vids, s.trailers.video, s.trailers.sound, s.trailers.preview, skin, music, player.album?.id, player.index, stockLook, partnerRows]);

  const gameCat = cats.findIndex((c) => c.key === "game");
  return { cats, gameCat };
}
