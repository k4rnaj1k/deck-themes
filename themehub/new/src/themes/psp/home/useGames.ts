// The games in the Memory Stick and its folders: which ones, and in what order.
import { useEffect, useMemo, useRef, useState, type RefObject, type Dispatch, type SetStateAction } from "react";
import { fmtPlaytime, Game } from "../../../library";
import { playSound } from "../../../steam";
import { hiddenFolders, showsTwice } from "../folders";
import { PspChoice, sortPanels } from "../menus";
import { findDates, gameOrder, inOrder, libraryOrder, noteInstalled, orderTurned, saveLibraryOrder, saveOrder } from "../order";
import { isHere, remoteOf, showsRemote, withRemote } from "../remote";
import type { XItem } from "./types";
import type { HomeApi } from "../../../common";
import type { Settings } from "../../../settings";
import type { Downloads } from "../../../downloads";

export interface UseGamesInput {
  api: HomeApi;
  s: Settings;
  accurate: boolean;
  stockLook: boolean;
  downloadsRef: RefObject<Downloads>;
  setChoice: Dispatch<SetStateAction<PspChoice | null>>;
  library: boolean;
}

export function useGames({ api, s, accurate, stockLook, downloadsRef, setChoice, library }: UseGamesInput) {
  const gameItem = (g: Game): XItem => ({ key: `g${g.appid}`, label: g.name, sub: (stockLook && remoteLine(g)) || fmtPlaytime(g.playtime, g.lastPlayed, true), game: g });
  const remoteLine = (g: Game) => { const from = remoteOf(g); return from ? `Stream from ${from.name}` : ""; };
  // the console's order in place of "recently played"; A–Z and most played stay as chosen in ThemeHub
  const [order, setOrder] = useState(() => gameOrder(s.sort)); // of the games in the Memory Stick and its folders
  const [turned, setTurned] = useState(orderTurned);
  useEffect(() => setOrder(gameOrder(s.sort)), [s.sort]);
  const [dated, setDated] = useState(0);
  // (noted in every order: a game that comes while another one is chosen is new, too)
  const fetched = (id: number) => { const d = downloadsRef.current.byApp.get(id); return !!d && !d.update; };
  const arrived = useMemo(() => (accurate ? noteInstalled(api.lib.byId.values(), undefined, fetched) : null), [accurate, api.lib, dated]);
  useEffect(() => (accurate && order === "installed" ? findDates(api.lib.byId.values(), () => setDated((n) => n + 1)) : undefined), [accurate, order, api.lib]);
  const ordered = (games: Game[]) => (accurate ? inOrder(games, order, arrived, turned) : games);
  const sorted = useRef({ order, turned }); sorted.current = { order, turned }; // (the open settings list is not made anew when they change)
  const { direction: directionChoice, orders: orderChoice } = sortPanels(() => sorted.current, (o, t) => { saveOrder(o, t); setOrder(o); setTurned(t); }, (c) => setChoice(c));
  const [remote, setRemote] = useState(showsRemote); // games to stream from another computer
  const msGames = useMemo(() => (accurate ? withRemote(api.lib.games, api.lib.all, remote, s) : api.lib.games), [accurate, api.lib, remote, s]);
  const onStick = useMemo(() => msGames.filter(isHere).length, [msGames]); // (those to stream are listed there, but not on it)
  const inCol = (games: Game[]) => (accurate && !remote ? games.filter((g) => !remoteOf(g)) : games);
  const folderItems = (games: Game[]) => () => ordered(inCol(games)).map(gameItem);

  const nestGames = accurate && api.lib.games.length > 0;
  const [hidden, setHidden] = useState(hiddenFolders); // collections left out of the Game column
  // like the console, the games are inside the Memory Stick, and so are the folders (Steam's collections), before them
  const colItems = (): XItem[] => !s.xmb.collectionFolders ? [] : api.lib.collections.filter((c) => !nestGames || !hidden.includes(c.id)).map((c) => ({ key: `col-${c.id}`, label: c.name, icon: "folder", p3t: "icon_savedata", ...(nestGames ? { slot: true, inFolder: c.games[0]?.art.landscape[0] ?? "", sub: `${c.games.length} game${c.games.length === 1 ? "" : "s"}` } : { sub: `${c.games.length} items` }), children: folderItems(c.games) }));
  const [twice, setTwice] = useState(showsTwice); // games of a folder also in the list below the folders
  const openFolders = !s.xmb.collectionFolders ? [] : api.lib.collections.filter((c) => !hidden.includes(c.id));
  const msItems = () => { const inside = twice ? null : new Set(openFolders.flatMap((c) => inCol(c.games).map((g) => g.appid))); return [...colItems(), ...ordered(inside ? msGames.filter((g) => !inside.has(g.appid)) : msGames).map(gameItem)]; };
  const [wall, setWall] = useState(libraryOrder), wallNow = useRef(wall); wallNow.current = wall;
  const sortLibrary = () => { playSound("select"); setChoice(sortPanels(() => wallNow.current, (order, turned) => { saveLibraryOrder(order, turned); setWall({ order, turned }); }, (c) => setChoice(c)).orders("Sort Games")); };
  useEffect(() => (library && wall.order === "installed" ? findDates(api.lib.byId.values(), () => setDated((n) => n + 1)) : undefined), [library, wall.order, api.lib]);
  return { gameItem, order, turned, dated, arrived, ordered, sorted, orderChoice, directionChoice, remote, setRemote, onStick, nestGames, hidden, setHidden, colItems, twice, setTwice, openFolders, msItems, wall, sortLibrary };
}
