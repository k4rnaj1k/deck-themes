// What changes under a row while one looks at it: a download's progress, the time of the track.
import { downloadLine, type Downloads } from "../../../downloads";
import { fmtClock, type PlayerState } from "../../../musicPlayer";
import { partnerLine, type Fetched } from "../partners";
import type { XItem } from "./types";

export interface RowStateInput {
  downloads: Downloads;
  theirs: Fetched[];
  player: PlayerState;
  behind: number[];
}

export function rowState({ downloads, theirs, player, behind }: RowStateInput) {
  // live state under a row: a download's progress, the playing track's time
  const fetching = downloads.running || theirs.some((d) => d.state === "active");
  const dlOf = (it: XItem) => {
    const id = it.dl ?? it.game?.appid;
    const d = id != null ? downloads.byApp.get(id) : undefined;
    return d && (it.dl != null || !d.completed) ? d : undefined;
  };
  const theirOf = (it: XItem) => (it.fetched ? theirs.find((d) => d.key === it.fetched) : undefined);
  const liveSub = (it: XItem): string | undefined => {
    if (it.fetched) { const d = theirOf(it); return d ? partnerLine(d) : it.sub; }
    const d = dlOf(it);
    if (d) return downloadLine(d);
    if (it.key === "dl") {
      const n = downloads.items.filter((x) => !x.completed && !x.update && !x.scheduled && !x.failed).length + theirs.filter((x) => x.state === "active" || x.state === "waiting").length, bad = downloads.items.filter((x) => x.failed).length + theirs.filter((x) => x.state === "failed").length, u = downloads.items.filter((x) => (x.update || x.scheduled) && !x.failed).length + behind.length;
      return [bad ? `${bad} stopped` : "", n ? `${n} in the queue${fetching ? " · downloading" : ""}` : "", u ? `${u} update${u === 1 ? "" : "s"} available` : ""].filter(Boolean).join(" · ") || "Nothing is downloading";
    }
    if (it.track && player.album?.id === it.track.album && player.index === it.track.index)
      return player.error || `${player.playing ? "▶" : "❚❚"} ${fmtClock(player.time)}${player.duration ? " / " + fmtClock(player.duration) : ""}${player.shuffle ? "  ⤨" : ""}${player.repeat === "all" ? "  ↻" : player.repeat === "one" ? "  ↻1" : ""}${player.crossfade ? `  ⇌${player.crossfade}s` : ""}`;
    return it.sub;
  };
  return { dlOf, theirOf, liveSub };
}
