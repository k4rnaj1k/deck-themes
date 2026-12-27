// The storages games can be installed on, named as the menus name them.
export interface Storage { index: number; name: string; free: number }
const glob = () => globalThis as any, attempt = <T,>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } };
/** A place on the disk as a person calls it: where SteamOS mounts cards is the Memory Card, everything else the System Storage. */
export const placeOf = (path: string) => (/mmcblk|^(\/run)?\/media\/|^\/mnt\//.test(path) ? "Memory Card" : "System Storage");
/** Any text that is shown: a path in it becomes the name of its place and, inside that place, of the last folder or file. */
export const withoutPaths = (text: string) => (/^\/[^\n:]*$/.test(text) ? named(text) : text.replace(/(?:\/dev\/mmcblk|\/(?:run\/media|media|mnt|home)(?=\/|$))[^\s"'<>:;,]*/g, named));
function named(p: string): string {
  const rest = p.replace(/^\/dev\/[^/]*|^\/run\/media\/(?:deck\/)?[^/]*|^\/(?:media|mnt)\/[^/]*|^\/home(?:\/[^/]*)?/, "").split("/").filter(Boolean);
  return rest.length ? `${placeOf(p)}/${rest[rest.length - 1]}` : placeOf(p);
}
const isPath = (s: string) => /^(\/|[A-Z]:\\?$)|mmcblk/i.test(s);
const nameOf = (f: any): string => {
  const label = String(f.strUserLabel ?? "").trim(), drive = String(f.strDriveName ?? "").trim(), path = String(f.strFolderPath ?? "");
  if (label && !isPath(label)) return label;
  const card = [path, drive, label].some((p) => placeOf(p) === "Memory Card");
  return !card && Number(f.nFolderIndex) === 0 ? "System Storage" : drive && !isPath(drive) ? drive : card ? "Memory Card" : isPath(drive) || path ? "System Storage" : `Storage ${f.nFolderIndex}`;
};
export async function storages(): Promise<Storage[]> {
  let list: any = attempt(() => glob().installFolderStore?.MountedInstallFolders);
  if (!list?.length) list = await Promise.resolve(attempt(() => glob().SteamClient.InstallFolder.GetInstallFolders())).catch(() => []);
  const all = Array.from<any>(list ?? []).filter((f) => f && f.bIsMounted !== false).map((f) => ({ index: Number(f.nFolderIndex), name: nameOf(f), free: Number(f.nFreeSpace ?? f.strFreeSpace) || 0 })), count = new Map<string, number>();
  // two of the same kind are told apart by a number
  return all.map((f) => { const n = (count.get(f.name) ?? 0) + 1; count.set(f.name, n); return n > 1 ? { ...f, name: `${f.name} ${n}` } : f; });
}
