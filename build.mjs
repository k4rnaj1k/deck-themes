// Builds the installable packages and the catalog ThemeHub reads.
//   node build.mjs <path to a ThemeHub checkout with patches/ applied and `npm ci` done>
// Writes packages/<id>-<version>.zip and updates size and sha256 in themehub-catalog.json.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { zip } from "./zip.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const hub = resolve(process.argv[2] ?? join(here, "../benderthemes"));
const src = join(hub, "src");
const { build } = createRequire(join(hub, "package.json"))("esbuild");
const text = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const swap = (s, from, to, where) => {
  if (s.split(from).length !== 2) throw new Error(`${where}: expected exactly one "${from.slice(0, 60)}"`);
  return s.replace(from, () => to);
};

const REACT_JSX = `const R = host.React; const jsx = (t, p, k) => R.createElement(t, k === undefined ? p : { ...p, key: k });
module.exports = { Fragment: R.Fragment, jsx, jsxs: jsx };`;
// what @decky/api does in ThemeHub itself; without a loader every backend call fails quietly and the home still runs
const DECKY_API = `let api = null;
try { api = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit?.connect(2, "ThemeHub") ?? null; } catch (e) { console.warn("[psp-xmb] Decky backend not available", e); }
const missing = () => Promise.reject(new Error("Decky backend not available"));
module.exports = api ?? { call: missing, callable: () => missing, addEventListener: (n, f) => f, removeEventListener() {}, fetchNoCors: missing, toaster: { toast() {} }, routerHook: {} };`;

const themehub = (themeDir) => ({
  name: "themehub",
  setup(b) {
    const virtual = { react: "module.exports = host.React;", "react/jsx-runtime": REACT_JSX, "themehub/native": "module.exports = host;", "@decky/ui": "module.exports = window.DFL;", "@decky/api": DECKY_API };
    b.onResolve({ filter: /^(react|react\/jsx-runtime|themehub\/native|@decky\/ui|@decky\/api)$/ }, (a) => ({ path: a.path, namespace: "host" }));
    b.onLoad({ filter: /.*/, namespace: "host" }, (a) => ({ contents: virtual[a.path], loader: "js" }));
    b.onResolve({ filter: /^react-dom/ }, () => ({ errors: [{ text: "native themes use ThemeHub's React root" }] }));
    b.onResolve({ filter: /^host-bridge$/ }, () => ({ path: join(themeDir, "bridge.js") }));
    b.onResolve({ filter: /^themehub-src\// }, (a) => b.resolve("./" + a.path.slice(13), { resolveDir: src, kind: a.kind }));
    // ThemeHub's PS3 icon set is not used by the PSP look and comes without a licence: leave it out
    b.onLoad({ filter: /[\\/]xmbOriginalIcons\.ts$/ }, () => ({ contents: "export const PS3_ICONS = {};", loader: "js" }));
    // one set of settings: ThemeHub's
    b.onLoad({ filter: /[\\/]src[\\/]settings\.ts$/ }, (a) => {
      let s = text(a.path);
      s = swap(s, "export function updateSettings(", "function localUpdate(", "settings.ts");
      s = `import { connectSettings, updateHost } from "host-bridge";\n` + s + `
export function updateSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) { updateHost(patch, () => current); }
connectSettings((s: Settings) => { current = s; loaded = true; emit(); });
void localUpdate;`;
      return { contents: s, loader: "ts", resolveDir: dirname(a.path) };
    });
    // one controller root: ThemeHub's (theme switching, overlays and guided setup keep working)
    b.onLoad({ filter: /[\\/]src[\\/]input\.tsx$/ }, (a) => {
      let s = text(a.path);
      s = swap(s, "export function ThemeRoot(", "function LocalThemeRoot(", "input.tsx");
      s = swap(s, "export function pushModalInput(", "function localPush(", "input.tsx");
      s = `import { firstLayer, host as themehubHost, localModal } from "host-bridge";\n` + s + `
export const pushModalInput = localModal;
export function ThemeRoot({ onInput, ...rest }: any) {
  const Root = themehubHost.ThemeRoot;
  return <Root {...rest} onInput={(p: Press) => { const layer = firstLayer(); return layer ? layer(p) : onInput(p); }} />;
}
void LocalThemeRoot; void localPush;`;
      return { contents: s, loader: "tsx", resolveDir: dirname(a.path) };
    });
  },
});

const catalogPath = join(here, "themehub-catalog.json");
const catalog = JSON.parse(text(catalogPath));
mkdirSync(join(here, "packages"), { recursive: true });
for (const item of catalog.themes) {
  const dir = join(here, "themes", item.id);
  const out = await build({
    entryPoints: [join(dir, "theme.tsx")], bundle: true, write: false, format: "iife", globalName: "NativeTheme", jsx: "automatic", minify: true,
    target: "es2020", legalComments: "none", define: { "process.env.NODE_ENV": '"production"' }, plugins: [themehub(dir)], logLevel: "error",
  });
  const native = Buffer.from(out.outputFiles[0].text + "\nreturn NativeTheme.default;\n");
  if (native.length > 8 * 1024 * 1024) throw new Error(`${item.id}: native.js is over ThemeHub's 8 MB limit`);
  const file = `${item.id}-${item.version}.zip`;
  const data = zip([["theme.json", Buffer.from(text(join(dir, "theme.json")))], ["native.js", native], ["CREDITS.txt", Buffer.from(text(join(dir, "CREDITS.txt")))]]);
  writeFileSync(join(here, "packages", file), data);
  item.url = item.url.replace(/releases\/download\/.*/, `releases/download/${item.id}-v${item.version}/${file}`);
  item.size = data.length;
  item.sha256 = createHash("sha256").update(data).digest("hex");
  console.log(file, data.length, item.sha256);
}
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
