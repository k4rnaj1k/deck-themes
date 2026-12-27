// The bar that drops down when a download starts, is done or has stopped.
import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { Game } from "../../../library";
import { newsOf, seenNow } from "../downloadNotes";
import { partnerNews, type Fetched, type Partner } from "../partners";
import { withoutPaths } from "../storage";
import type { Downloads } from "../../../downloads";

export interface UseNewsInput {
  stockLook: boolean;
  downloads: Downloads;
  theirs: Fetched[];
  partners: [string, Partner][];
  incoming: Game | null;
  download: { appid: number; name: string; } | null;
  their: { key: string; name: string; } | null;
  appName: (id: number) => string;
  setInfoMsg: Dispatch<SetStateAction<string>>;
  infoMsg: string;
}

export function useNews({ stockLook, downloads, theirs, partners, incoming, download, their, appName, setInfoMsg, infoMsg }: UseNewsInput) {
  // PSP: the info bar drops down when a download starts, finishes or is stopped by an error while the menu is open
  const seenDl = useRef<ReturnType<typeof seenNow> | null>(null);
  useEffect(() => {
    const { done, started, failed } = newsOf(seenDl.current, downloads.items);
    seenDl.current = seenNow(downloads.items);
    if (failed && stockLook && !incoming && !download) setInfoMsg(`${appName(failed.appid)}: ${withoutPaths(failed.failed)}`);
    else if (done) setInfoMsg(`Download complete: ${appName(done.appid)}`);
    else if (started) setInfoMsg(`Downloading: ${appName(started.appid)}`);
  }, [downloads]);
  const seenTheirs = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const news = partnerNews(seenTheirs.current, theirs);
    seenTheirs.current = partners.length ? new Map(theirs.map((d) => [d.key, d.state])) : null;
    if (news && !their) setInfoMsg(withoutPaths(news));
  }, [theirs]);
  useEffect(() => {
    if (!infoMsg) return;
    const t = setTimeout(() => setInfoMsg(""), 4500);
    return () => clearTimeout(t);
  }, [infoMsg]);
}
