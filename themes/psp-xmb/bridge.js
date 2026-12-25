// The only place where the bundled PSP home touches ThemeHub itself.
import * as api from "themehub/native";
export const host = api;

// ───── settings: ThemeHub owns them; the PSP home sees them as "the PSP theme is on" ─────
let push = () => {};
export const connectSettings = (fn) => { push = fn; };
export const asPsp = (s) => ({ ...s, theme: "psp", activeTheme: "" });
let last, lastView;
export function syncSettings(s) {
  if (s !== last) { last = s; lastView = asPsp(s); push(lastView); }
  return lastView;
}
export function updateHost(patch, current) {
  host.updateSettings(typeof patch === "function" ? () => patch(current()) : patch);
  syncSettings(host.getSettings());
}

// ───── input: ThemeHub's ThemeRoot owns the controller; menus of this theme take the presses first ─────
const layers = [];
export function localModal(handler) {
  layers.push(handler);
  return () => { const i = layers.indexOf(handler); if (i >= 0) layers.splice(i, 1); };
}
export const firstLayer = () => layers[layers.length - 1];
