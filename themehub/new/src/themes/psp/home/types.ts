// What the columns are made of.
import type { useGameBackgroundPicker } from "../../../gameBackgrounds";
import type { Friend } from "../../../activity";
import { IconName } from "../../../common";
import { Game } from "../../../library";
import { LocalVideo, Shot } from "../../../media";
import { XmbVisual } from "../../../skins";
import { PspChoice } from "../menus";

export interface XItem {
  key: string;
  label: string;
  sub?: string;
  icon?: IconName;
  p3t?: string; // icon id inside a .p3t theme
  visual?: XmbVisual; // theme-supplied state picture (loading…), only when the theme has one
  game?: Game;
  image?: string; // picture icon (screenshots)
  shot?: Shot; // the screenshot behind the row

  photo?: string; // PSP look: a picture in the Photo column, shown as the console's thumbnail (its file format)
  slot?: boolean; // PSP look: a folder among the games, in a game picture's place
  inFolder?: string; // PSP look: the picture shown inside a folder's icon
  num?: number; // PSP look: a track's number in its album
  format?: string; // file format badge under the line
  set?: boolean; // PSP look: a single setting (wrench icon, its value on the right)
  value?: () => string;
  help?: string;
  choice?: () => PspChoice; // …whose values open in the panel on the right
  trailer?: boolean; // Video category: plays the game's trailer
  video?: LocalVideo; // Video category: a video stored on the Deck
  children?: () => XItem[];
  action?: () => void;
  pic?: Game; // PSP look: a game's picture on a row that is not the game itself (a download)
  pics?: string[]; // …of a game Steam does not know: the first address that loads
  fetched?: string; // PSP look: a download of another plugin (its key)
  friend?: Friend; // PSP look: one of your Steam friends
  dl?: number; // an app in Steam's download queue: its live progress is shown under the name
  track?: { album: string; index: number }; // a music track (shows its play state live)
}
export interface XCat {
  key: string;
  label: string;
  icon: IconName;
  p3t: string;
  items: XItem[];
  start?: number;
}

export type GameBackgroundPicker = ReturnType<typeof useGameBackgroundPicker>;
