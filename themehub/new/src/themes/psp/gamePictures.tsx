// A game's icon and background in the menu.
import { memo, ReactNode, useRef } from "react";
import { GameArt, GameHero, useHome } from "../../common";
import { DownloadBar } from "../../downloadUi";
import type { Game } from "../../library";
import { artworkMode, artworkThemeKey, useSquareArtwork } from "../../squareArtwork";
import { SmartArt, useFocus, usePspArt, usePspHero } from "./art";

const uniqueFirst = (u: string, l: string[]) => [u, ...l.filter((x) => x !== u)];

/** A game's picture in the PSP's icon shape; the theme's per-game artwork settings keep working. */
export const PspGameIcon = memo(function PspGameIcon({ g, plain }: { g: Game; plain?: boolean }) { // drawn once: a step of the list only moves it
  const mode = artworkMode(useHome().settings), custom = useSquareArtwork(artworkThemeKey(useHome().settings), g.appid), art = usePspArt(g, true, false);
  if (mode !== "auto" || custom) return <GameArt g={g} kind="landscape" style={{ width: "100%", height: "100%", position: "relative" }} />;
  return <><SmartArt srcs={art.icon} ratio={1.8} fallback={<GameArt g={{ ...g, art: { ...g.art, landscape: [], portrait: [] } }} kind="landscape" style={{ width: "100%", height: "100%", position: "relative" }} />} />{!plain && <DownloadBar appid={g.appid} />}</>;
});
/** The game's background, moved sideways so that its characters are on the screen, with what lies on it; nothing before the picture is there. */
export function PspHero({ g, ratio, children }: { g: Game; ratio: number; children: (game: Game) => ReactNode }) {
  const art = usePspArt(g), game = art.game ?? g, { url } = usePspHero(art, true), at = useFocus(url, ratio);
  const first = useRef(url); first.current ??= url; // the picture that came first stays: a second address of the same one must not blink
  if (!first.current) return null;
  return <div className="dht-xmb-game-backdrop" style={{ position: "absolute", inset: 0, animation: "dhtPic1 300ms ease-out both" }}>
    <div style={{ position: "absolute", inset: 0, ["--dht-hero-position" as any]: at }}><GameHero g={{ ...game, art: { ...game.art, hero: uniqueFirst(first.current, game.art.hero) } }} theme="psp" /></div>{children(game)}
  </div>;
}
