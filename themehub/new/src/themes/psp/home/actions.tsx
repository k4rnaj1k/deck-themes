// What ✕ does with a row, and the sounds of the area one is in.
import type { RefObject, Dispatch, SetStateAction } from "react";
import { achievements, fmtLastPlayed, fmtPlaytime, Game } from "../../../library";
import { fmtSize, LocalVideo } from "../../../media";
import { musicPlayer } from "../../../musicPlayer";
import { P3tSkin } from "../../../skins";
import { playSound, SoundKind } from "../../../steam";
import { PspGameIcon } from "../gamePictures";
import { canInstall } from "../installWizard";
import { PspChoice } from "../menus";
import { Level, rowIn } from "../place";
import { isComplete, readyOf } from "../ready";
import { remoteOf, streamGame } from "../remote";
import { InfoPage } from "../settingsMenu";
import { trailerEntry } from "../video";
import type { XCat, XItem } from "./types";
import type { HomeApi } from "../../../common";
import type { Downloads } from "../../../downloads";

export interface ActionsInput {
  api: HomeApi;
  accurate: boolean;
  stockLook: boolean;
  downloadsRef: RefObject<Downloads>;
  skin: P3tSkin | null;
  setChoice: Dispatch<SetStateAction<PspChoice | null>>;
  setInfoPage: Dispatch<SetStateAction<InfoPage | null>>;
  setPlaying: Dispatch<SetStateAction<{ list: LocalVideo[]; index: number; } | null>>;
  setIncoming: Dispatch<SetStateAction<Game | null>>;
  setDownload: Dispatch<SetStateAction<{ appid: number; name: string; } | null>>;
  setInfoMsg: Dispatch<SetStateAction<string>>;
  setStack: Dispatch<SetStateAction<Level[]>>;
  cat: XCat;
}

export function actions({ api, accurate, stockLook, downloadsRef, skin, setChoice, setInfoPage, setPlaying, setIncoming, setDownload, setInfoMsg, setStack, cat }: ActionsInput) {
  // the Game, Music and Photo areas have their own confirm / cancel sounds on a PSP
  const area = cat.key === "game" ? "game" : cat.key === "music" ? "music" : cat.key === "photo" ? "photo" : null;
  // moving between the sections ticks like moving in a list: in the PSP's firmware both are the same sound (a theme file may bring its own)
  const sectionSound = () => playSound(!skin?.soundPack ? "move" : "tab");
  const selectSound = () => playSound(area ? (`${area}Select` as SoundKind) : "select");
  const backSound = () => playSound(area ? (`${area}Back` as SoundKind) : "back");
  /** Starts a game; one that is only on another computer is streamed from there. */
  const install = (g: Game) => { playSound("open"); setIncoming(g); };
  /** What ✕ does with it now: Steam refuses to start a game whose files are not complete, and says so on a page of its own. */
  const ready = (g: Game) => readyOf(g, downloadsRef.current.byApp.get(g.appid));
  const play = (g: Game) => {
    const r = ready(g), missing = r.kind === "install" || r.kind === "download";
    if (!stockLook) api.launch(missing ? { ...g, installed: false } : g); // (not installed: ThemeHub leaves it to Steam, without a start screen)
    else if (r.kind === "download") { playSound("open"); setDownload({ appid: g.appid, name: g.name }); }
    else if (r.kind === "wait") { playSound("message"); setInfoMsg(`${g.name}: ${r.why}`); }
    else if (r.kind === "stream" && streamGame(g)) { playSound("launch"); setInfoMsg(`Starting ${g.name} on ${remoteOf(g)!.name}...`); }
    else if (r.kind === "start") api.launch({ ...g, installed: true });
    else if (canInstall(g)) install(g);
    else api.launch({ ...g, installed: false });
  };
  /** In the console's own player: ThemeHub's has other buttons. */
  const watchTrailer = (g: Game) => { if (!stockLook) return api.playTrailer(g); playSound("open"); setPlaying({ list: [trailerEntry(g.appid, g.name)], index: 0 }); };
  const activate = (it: XItem | undefined) => {
    if (!it) return;
    if (it.children) {
      const kids = it.children();
      setStack((st) => [...st, { key: it.key, label: it.label, items: kids, sel: accurate ? rowIn(cat.key, st, it.key, it.label, kids) : 0 }]);
      selectSound();
    } else if (it.choice) {
      selectSound();
      setChoice(it.choice());
    } else if (it.game && it.trailer) {
      watchTrailer(it.game);
    } else if (it.game && stockLook && ready(it.game).kind !== "start") { // (ThemeHub's own setting for ✕ may start it without asking)
      play(it.game);
    } else if (it.game) {
      api.activate(it.game, () => {
        if (musicPlayer.state().album) musicPlayer.stop(); // a game takes over the sound, like on the console
        play(it.game!);
      });
    } else if (it.action) {
      selectSound();
      it.action();
    }
  };
  const gameInfo = (g: Game) => {
    const done = achievements(g), size = Number(g.overview?.size_on_disk);
    setInfoPage({
      image: <PspGameIcon g={g} />,
      rows: [["Title", g.name], ["Play Time", g.playtime ? fmtPlaytime(g.playtime) : "-"], ["Last Played", g.lastPlayed ? fmtLastPlayed(g.lastPlayed) : "-"], ...(done ? [["Achievements", `${done.unlocked} / ${done.total}`] as [string, string]] : []), ["Installed", remoteOf(g) ? `On ${remoteOf(g)!.name}` : isComplete(ready(g)) ? "Yes" : "No"], ...(size > 0 ? [["Size", fmtSize(size)] as [string, string]] : [])],
    });
  };
  return { sectionSound, backSound, install, ready, play, watchTrailer, activate, gameInfo };
}
