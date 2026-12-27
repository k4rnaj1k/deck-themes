// Which Steam collections stand under the Memory Stick in the PSP's Game column. The hidden ones are kept, so a new collection shows up
// by itself. Stored beside the settings: as a ThemeHub native theme the PSP home cannot add fields to ThemeHub's own.
const KEY = "dht-psp-hidden-folders";
export const hiddenFolders = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
export const saveHiddenFolders = (ids: string[]) => { try { if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids)); else localStorage.removeItem(KEY); } catch { /* until the next start */ } };
const TWICE = "dht-psp-duplicates";
/** Games that are in a folder of the Memory Stick are also in its list of games, unless turned off. */
export const showsTwice = () => { try { return localStorage.getItem(TWICE) !== "off"; } catch { return true; } };
export const saveShowsTwice = (on: boolean) => { try { if (on) localStorage.removeItem(TWICE); else localStorage.setItem(TWICE, "off"); } catch { /* until the next start */ } };
