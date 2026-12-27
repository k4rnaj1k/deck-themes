// The Photo, Video and Music columns: a Memory Stick with folders and files, as on the console.
import type { IconName } from "../../common";
import type { LocalVideo, Shot } from "../../media";
import type { MusicAlbum } from "../../musicPlayer";
import type { XItem } from "./home/types";
import { dateTime, videoTime } from "./time";

const nameOf = (url: string) => { try { return decodeURIComponent(url.split(/[?#]/)[0].split("/").pop() ?? "").replace(/\.\w+$/, ""); } catch { return ""; } };
export const shotName = (sh: Shot, i: number) => (sh.url.startsWith("data:") ? "" : nameOf(sh.url)) || `Screenshot ${i + 1}`;
/** Steam's screenshots: all of them, then a folder for each game. (null: not known yet) */
export function photoCard(shots: Shot[] | null, gameName: (appid: number) => string | undefined, view: (list: Shot[], i: number) => void): XItem {
  const formatOf = (url: string) => { const e = /\.(\w{3,4})(?:[?#]|$)/.exec(url)?.[1]?.toUpperCase() ?? "JPG"; return e === "JPEG" ? "JPG" : e; };
  const pictures = (list: Shot[]): XItem[] => list.map((sh, i) => ({ key: sh.url, label: shotName(sh, i), shot: sh, sub: sh.created ? dateTime(sh.created) : undefined, image: sh.url, photo: sh.url, format: sh.url.startsWith("data:") ? "JPG" : formatOf(sh.url), icon: "photo" as IconName, action: () => view(list, i) }));
  const images = (n: number) => `${n} Image${n === 1 ? "" : "s"}`;
  const folders = new Map<number, Shot[]>();
  (shots ?? []).forEach((sh) => { const l = folders.get(sh.appid); if (l) l.push(sh); else folders.set(sh.appid, [sh]); });
  return { key: "ph-ms", label: "Memory Stick™", icon: "card", p3t: "icon_ms", sub: shots ? images(shots.length) : "Please wait...", children: shots ? () => [
    ...(shots.length ? [{ key: "ph-all", label: "All Screenshots", icon: "folder" as IconName, inFolder: shots[0].url, sub: images(shots.length), children: () => pictures(shots) }] : [{ key: "ph-none", label: "There are no images.", icon: "photo" as IconName }]),
    ...[...folders].map(([appid, list]): XItem => ({ key: `ph${appid}`, label: gameName(appid) ?? (appid ? `App ${appid}` : "Steam"), icon: "folder", inFolder: list[0].url, sub: images(list.length), children: () => pictures(list) })),
  ] : undefined };
}

/** The videos on this device; `items` are the rows ThemeHub has made for them. */
export function videoCard(items: XItem[], vids: LocalVideo[] | null, play: (list: LocalVideo[], i: number) => void): XItem {
  const list = vids ?? [];
  const files = items.filter((v) => v.video).map((v, i): XItem => ({ ...v, p3t: undefined, label: v.video!.kind === "file" ? v.label.replace(/\.\w{3,4}$/, "") : v.label, format: v.video!.kind === "file" ? /\.(\w{3,4})$/.exec(v.video!.name)?.[1]?.toUpperCase() ?? "AVC" : "AVC", sub: [v.video!.created ? dateTime(v.video!.created) : "", videoTime(v.video!.duration)].filter(Boolean).join("   "), action: () => play(list, i) }));
  return { key: "vi-ms", label: "Memory Stick™", icon: "card", p3t: "icon_ms", sub: vids === null ? "Please wait..." : `${files.length} Video${files.length === 1 ? "" : "s"}`, children: vids === null ? undefined : () => files.length ? files : [{ key: "vnone", label: "There are no videos.", icon: "video" as IconName, sub: "Steam game recordings and videos in Videos, Downloads or on an SD card show up here" }] };
}

/** Albums and their tracks. */
export function musicCard(music: MusicAlbum[] | null, play: (al: MusicAlbum, i: number) => void): XItem {
  const count = (music ?? []).length;
  const formatOf = (f: string) => /\.(\w{3,4})$/.exec(f)?.[1]?.toUpperCase();
  return { key: "mu-ms", label: "Memory Stick™", icon: "card", p3t: "icon_ms", sub: music === null ? "Please wait..." : `${count} Album${count === 1 ? "" : "s"}`, children: music === null ? undefined : () => count ? music.map((al): XItem => ({
    key: `al${al.id}`, label: al.name, icon: "folder", image: al.cover || undefined, sub: `${al.tracks.length} Track${al.tracks.length === 1 ? "" : "s"}`,
    children: () => al.tracks.map((t, i): XItem => ({ key: `tr${t.id}`, label: t.title, icon: "music", num: i + 1, format: formatOf(t.file), sub: al.artist || t.disc || "-", track: { album: al.id, index: i }, action: () => play(al, i) })),
  })) : [{ key: "m-none", label: "There are no tracks.", icon: "music" as IconName, sub: "Steam soundtracks and music in Music or on an SD card show up here" }] };
}
