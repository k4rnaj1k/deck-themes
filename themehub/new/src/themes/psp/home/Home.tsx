// The PSP's menu: the columns, what is selected, what each button does, and the pages over it.
import { CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Friend } from "../../../activity";
import { rgb } from "../../../color";
import { GameHero, Icon, Img, MenuView, useHome, useMenu, useRemembered } from "../../../common";
import { useReportFocus } from "../../../focus";
import { GameBackgroundLayer, useGameBackground, useGameBackgroundPicker } from "../../../gameBackgrounds";
import { gameChoice } from "../../../gameFilters";
import { t as localText } from "../../../i18n";
import { clamp, Stage, ThemeRoot, useStage } from "../../../input";
import { Game } from "../../../library";
import { LocalVideo, Shot, useScreenshots, useVideos } from "../../../media";
import { useMusic, usePlayer } from "../../../musicPlayer";
import { useClock } from "../../../steam";
import { CatSkinIcon, glowSize, ThemeFontStyle, themeTextCss, useShadowPic, wideLabel } from "../../Xmb";
import { HudArt, XmbBusy, XmbInfoBar, XmbMusicScreen } from "../../XmbHud";
import { wantAll } from "../art";
import { PspDeletePage } from "../delete";
import { PspBatteryPage, PspInfoPage, PspQuestionPage, PspTextDialog } from "../dialogs";
import { PspDownloadPage, PspPartnerDownloadPage } from "../download";
import { PSP_FONT_CSS } from "../font";
import { friendItems, friendPicture, friendRows, useFriendNews } from "../friends";
import { PspGameIcon, PspHero } from "../gamePictures";
import { gridKeySet, setGrid, setGridKey, tryKey, validKey } from "../grid";
import { PspInstallPage } from "../install";
import { JumpLetter, keepLibraryOpen, libraryOpen, PspLibrary, startLibrary } from "../library";
import { taken, useInstalledNow, useLife, useSteadyLibrary } from "../life";
import { PspChoice, PspChoicePanel, PspOptionsMenu } from "../menus";
import { PspMusicScreen } from "../music";
import { noteDeleted } from "../order";
import { isListed } from "../partners";
import { PspPhotoViewer } from "../photo";
import { Level, openAgain, placeNow, rowIn, savePlace } from "../place";
import { loadTrophies, PspProfile } from "../profile";
import { PspPublishPage } from "../publish";
import { isComplete, readyLabel } from "../ready";
import { InfoPage } from "../settingsMenu";
import { PspStore } from "../store";
import { PspOptionsHint } from "../ui";
import { PspVideoPlayer } from "../video";
import { PspVolume } from "../volume";
import { PspBackground } from "./background";
import { PspIcon } from "./icons";
import { PSP_MOVE } from "./layout";
import { PspStatus } from "./status";
import type { XItem } from "./types";
import { useLook } from "./useLook";
import { useDownloadsNow } from "./useDownloadsNow";
import { useGames } from "./useGames";
import { useDownloadRows } from "./useDownloadRows";
import { useColumns } from "./useColumns";
import { usePreviews } from "./usePreviews";
import { useNews } from "./useNews";
import { actions } from "./actions";
import { itemsToShow } from "./itemsToShow";
import { useDeckButtons } from "./useDeckButtons";
import { optionMenus } from "./optionMenus";
import { useButtons } from "./useButtons";
import { usePositions } from "./usePositions";
import { rowState } from "./rowState";
import { rowPictures } from "./rowPictures";
import { usePanelMotion } from "./usePanelMotion";
import { useColumnMotion } from "./useColumnMotion";
import { rowText } from "./rowText";
import { useCategoryWords } from "./useCategoryWords";
import { rowList } from "./rowList";

