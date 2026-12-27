// SELECT: which games and folders are listed, and in what order.
import type { Dispatch, SetStateAction } from "react";
import { getSettings, updateSettings } from "../../../settings";
import { hiddenFolders, saveHiddenFolders, saveShowsTwice, showsTwice } from "../folders";
import { PspChoice } from "../menus";
import { Level } from "../place";
import { saveShowsRemote, showsRemote } from "../remote";
import type { XCat } from "./types";
import type { HomeApi } from "../../../common";
import type { Collection } from "../../../library";

export interface ItemsToShowInput {
  api: HomeApi;
  orderChoice: (title?: string, start?: number, back?: () => void) => PspChoice;
  setRemote: Dispatch<SetStateAction<boolean>>;
  nestGames: boolean;
  setChoice: Dispatch<SetStateAction<PspChoice | null>>;
  setHidden: Dispatch<SetStateAction<string[]>>;
  setTwice: Dispatch<SetStateAction<boolean>>;
  openFolders: Collection[];
  stack: Level[];
  cat: XCat;
  inFolder: boolean;
}

export function itemsToShow({ api, orderChoice, setRemote, nestGames, setChoice, setHidden, setTwice, openFolders, stack, cat, inFolder }: ItemsToShowInput) {
  /** SELECT in the Game column and in the Memory Stick with its folders: games of other computers on or off, which collections are folders there, and the order. */
  const gameHome = nestGames && cat.key === "game" && (!inFolder || stack[0].key === "ms");
  const sortGames = () => setChoice(orderChoice("Sort Games", undefined, () => chooseItems(folderChoice ? (openFolders.length ? 3 : 2) : 1))), folderChoice = !!api.lib.collections.length && stack.length < 2;
  const chooseItems = (start?: number) => setChoice({
    options: [{ label: "Show Streamable" }, ...(folderChoice ? [{ label: "Show Folders", open: chooseFolders }, ...(openFolders.length ? [{ label: "Show Duplicates" }] : [])] : []), { label: "Sort Games", open: sortGames }], value: 0, start,
    checked: (i) => (i ? showsTwice() : showsRemote()), pick: (i) => { if (i) { const on = !showsTwice(); saveShowsTwice(on); setTwice(on); return; } const now = !showsRemote(); saveShowsRemote(now); setRemote(now); },
  });
  const chooseFolders = () => {
    const cols = api.lib.collections, ids = cols.map((c) => c.id), on = () => getSettings().xmb.collectionFolders;
    const shows = (id: string) => on() && !hiddenFolders().includes(id);
    const put = (show: boolean, hide: string[]) => { saveHiddenFolders(hide); setHidden(hide); if (show !== on()) updateSettings((p) => ({ xmb: { ...p.xmb, collectionFolders: show } })); };
    setChoice({
      title: "Show Folders", options: [{ label: "All Folders" }, ...cols.map((c) => ({ label: c.name }))], value: 0, back: () => chooseItems(1),
      checked: (i) => (i ? shows(ids[i - 1]) : ids.every(shows)),
      pick: (i) => {
        if (!i) { const all = ids.every(shows); put(!all, []); return; }
        const id = ids[i - 1];
        if (!on()) put(true, ids.filter((x) => x !== id));
        else put(true, shows(id) ? [...hiddenFolders(), id] : hiddenFolders().filter((x) => x !== id));
      },
    });
  };
  return { gameHome, chooseItems };
}
