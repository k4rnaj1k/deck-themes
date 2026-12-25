// Runs the packed theme inside ThemeHub's own loader (its browser preview), with stand-ins for Steam and Decky.
//   node test.mjs <ThemeHub checkout with preview built> [screenshot folder]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const hub = resolve(process.argv[2] ?? "../benderthemes"), shots = process.argv[3], req = createRequire(join(hub, "package.json"));
const { build } = req("esbuild"), { chromium } = req("playwright");
const catalog = JSON.parse(readFileSync("themehub-catalog.json", "utf8")), item = catalog.themes[0];
const pkg = readFileSync(`packages/${item.id}-${item.version}.zip`);
assert.equal(createHash("sha256").update(pkg).digest("hex"), item.sha256);
assert.equal(pkg.length, item.size);
const files = {};
for (let at = 0; pkg.readUInt32LE(at) === 0x04034b50;) {
  const size = pkg.readUInt32LE(at + 18), n = pkg.readUInt16LE(at + 26), body = at + 30 + n;
  files[pkg.toString("utf8", at + 30, body)] = inflateRawSync(pkg.subarray(body, body + size));
  at = body + size;
}
const stubs = await build({ stdin: { contents: `export * as ui from "./preview/stubs/ui.tsx"; export * as api from "./preview/stubs/api.ts";`, resolveDir: hub }, bundle: true, write: false, format: "iife", globalName: "S", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' }, plugins: [{ name: "r", setup(b) {
    b.onResolve({ filter: /^react(\/jsx-runtime)?$|^react-dom/ }, (a) => ({ path: a.path, namespace: "r" }));
    b.onLoad({ filter: /.*/, namespace: "r" }, (a) => ({ contents: a.path === "react" ? "module.exports=host.React" : a.path === "react/jsx-runtime" ? "const j=(t,p,k)=>host.React.createElement(t,k===undefined?p:{...p,key:k});module.exports={Fragment:host.React.Fragment,jsx:j,jsxs:j}" : "module.exports={createRoot(){}}" }));
  } }] });
// the released file, untouched, after the stand-ins
const code = `if(!window.__noDecky){${stubs.outputFiles[0].text};window.DFL=S.ui;window.__calls=[];window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit={connect:(v,n)=>{window.__connected=[v,n];return {_version:v,...S.api}}};}else{window.DFL={GamepadButton:{},Focusable:"div",Navigation:{},findModuleExport(){},findModule(){}};}\n` + files["native.js"].toString();
const sha = createHash("sha256").update(code).digest("hex");
const { startPreviewServer } = await import(pathToFileURL(join(hub, "preview/server.mjs")).href);
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
async function open(noDecky) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  if (noDecky) await page.addInitScript(() => { window.__noDecky = true; });
  await page.route("**/themes/psp-xmb/native.js", (r) => r.fulfill({ contentType: "text/javascript", body: code }));
  await page.goto(url);
  await page.evaluate(async ([m, sha]) => {
    window.__dataThemes = { base: location.origin + "/themes", themes: [{ ...m, nativeInstalled: true, nativeSha256: sha, communityRevision: "1", source: "user" }] };
    await window.__refreshPresets();
  }, [JSON.parse(files["theme.json"]), sha]);
  await page.getByRole("button", { name: item.name, exact: true }).click();
  await page.locator("[data-psp-xmb] .dht-xmb-item").first().waitFor();
  await page.waitForTimeout(700);
  return { page, errors };
}
const key = async (page, k, ms = 350) => { await page.keyboard.press(k); await page.waitForTimeout(ms); };
const shot = (page, name) => shots && page.screenshot({ path: `${shots}-${name}.png` });
const selected = (page) => page.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name");
try {
  await Promise.all([(async () => {
    const { page, errors } = await open(false);
    await page.locator("[data-psp-xmb]").click({ position: { x: 900, y: 700 } }); await key(page, "ArrowDown"); await key(page, "ArrowUp"); // skip the preview's intro
    assert.equal(await selected(page), "Game");
    await key(page, "ArrowLeft"); assert.notEqual(await selected(page), "Game");
    await key(page, "ArrowRight"); assert.equal(await selected(page), "Game");
    await page.locator('.dht-xmb-item:has-text("Memory Stick")').first().click(); await page.waitForTimeout(500);
    if (!(await page.locator(".dht-xmb-parents").count())) await key(page, "Enter", 500);
    assert.ok(await page.locator(".dht-xmb-parents").count(), "the Memory Stick opens to the right");
    assert.ok(await page.locator(".dht-xmb-glow").count(), "the selected game glows");
    await shot(page, "native-games");
    await key(page, "y", 500); await shot(page, "native-options");
    await key(page, "Escape", 400); await key(page, "Escape", 500);
    assert.equal(await page.locator(".dht-xmb-parents").count(), 0, "back closes it");
    // settings go to ThemeHub itself and come back
    const before = await page.evaluate(() => window.__getThemeSettings().theme);
    assert.equal(before, "native");
    await page.evaluate(() => window.__updateTheme({ xmb: { ...window.__getThemeSettings().xmb, pspColor: 7 } })); await page.waitForTimeout(500);
    await shot(page, "native-home");
    // a colour picked in the theme's own settings is saved by ThemeHub
    for (let i = 0; i < 9 && (await selected(page)) !== "Settings"; i++) await key(page, "ArrowLeft", 250);
    await key(page, "ArrowDown", 300); await key(page, "Enter", 600); await key(page, "ArrowDown", 300); await key(page, "Enter", 500);
    assert.equal(await page.locator(".dht-psp-choice").count(), 1, "the colours open in a panel");
    await key(page, "ArrowDown", 200); await key(page, "Enter", 500);
    assert.equal(await page.evaluate(() => window.__getThemeSettings().xmb.pspColor), 8, "the colour reaches ThemeHub");
    assert.equal(await page.evaluate(() => window.__getThemeSettings().theme), "native");
    assert.deepEqual(errors, []);
    console.log("PASS native theme: loads, moves, opens the Memory Stick, options, back, shared settings");
  })(), (async () => {
    const { page, errors } = await open(true);
    assert.equal(await selected(page), "Game");
    // the store opens, says why it is empty, and can be left again
    await page.locator("[data-psp-xmb]").click({ position: { x: 900, y: 700 } });
    for (let i = 0; i < 9 && (await selected(page)) !== "PlayStation Network"; i++) await key(page, "ArrowRight", 250);
    await key(page, "Enter", 1800);
    assert.equal(await page.locator(".dht-psp-store-side").count(), 8, "the store opens");
    await shot(page, "native-store");
    await key(page, "Escape", 300); await key(page, "Enter", 400);
    assert.equal(await page.locator(".dht-psp-store").count(), 0, "the store closes");
    assert.deepEqual(errors, []);
    console.log("PASS native theme without a Decky backend");
  })()]);
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
