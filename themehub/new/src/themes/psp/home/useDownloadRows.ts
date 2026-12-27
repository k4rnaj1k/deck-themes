// The list under Network → Downloads: Steam's downloads, those of other plugins, and games with an update.
import { useMemo, useRef, useState, type RefObject } from "react";
import { IconName, type HomeApi, type MenuState } from "../../../common";
import { gamesToUpdate, pauseDownload, queueDownload, removeDownload, resumeDownload, type Downloads } from "../../../downloads";
import { isListed, partnerLine, type Fetched } from "../partners";
import { steamPage } from "./steamPages";
import type { XItem } from "./types";

export interface UseDownloadRowsInput {
  api: HomeApi;
  stockLook: boolean;
  menu: MenuState;
  downloads: Downloads;
  theirsRef: RefObject<Fetched[]>;
  downloadsRef: RefObject<Downloads>;
}

export function useDownloadRows({ api, stockLook, menu, downloads, theirsRef, downloadsRef }: UseDownloadRowsInput) {
  const [download, setDownload] = useState<{ appid: number; name: string } | null>(null);
  const [their, setTheir] = useState<{ key: string; name: string } | null>(null); // …of another plugin
  const appName = (id: number): string => api.lib.byId.get(id)?.name ?? (() => { try { return (globalThis as any).appStore?.GetAppOverviewByAppID?.(id)?.display_name; } catch { return ""; } })() ?? `App ${id}`;
  const behind = useMemo(() => gamesToUpdate(api.lib.byId.values(), downloads), [api.lib, downloads]);
  const behindRef = useRef(behind);
  behindRef.current = behind;
  const toUpdate = () => [...downloadsRef.current.items.filter((d) => d.update).map((d) => d.appid), ...behindRef.current];
  const updateAll = () => toUpdate().forEach((id, i) => (i || downloadsRef.current.running ? queueDownload(id) : resumeDownload(id)));
  const downloadMenu = (id: number) => {
    const now = downloadsRef.current.byApp.get(id), queued = now && !now.update && !now.completed;
    menu.open([
      ...(now?.completed ? [] : [now?.active && !now.paused ? { label: "Pause", action: () => pauseDownload(id) } : { label: "Download now", action: () => resumeDownload(id) }]),
      ...(queued ? [{ label: "Remove from queue", action: () => removeDownload(id) }] : []),
      ...(toUpdate().length > 1 ? [{ label: "Update All", action: updateAll }] : []),
      { label: "Steam Downloads", action: () => steamPage("/downloads") },
    ], appName(id));
  };
  const downloadItems = (): XItem[] => {
    const ids = [...downloadsRef.current.items.filter((d) => !d.completed).map((d) => d.appid), ...behindRef.current];
    const waits = (id: number) => { const d = downloadsRef.current.byApp.get(id); return !d || d.update || !!d.scheduled; };
    const others = theirsRef.current.filter(isListed);
    const steam = (id: number): XItem => {
        const g = api.lib.byId.get(id);
        return { key: `dl${id}`, label: appName(id), icon: "download", p3t: "icon_download", ...(stockLook ? { pic: g } : { image: g?.art.landscape[0] }), sub: "Update available", dl: id, action: () => (stockLook ? setDownload({ appid: id, name: appName(id) }) : downloadMenu(id)) };
    };
    return [
      ...ids.filter((id) => !waits(id)).map(steam),
      ...others.map((d): XItem => ({ key: `pd${d.key}`, label: d.name, icon: "download", p3t: "icon_download", pics: d.images, fetched: d.key, sub: partnerLine(d), action: () => setTheir({ key: d.key, name: d.name }) })),
      ...ids.filter(waits).map(steam),
      ...(ids.length || others.length ? [] : [{ key: "dl-none", label: "No downloads", icon: "download" as IconName, p3t: "icon_download", sub: "Every game is up to date" }]),
      ...(toUpdate().length > 1 ? [{ key: "dl-all", label: "Update All", icon: "download" as IconName, p3t: "icon_download", sub: `${toUpdate().length} updates`, action: () => { updateAll(); setInfoMsg("The updates were added to the queue"); } }] : []),
      { key: "dl-steam", label: "Steam Downloads", icon: "steam", p3t: "icon_download", sub: "Steam's own download page", action: () => steamPage("/downloads") },
    ];
  };
  const [infoMsg, setInfoMsg] = useState("");
  return { download, setDownload, their, setTheir, appName, behind, downloadMenu, downloadItems, setInfoMsg, infoMsg };
}
