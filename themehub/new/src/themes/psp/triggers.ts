const KEY = "dht-psp-l2r2";
/** L2 and R2 change the theme everywhere in ThemeHub; the PSP has no such buttons, so here only when wanted. */
export const triggersSwitch = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
export const setTriggersSwitch = (on: boolean) => { try { if (on) localStorage.setItem(KEY, "on"); else localStorage.removeItem(KEY); } catch { /* stays as it is */ } };