// ───────────── main ─────────────
export function PspHome() {
  const home = useHome(), [steady, lookAgain] = useInstalledNow(useSteadyLibrary(home.lib), gameChoice(home.settings, "home").source === "installed"), api = useMemo(() => (home.lib === steady ? home : { ...home, lib: steady }), [home, steady]);
  useLife();
  const s = api.settings;
  const { W, H } = useStage();
  const now = useClock(15000);
  const { accurate, fit, stockLook, L, fx, rawSkin, skin, vis, skinIcon, colorIdx, setTryColor, month, palette, glassTint, nat } = useLook({ s, W, H, now });
  const menu = useMenu();
  const mark = useRef<HTMLElement>(null); // the menu's own element: from it the page and its window are found
  const shots = useScreenshots();
  // Verified external stock icons take priority when no imported skin supplies one.
  // Existing vector recreations and drawn glyphs remain the fallback.
  const vids = useVideos();
  const music = useMusic();
  const player = usePlayer();
  const musicOpen = player.open && !!player.album;
  const { downloads, partners, theirs, theirsRef, partnerRows, downloadsRef } = useDownloadsNow({ stockLook });
  const [writing, setWriting] = useState(false), [gridRev, setGridRev] = useState(0); // the SteamGridDB key
  const [storeOpen, setStoreOpen] = useState(false);
  const [profile, setProfile] = useState<boolean | Game>(false); // …or one game's trophies
  const [choice, setChoice] = useState<PspChoice | null>(null);
  const [infoPage, setInfoPage] = useState<InfoPage | null>(null);
  const showFriend = (f: Friend) => setInfoPage({ square: true, image: friendPicture(f) && <img src={friendPicture(f)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />, rows: friendRows(f) });
  const [, setCountryRev] = useState(0), countryAsked = useRef(false);
  const [cacheRun, setCacheRun] = useState(0); // the job that fetches trailers ahead starts anew with other settings
  const [playing, setPlaying] = useState<{ list: LocalVideo[]; index: number } | null>(null);
  const [viewer, setViewer] = useState<{ list: Shot[]; index: number; play?: boolean } | null>(null);
  const [publishing, setPublishing] = useState<{ shot: Shot; name: string } | null>(null);
  // every game, on a page of its own; it is open again when one comes back from a game or from Steam's own pages
  const [library, setLibraryNow] = useState(() => stockLook && libraryOpen()), libraryInput = useRef<((b: string) => void) | null>(null);
  const setLibrary = (on: boolean) => { if (on) startLibrary(); keepLibraryOpen(on); setLibraryNow(on); };
  const { gameItem, order, turned, dated, arrived, ordered, sorted, orderChoice, directionChoice, remote, setRemote, onStick, nestGames, hidden, setHidden, colItems, twice, setTwice, openFolders, msItems, wall, sortLibrary } = useGames({ api, s, accurate, stockLook, downloadsRef, setChoice, library });

  // Steam's downloads: the running one, the queue, then games with an update that is not queued; ✕ opens the console's download page
  const [incoming, setIncoming] = useState<Game | null>(null); // the game being installed
  const { download, setDownload, their, setTheir, appName, behind, downloadMenu, downloadItems, setInfoMsg, infoMsg } = useDownloadRows({ api, stockLook, menu, downloads, theirsRef, downloadsRef });
  const { cats, gameCat } = useColumns({ api, s, stockLook, shots, vids, partners, partnerRows, music, player, skin, colorIdx, setTryColor, gameItem, order, turned, arrived, sorted, orderChoice, directionChoice, setWriting, setGridRev, gridRev, remote, onStick, nestGames, setStoreOpen, setProfile, hidden, setInfoPage, showFriend, countryAsked, setCountryRev, setCacheRun, setPlaying, setViewer, colItems, msItems, setLibrary, downloadItems });
  const [catIdx, setCatIdx] = useRemembered("psp-cat-v2", gameCat);
  const [sels, setSels] = useRemembered<Record<string, number>>("psp-sels", {});
  // coming back from a game or from Steam's own pages: the same folders are open, on the same row
  const back = useRef(accurate && placeNow()?.cat === cats[catIdx]?.key ? placeNow() : undefined);
  const reopen = () => openAgain(back.current!, cats[catIdx]?.items ?? []);
  const [stack, setStack] = useState<Level[]>(() => (back.current ? reopen().stack : []));
  // folders come and go in the open list too; the same row stays selected
  const shownFolders = `${s.xmb.collectionFolders}/${hidden.join()}/${order}/${turned}/${remote}/${twice}`, drawnFolders = useRef({ as: shownFolders, lib: api.lib, dated });
  useLayoutEffect(() => {
    const was = drawnFolders.current;
    if (was.as === shownFolders && was.lib === api.lib && was.dated === dated) return;
    drawnFolders.current = { as: shownFolders, lib: api.lib, dated };
    setStack((st) => {
      const same = (l: (typeof st)[number], list: XItem[]) => { const at = list.findIndex((x) => x.key === l.items[l.sel]?.key); return { ...l, items: list, sel: at < 0 ? clamp(l.sel, 0, Math.max(0, list.length - 1)) : at }; };
      // each list as the row that opened it would open it now; one that nothing opens any more keeps its games
      const out: typeof st = [];
      st.forEach((l, i) => {
        const games = l.items.length && l.items.every((x) => x.game && !x.trailer);
        const row = (i ? out[i - 1].items : cats[catIdx]?.items)?.find((x) => x.key === l.key);
        out.push(!i && l.key === "ms" ? same(l, msItems()) : !games ? l : same(l, row?.children?.() ?? ordered(l.items.map((x) => api.lib.byId.get(x.game!.appid) ?? x.game!)).map(gameItem)));
      });
      return out;
    });
  }, [shownFolders, api.lib, dated]);

  // downloads come, move up and go while their list is open; the same one stays selected
  const queueNow = [...downloads.items.filter((d) => !d.completed).map((d) => `${d.appid}${d.update ? "u" : ""}`), "+", ...behind, "+", ...theirs.filter(isListed).map((d) => d.key + (d.images?.[0] ?? ""))].join(), drawnQueue = useRef(queueNow);
  useLayoutEffect(() => {
    if (drawnQueue.current === queueNow) return;
    drawnQueue.current = queueNow;
    setStack((st) => st.map((l) => { if (l.key !== "dl") return l; const list = downloadItems(), at = list.findIndex((x) => x.key === l.items[l.sel]?.key); return { ...l, items: list, sel: at < 0 ? clamp(l.sel, 0, list.length - 1) : at }; }));
  }, [queueNow]);

  // what was not read yet a moment ago (pictures, videos, downloads) is opened as soon as it is there, unless one has moved on
  useEffect(() => { if (!back.current) return; const { stack: again, whole } = reopen(); if (whole) back.current = undefined; setStack(again); }, [cats, queueNow]);
  useEffect(() => { if (accurate && !back.current && cats[catIdx]) savePlace(cats[catIdx].key, stack); }, [accurate, catIdx, stack]);
  useEffect(() => {
    const doc = mark.current?.ownerDocument, moved = () => { back.current = undefined; };
    doc?.addEventListener("pointerdown", moved, true);
    return () => doc?.removeEventListener("pointerdown", moved, true);
  }, []);

  const openList = stockLook ? stack[stack.length - 1]?.key : undefined;
  useEffect(() => { if (openList) { const games = stack[stack.length - 1].items.flatMap((x) => x.game ?? []); wantAll(openList === "ms" ? games : games.slice(0, 120)); } }, [openList]); // (a whole library: the rest when one gets there)

  const cat = cats[clamp(catIdx, 0, cats.length - 1)];
  // friends come and go while their list is open; the same one stays selected
  const friends = useFriendNews(openList === "friends");
  useEffect(() => { if (friends) setStack((st) => st.map((l) => { if (l.key !== "friends") return l; const list = friendItems(showFriend), at = list.findIndex((x) => x.key === l.items[l.sel]?.key); return { ...l, items: list, sel: at < 0 ? clamp(l.sel, 0, Math.max(0, list.length - 1)) : at }; })); }, [friends]);
  /** From the profile. */
  const openFriends = () => {
    const i = cats.findIndex((c) => c.key === "psn"), at = cats[i]?.items.findIndex((x) => x.key === "friends") ?? -1;
    if (at < 0) return;
    setCatIdx(i); setSels((m) => ({ ...m, psn: at })); { const items = friendItems(showFriend); setStack([{ key: "friends", label: "Friends", items, sel: accurate ? rowIn("psn", [], "friends", "Friends", items) : 0 }]); }
  };
  const inFolder = stack.length > 0;
  useEffect(() => { if (!stockLook || cat.key !== "psn") return; const t = setTimeout(() => loadTrophies(api.lib), 600); return () => clearTimeout(t); }, [stockLook, cat.key, api.lib]); // ready when the profile is opened
  const items = inFolder ? stack[stack.length - 1].items : cat.items;
  const selRaw = inFolder ? stack[stack.length - 1].sel : sels[cat.key] ?? cat.start ?? 0;
  const sel = clamp(selRaw, 0, Math.max(0, items.length - 1));
  const cur = items[sel];
  const gameBackgroundPicker=useGameBackgroundPicker(s,"psp");
  const assignedBackground=useGameBackground(s,"psp",cur?.game);
  const [failedBackground,setFailedBackground]=useState("");
  const customBackground=assignedBackground && failedBackground!==assignedBackground.url ? assignedBackground : null;
  useReportFocus(cur?.game);
  const { previewKey, backdrop, pressed, shown, nameless } = usePreviews({ api, s, stockLook, mark, downloads, theirsRef, cacheRun, items, sel, cur, gameBackgroundPicker, customBackground });
  useNews({ stockLook, downloads, theirs, partners, incoming, download, their, appName, setInfoMsg, infoMsg });

  const setSel = (i: number) => {
    if (inFolder) setStack((st) => [...st.slice(0, -1), { ...st[st.length - 1], sel: i }]);
    else setSels((m) => ({ ...m, [cat.key]: i }));
  };

  const [doomed, setDoomed] = useState<Game | null>(null); // the game whose deletion is asked about
  const { sectionSound, backSound, install, ready, play, watchTrailer, activate, gameInfo } = actions({ api, accurate, stockLook, downloadsRef, skin, setChoice, setInfoPage, setPlaying, setIncoming, setDownload, setInfoMsg, setStack, cat });
  const { gameHome, chooseItems } = itemsToShow({ api, orderChoice, setRemote, nestGames, setChoice, setHidden, setTwice, openFolders, stack, cat, inFolder });
  /** One of the full-screen pages is open, or the library: nothing goes on behind it. */
  const pageOpen = !!(infoPage || publishing || doomed || incoming || playing || viewer || profile || storeOpen || musicOpen), covered = pageOpen || library;
  useDeckButtons({ api, stockLook, menu, mark, nestGames, choice, library, sortLibrary, download, their, gameBackgroundPicker, shown, gameHome, chooseItems, pageOpen });
  const pageBackdrop = <PspBackground animate={s.animations} now={now} skin={skin} fx={fx} palette={palette} month={month} />;
  const { gameOptions, videoName, options } = optionMenus({ api, s, stockLook, menu, nat, setProfile, setInfoPage, showFriend, setViewer, setPublishing, downloadMenu, cat, items, cur, gameBackgroundPicker, install, ready, play, watchTrailer, setDoomed, gameInfo, gameHome, chooseItems });
  const { jumped, onInput } = useButtons({ stockLook, menu, order, arrived, library, libraryInput, cats, catIdx, setCatIdx, back, setStack, inFolder, items, sel, cur, gameBackgroundPicker, pressed, setSel, sectionSound, backSound, activate, options });
  const { catY, bar, words, wordK, itemK, barK, hang, itemX, big, bakedNames, typicalName, bigDim, native, thumbs, dlList, photoList, plainList, setList, deep, nest, colX, nearRows, lay, cell, airy, awaySize, yOf, lo, hi } = usePositions({ s, H, W, accurate, fit, stockLook, L, skin, skinIcon, nat, stack, cat, inFolder, items, sel });
  const { dlOf, theirOf, liveSub } = rowState({ downloads, theirs, player, behind });
  const art: HudArt | undefined = fx.visuals ? (rawSkin?.visuals as HudArt | undefined) : undefined;
  const label: CSSProperties = { fontFamily: "var(--dht-xmb-font, inherit)", color: "var(--dht-xmb-text, #fff)", textShadow: "var(--dht-xmb-text-shadow, none)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: W - itemX - 220 };

  // the theme's shadow picture under thumbnails (games, videos, pictures) instead of a drawn one
  const shadowPic = useShadowPic(vis("shadow"));
  // The console's focus glow: a soft white halo behind the selected row's icon or picture (never the category's), fading in and
  // out evenly, 0.6 s each way (measured on firmware 6.61).
  const glowOn = native && fx.glowItem > 0 && !(stockLook && (choice || menu.isOpen)); // (it rests while a panel is open)

  // How the list on screen came in: a category's list travels with its icon, the old one leaving on the other side; an opened
  // folder comes from the right and its parent from the left. (Kept in refs: they only describe the last change.)
  const move = native && s.animations ? PSP_MOVE : undefined;
  const { withShadow, pictureGlow, placed, renderIcon } = rowPictures({ s, stockLook, L, fx, vis, skinIcon, nat, previewKey, covered, bigDim, native, cell, shadowPic, glowOn, move });
  const { panelOpen, aside, shifted, closing, sideways, ghosts, hadPanel, dimmed } = usePanelMotion({ stockLook, menu, fx, nat, choice, cur, nest, move });
  const { columnKey, entered, lastColumn, leaving } = useColumnMotion({ L, nat, catIdx, stack, cat, move });
  const { nativeLabel } = rowText({ s, W, stockLook, L, fx, vis, palette, nat, choice, cat, nameless, thumbs, dlList, photoList, plainList, setList, nest, colX, nearRows, dlOf, theirOf, liveSub, art, label, move });
  const { wordsLoaded, wordH, catGap } = useCategoryWords({ s, L, fx, skin, skinIcon, cats });
  const { rows } = rowList({ s, H, W, L, fx, vis, skinIcon, nat, items, sel, setSel, activate, bar, itemK, barK, hang, itemX, big, bakedNames, typicalName, native, colX, lay, cell, airy, awaySize, yOf, lo, hi, dlOf, theirOf, liveSub, art, label, withShadow, pictureGlow, placed, renderIcon, move, nativeLabel });
  if (native) lastColumn.current = { key: columnKey, node: rows };

  return (
    <ThemeRoot onInput={onInput} hints={{ a: "Select", y: "Options", menu: "Options" }}>
      <Stage>
        <div style={{ position: "absolute", inset: 0, filter: fx.bgLevel !== 100 ? `brightness(${fx.bgLevel / 100})` : undefined }}>
          <PspBackground animate={s.animations && !storeOpen && !viewer && !playing && !incoming} now={now} skin={skin} fx={fx} palette={palette} month={month} />
        </div>
        {/* the selected game's own backdrop fades in after a moment, like PIC1 on the console. (Its key must differ from the install page's, which
            lies next to it for the same game: with the same one React lost it, and it stayed on the screen for good.) */}
        {backdrop && !infoPage && !publishing && !doomed && !profile && (stockLook ? (
          <PspHero key={`hero${backdrop.appid}`} g={backdrop} ratio={W / H}>{(game) =>
            <div className="dht-xmb-pic0" style={{ position: "absolute", left: 172 * nat, right: 12 * nat, top: 96 * nat, bottom: 14 * nat, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Img srcs={game.art.logo} fit="contain" style={{ width: "100%", height: "100%", maxWidth: 250 * nat, maxHeight: 110 * nat, objectFit: "contain", filter: `drop-shadow(0 ${nat}px ${2 * nat}px rgba(0,0,0,0.6))` }} fallback={null} />
            </div>}
          </PspHero>
        ) : (
          <div className="dht-xmb-game-backdrop" key={`hero${backdrop.appid}`} style={{ position: "absolute", inset: 0, animation: "dhtPic1 900ms ease-out both" }}>
            <GameHero g={backdrop} theme={"psp"} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.25) 60%, rgba(0,0,0,0.15))" }} />
          </div>
        ))}
        <GameBackgroundLayer media={infoPage || publishing || doomed ? null : customBackground} paused={api.busy||gameBackgroundPicker.isOpen} onFailure={()=>setFailedBackground(assignedBackground?.url??"")}/>
        <style>{"@keyframes dhtPspGlow { from { opacity: 0 } to { opacity: var(--dht-glow, 1) } } @keyframes dhtPic1 { from { opacity: 0 } to { opacity: 1 } } @keyframes dhtPspStrip { 0%,100% { opacity: 0 } 5%,80% { opacity: 1 } } @keyframes dhtFocusIn { from { opacity: 0; transform: translate(-50%,-50%) scale(.7) } to { opacity: calc(.6 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(1) } } @keyframes dhtFocusPulse { 0%,100% { opacity: calc(.45 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(.97) } 50% { opacity: calc(.7 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(1.03) } } .dht-xmb-focus { animation: dhtFocusIn 280ms cubic-bezier(.2,.8,.2,1) both, dhtFocusPulse 2.6s ease-in-out 280ms infinite; } @keyframes dhtFocusInCat { from { opacity: 0; transform: translate(-50%,-50%) scale(.7) } to { opacity: calc(1 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(1) } } @keyframes dhtFocusPulseCat { 0%,100% { opacity: calc(.78 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(.97) } 50% { opacity: calc(1 * var(--dht-glow, 1)); transform: translate(-50%,-50%) scale(1.04) } } .dht-xmb-focus { filter: brightness(max(1, var(--dht-glow, 1))); } .dht-xmb-focus--cat { animation: dhtFocusInCat 280ms cubic-bezier(.2,.8,.2,1) both, dhtFocusPulseCat 2.6s ease-in-out 280ms infinite; } .dht-xmb-focus.dht-xmb-nopulse { animation: dhtFocusIn 280ms cubic-bezier(.2,.8,.2,1) both; } .dht-xmb-focus--cat.dht-xmb-nopulse { animation: dhtFocusInCat 280ms cubic-bezier(.2,.8,.2,1) both; }"}</style>
        {fx.labels && skin?.text && <style>{themeTextCss(skin.text)}</style>}
        <style>{".dht-xmb-shadowed > div > div{box-shadow:none!important}"}</style>
        <i ref={mark} hidden />
        {stockLook && <style>{PSP_FONT_CSS}</style>}
        <ThemeFontStyle font={fx.font ? skin?.font ?? null : null} />
        
        {!(stockLook && (musicOpen || viewer || storeOpen || playing || profile)) && <div className="dht-xmb-statusbox" style={stockLook ? { opacity: panelOpen ? 0 : 1, transition: move && "opacity 130ms linear" } : undefined}><PspStatus now={now} h24={s.clock24} k={s.tvMode ? 1.08 : 1} battery={fx.visuals ? rawSkin?.status : null} clock={fx.labels ? rawSkin?.text?.clock : undefined} animate={s.animations} size={fit} px={stockLook ? 16.6 : undefined} strong={stockLook} /></div>}
        {dimmed && <style>{dimmed}</style>}

        {/* category bar */}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: (inFolder && !nest) || musicOpen || infoPage || publishing || doomed || profile || library ? 0 : 1, transition: `opacity 200ms${move ? `, transform ${move}` : ""}`, transform: aside, zIndex: bar ? 2 : stockLook && (shifted || (closing && sideways.current)) ? 1 : undefined, pointerEvents: bar || panelOpen ? "none" : undefined }}>
          {cats.map((c, i) => {
            const selected = i === catIdx;
            if (words) {
              // words along the bottom edge, one slot each (the container's x + gap × slot), the frame behind the selected word
              const WORDS: Record<string, string> = { Settings: "Setting", Network: "Net", "PlayStation Network": "PSN®" };
              const slot = ["settings", "extras", "photo", "music", "video", "game", "network", "psn"].indexOf(c.key);
              return (
                <div key={c.key} className="dht-xmb-cat" data-selected={selected} data-name={c.label} onClick={() => { setCatIdx(i); setStack([]); sectionSound(); }}
                  style={{ position: "absolute", left: W / 2 + (words.x + words.gap * (slot < 0 ? i : slot)) * wordK, top: H - 10 * wordK, width: words.w * wordK, height: words.h * wordK, transform: "translate(-50%,-50%)", display: "flex", alignItems: "center", justifyContent: "center", transition: "left 220ms ease-out" }}>
                  {selected && <img src={words.frame} alt="" data-icon-source="skin" data-dht-from-skin="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />}
                  <span style={{ position: "relative", fontFamily: "var(--dht-xmb-font, inherit)", color: "var(--dht-xmb-text, #fff)", fontSize: 13 * wordK, whiteSpace: "nowrap", textShadow: "0 1px 2px rgba(0,0,0,0.85)" }}>{WORDS[c.label] ?? c.label}</span>
                </div>
              );
            }
            // the console grows an icon as it reaches the selected place: one size, scaled with the slide
            const size = selected || native ? L.catIconSel : L.catIcon;
            const small = native && !selected ? L.catIcon / L.catIconSel : 1;
            const barred = !!bar && !!skinIcon(c.p3t);
            const x = bar ? W / 2 + (bar.dx ?? 0) * barK : (nest ? nest.cat : itemX) + (i - catIdx) * catGap + (lay.stock && i > catIdx ? 5 * nat : 0); // an opened folder pulls the whole row along
            if (native ? x < -L.catGap * 2 || x > W + L.catGap * 2 : x < -200 || x > W + 200) return null;
            return (
              <div
                key={c.key}
                className="dht-xmb-cat"
                data-selected={selected}
                data-name={c.label}
                onClick={()=>{setCatIdx(i);setStack([]);sectionSound();}}
                style={{
                  position: "absolute",
                  left: x,
                  top: barred ? H - (bar!.h * barK) / 2 + (bar!.dy ?? 0) * barK : catY,
                  transform: barred && bar!.tilt ? `translate(-50%,-50%) rotate(${bar!.tilt}deg)` : "translate(-50%,-50%)",
                  transition: native ? move && `left ${move}, opacity ${move}` : "left 220ms ease-out",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  // a turned bar is drawn over the item rows (the rows run on under its blue band and vanish there, as on the console)
                  // …and on the plain console look, the rows pass behind the category icons
                  zIndex: barred && bar!.tilt ? 3 : stockLook && !musicOpen ? 1 : undefined,
                  opacity: bar ? (selected || bar.row ? 1 : 0) : selected ? 1 : nest ? 0 : fx.catLevel / 100,
                  pointerEvents: bar ? (!selected && !bar.row ? "none" : "auto") : nest && !selected ? "none" : undefined,
                }}
              >
                <div style={{ position: "relative", ...(native ? { transform: `scale(${small})`, transition: move && `transform ${move}` } : {}), filter: selected && !vis("focus") && !lay.stock ? "drop-shadow(0 0 12px rgba(255,255,255,0.8))" : "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}>
                  {selected && !bar && vis("focus") && fx.glowCat > 0 && <img src={vis("focus")} alt="" className={`dht-xmb-focus dht-xmb-focus--cat${fx.glowPulse ? "" : " dht-xmb-nopulse"}`} style={{ position: "absolute", left: "50%", top: "50%", width: size * 2.4 * glowSize(fx.glowCat), height: size * 2.4 * glowSize(fx.glowCat), ["--dht-glow" as any]: fx.glowCat / 100, transform: "translate(-50%,-50%)", objectFit: "contain", pointerEvents: "none", zIndex: -1 }} />}
                  {barred ? <div style={{ height: bar!.h * barK, display: "flex", alignItems: "center", position: "relative" }}><img src={skinIcon(c.p3t)!} alt="" data-icon-source="skin" data-dht-from-skin="" className="dht-xmb-cat-bar" style={{ width: "auto", height: "auto", display: "block", maxWidth: "none", imageRendering: "auto", zoom: barK }} />
                    {/* a row of single icons has no pointer in its pictures: a small ▼ over the selected icon, in the icon's colour (the real consoles show it) */}
                    {selected && bar!.row && bar!.marks?.[c.p3t] && <div className="dht-xmb-cat-mark" style={{ position: "absolute", left: `calc(50% + ${bar!.marks[c.p3t].x * barK - 5.5 * barK}px)`, top: (bar!.marks[c.p3t].y - 10) * barK, width: 11 * barK, height: 7 * barK, background: bar!.marks[c.p3t].c, clipPath: "polygon(0 0, 100% 0, 50% 100%)", pointerEvents: "none" }} />}
                  </div> : skinIcon(c.p3t) ? <CatSkinIcon src={skinIcon(c.p3t)!} size={size} wordH={wordH * (selected || native ? 1 : L.catIcon / L.catIconSel)} onReady={wordsLoaded} fallback={<PspIcon category name={c.icon} size={size*1.12}/>}/> : <PspIcon category name={c.icon} size={size*1.12} px={stockLook ? nat * size / L.catIconSel : undefined}/>}
                </div>
                <div style={{ position: "absolute", display: bar || (skinIcon(c.p3t) && wideLabel(skinIcon(c.p3t)!)) ? "none" : undefined, top: lay.stock ? (size * 1.12) / 2 + 21 * nat : (skinIcon(c.p3t) ? size * 1.3 : size * 1.12) + L.labelGap, fontFamily: "var(--dht-xmb-font, inherit)", color: "var(--dht-xmb-text, #fff)", fontSize: accurate ? L.font * 0.76 : L.font - 4, ...(move ? { transition: `opacity ${move}` } : {}), opacity: selected && !(nest && thumbs) ? 1 : 0, whiteSpace: "nowrap", textShadow: "var(--dht-xmb-text-shadow, 0 1px 4px rgba(0,0,0,0.5))" }}>{c.label}</div>
              </div>
            );
          })}
        </div>

        {/* the PSP's music player takes the place of the menus while it is open */}
        <div style={{ position: "absolute", inset: 0, opacity: musicOpen || infoPage || publishing || doomed || profile || library ? 0 : 1, transition: `opacity 200ms${move ? `, transform ${move}` : ""}`, transform: aside, pointerEvents: musicOpen || infoPage || publishing || doomed || profile ? "none" : undefined }}>
        {/* folder breadcrumb */}
        {nest && (() => {
          // the level the folder was opened from: its icons, the opened one lit, and the ◀ that leads back
          const up = stack.length > 1 ? stack[stack.length - 2] : { items: cat.items, sel: clamp(sels[cat.key] ?? cat.start ?? 0, 0, Math.max(0, cat.items.length - 1)) };
          const y0 = catY + L.selGapBelow;
          return (
            <div className="dht-xmb-parents" style={{ position: "absolute", inset: 0, pointerEvents: "none", ["--dht-dx" as any]: `${itemX - nest.parent}px`, animation: move && `dhtPspIn ${move}` }}>
              {up.items.map((it, i) => {
                const d = i - up.sel;
                if (d < -1 || d > 3) return null;
                return (
                  <div key={it.key} className="dht-xmb-parent" data-name={it.label} data-open={d === 0} onClick={() => { setStack((st) => st.slice(0, -1)); backSound(); }}
                    style={{ position: "absolute", left: nest.parent - cell(it, true)[0] / 2, top: (d < 0 ? catY - 60 * nat : y0 + d * L.gap) - cell(it, true)[1] / 2, width: cell(it, true)[0], height: cell(it, true)[1], opacity: d === 0 ? 1 : 0.35, pointerEvents: "auto" }}>
                    {placed(it, false, renderIcon(it, false))}
                  </div>
                );
              })}
              <div style={{ position: "absolute", left: nest.arrow - 2.5 * nat, top: y0 - 3.5 * nat, width: 5 * nat, height: 7 * nat, background: "#fff", clipPath: "polygon(100% 0, 100% 100%, 0 50%)" }} />
              {deep && stockLook && !thumbs && <div style={{ position: "absolute", left: 5 * nat, top: y0 - 3.5 * nat, width: 5 * nat, height: 7 * nat, background: "#fff", clipPath: "polygon(100% 0, 100% 100%, 0 50%)" }} />}
            </div>
          );
        })()}
        {inFolder && !nest && (
          <div style={{ position: "absolute", left: itemX - 150, top: catY - 22, display: "flex", alignItems: "center", gap: 14, color: "#fff", fontSize: L.font - 2, opacity: 0.9 }}>
            <Icon name="folder" size={L.catIcon - 10} color="#fff" />
            <span style={{ textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>{stack.map((f) => f.label).join(" › ")}</span>
          </div>
        )}

        {/* item column (a turned bar turns its list with it, about the selected row) */}
        {native && <style>{"@keyframes dhtPspIn{from{opacity:0;transform:translateX(var(--dht-dx,0))}}@keyframes dhtPspOut{to{opacity:0;transform:translateX(var(--dht-dx,0))}}"}</style>}
        <div key={native ? columnKey : undefined} style={{ position: "absolute", inset: 0, ["--dht-dx" as any]: `${entered.current.dx}px`, animation: move && entered.current.dx ? `dhtPspIn ${move}` : undefined, transform: hang && bar?.tilt ? `rotate(${bar.tilt}deg)` : undefined, transformOrigin: hang ? `${hang.x}px ${hang.y}px` : undefined }}>
        {rows}
        </div>
        {leaving.current && <div key={leaving.current.key} className="dht-xmb-leaving" aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", ["--dht-dx" as any]: `${leaving.current.dx}px`, animation: `dhtPspOut ${PSP_MOVE} both` }}>{leaving.current.node}</div>}
        {items.length === 0 && (
          <div style={{ position: "absolute", left: itemX - 40, top: catY + L.selGapBelow - 14, color: "#fff", opacity: 0.7, fontSize: L.font }}>{localText("noItems")}</div>
        )}
        </div>

        {stockLook && <PspVolume u={nat} W={W} H={H} />}
        <XmbInfoBar W={W} H={H} message={infoMsg} art={art} text={fx.labels ? rawSkin?.text?.info : undefined} />
        
        {(downloads.running || theirs.some((d) => d.state === "active" && !d.elsewhere)) && <XmbBusy W={W} H={H} art={art} />}
        {(stockLook ? <PspMusicScreen W={W} H={H} u={nat} badge={rgb(palette.grid[1])} /> : <XmbMusicScreen W={W} H={H} art={art} />)}
        {stockLook && !musicOpen && !viewer && !storeOpen && !playing && !infoPage && !publishing && !doomed && !profile && !library && <PspOptionsHint key={`${columnKey}/${sel}`} u={nat} on={!!cur?.game || !!cur?.track || !!cur?.shot || !!cur?.video} away={menu.isOpen || !!choice} />}
        {jumped && !panelOpen && !covered && <JumpLetter key={jumped.n} label={jumped.now} u={nat} H={H} fade={s.animations} />}
        {library && <PspLibrary lib={api.lib} times={arrived} {...wall} W={W} H={H} u={nat} hide={!!(infoPage || publishing || doomed || profile || viewer || playing || musicOpen)} input={libraryInput} label={(g) => readyLabel(ready(g))} onStart={(g) => activate(gameItem(g))} onOptions={gameOptions} onSort={sortLibrary} onClose={() => setLibrary(false)} />}
        {profile && <PspProfile only={typeof profile === "object" ? profile : undefined} user={api.user} lib={api.lib} W={W} H={H} u={nat} onClose={() => setProfile(false)} onFriends={openFriends} choose={setChoice} />}
        {storeOpen && <PspStore W={W} H={H} lib={api.lib} onClose={() => setStoreOpen(false)} onLaunch={play} />}
        {writing && <PspTextDialog title="Enter your SteamGridDB API key." help="Free at steamgriddb.com: Preferences, API. It stays on this device." value="" u={nat} W={W} H={H} onClose={() => { setWriting(false); setGridRev((n) => n + 1); if (!gridKeySet()) setGrid(false); }} save={async (v) => {
          if (!validKey(v)) return "A key has 32 characters: digits and the letters a to f.";
          setGridKey(v); const r = await tryKey();
          if (r === "refused") { setGridKey(""); return "SteamGridDB did not accept this key."; }
          setGrid(true);
          return undefined;
        }} />}
        {their && <PspPartnerDownloadPage key={their.key} d={theirs.find((d) => d.key === their.key)} name={their.name} u={nat} H={H} onClose={() => setTheir(null)} />}
        {download && <PspDownloadPage {...download} first={api.lib.byId.has(download.appid) && !isComplete(ready(api.lib.byId.get(download.appid)!))} u={nat} H={H} onClose={() => setDownload(null)} />}
        {choice && <PspChoicePanel key={choice.title ?? ""} {...choice} tint={glassTint} u={nat} W={W} H={H} mid={catY + L.selGapBelow} ghosts={ghosts} still={hadPanel.current} onClose={() => setChoice(null)} />}
        {doomed && <PspDeletePage g={doomed} icon={<PspGameIcon g={doomed} plain />} when={arrived?.[doomed.appid]} u={nat} W={W} H={H} onDone={() => { noteDeleted(doomed.appid); if (doomed.shortcut) taken.add(doomed.appid); lookAgain(); }} onClose={() => setDoomed(null)} />}
        {incoming && <PspInstallPage key={`install${incoming.appid}`} g={incoming} icon={<PspGameIcon g={incoming} plain />} backdrop={pageBackdrop} u={nat} W={W} H={H} onClose={() => setIncoming(null)} onSteam={() => { const g = incoming; setIncoming(null); api.launch({ ...g, installed: false }); }} />}
        {infoPage && (infoPage.question ? <PspQuestionPage {...infoPage.question} u={nat} W={W} H={H} onClose={() => setInfoPage(null)} /> : infoPage.battery ? <PspBatteryPage u={nat} W={W} H={H} onClose={() => setInfoPage(null)} /> : <PspInfoPage image={infoPage.image} square={infoPage.square} rows={infoPage.rows} u={nat} W={W} H={H} onClose={() => setInfoPage(null)} />)}
        {playing && <PspVideoPlayer {...playing} nameOf={videoName} tint={glassTint} backdrop={pageBackdrop} W={W} H={H} u={nat} onClose={(i) => { setSel(clamp(sel + i - playing.index, 0, items.length - 1)); setPlaying(null); }} />}
        {publishing && <PspPublishPage {...publishing} u={nat} W={W} H={H} onClose={() => setPublishing(null)} />}
        {viewer && <PspPhotoViewer {...viewer} tint={glassTint} W={W} H={H} u={nat} onClose={(i) => { setViewer(null); setSel(clamp(sel + i - viewer.index, 0, items.length - 1)); }} />}
        <MenuView menu={menu} wrapPanel={stockLook && !menu.stack[menu.stack.length - 1]?.settingsMenu ? () => <PspOptionsMenu menu={menu} tint={glassTint} u={nat} W={W} H={H} mid={catY + L.selGapBelow} ghosts={ghosts} still={hadPanel.current} /> : undefined} variant="psp" art={fx.visuals ? { panel: rawSkin?.visuals?.optionMenu, focus: rawSkin?.visuals?.menuFocus } : undefined} />
        {stockLook && <div ref={ghosts} aria-hidden style={{ position: "absolute", inset: 0, zIndex: 46, overflow: "hidden", pointerEvents: "none" }} />}
        {gameBackgroundPicker.view}
      </Stage>
    </ThemeRoot>
  );
}
