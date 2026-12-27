// What the menu announces about Steam's downloads. Steam's list alone does not tell: after a restart it goes through all of its titles, and
// marks them as finished (or as failed, days ago) one after another, without having downloaded anything.
import type { DownloadState } from "../../downloads";

export interface Seen { active: boolean; completed: boolean; bytes: number; failed: string }
export const seenNow = (items: DownloadState[]) => new Map<number, Seen>(items.map((d) => [d.appid, { active: d.active, completed: d.completed, bytes: d.bytes, failed: d.failed }]));
/** Those that were seen fetching something; kept while Steam runs, as the theme is loaded anew after every game. */
const fetching: Set<number> = ((globalThis as any).__pspXmbFetching ??= new Set<number>());

/** A download that has begun, ended or stopped since `before` (null: the first look, which announces nothing). */
export function newsOf(before: Map<number, Seen> | null, items: DownloadState[]): { done?: DownloadState; started?: DownloadState; failed?: DownloadState } {
  const out: ReturnType<typeof newsOf> = {};
  for (const d of items) {
    const was = before?.get(d.appid), known = fetching.has(d.appid);
    if (d.completed) { if (known && was && !was.completed) out.done ??= d; fetching.delete(d.appid); continue; }
    if (d.active && !d.paused && d.bytes > 0 && (d.rate > 0 || (was && d.bytes > was.bytes))) fetching.add(d.appid);
    if (before && d.active && fetching.has(d.appid) && (!known || !was?.active)) out.started ??= d;
    if (d.failed && was && !was.failed) out.failed ??= d;
  }
  return out;
}
