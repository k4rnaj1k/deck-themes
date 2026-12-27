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
const code = `if(!window.__noDecky){${stubs.outputFiles[0].text};window.DFL=S.ui;window.__calls=[];window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit={connect:(v,n)=>{window.__connected=[v,n];return {_version:v,...S.api,toaster:window.__toaster??={toast(d){(window.__toasts??=[]).push(d);return{dismiss(){}}}}}}};}else{window.DFL={GamepadButton:{},Focusable:"div",Navigation:{},findModuleExport(){},findModule(){}};}\n` + files["native.js"].toString();
const sha = createHash("sha256").update(code).digest("hex");
const { startPreviewServer } = await import(pathToFileURL(join(hub, "preview/server.mjs")).href);
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
async function open(noDecky, before, startup) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  if (noDecky) await page.addInitScript(() => { window.__noDecky = true; });
  if (!startup) await page.addInitScript(() => localStorage.setItem("dht-psp-startup", "off"));
  if (before) await page.addInitScript(before);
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
    for (let i = 0; i < 6 && !(await page.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await key(page, "ArrowDown", 250); // past the folders
    await page.waitForTimeout(500); await shot(page, "native-games");
    await key(page, "y", 500); await shot(page, "native-options");
    await key(page, "Escape", 400); await key(page, "Escape", 500);
    assert.equal(await page.locator(".dht-xmb-parents").count(), 0, "back closes it");
    // the library is the theme's own page, not ThemeHub's
    await key(page, "ArrowUp", 300); await key(page, "Enter", 600); assert.equal(await page.locator(".dht-psp-library").getAttribute("data-zone"), "filter"); assert.equal(await page.locator(".dht-destination").count(), 0); await key(page, "Enter", 400); await shot(page, "native-library"); assert.ok(await page.locator(".dht-psp-library-name").count(), "the covers");
    await key(page, "Escape", 300); await key(page, "Escape", 500); assert.equal(await page.locator(".dht-psp-library").count(), 0); await key(page, "ArrowDown", 300);
    // SELECT on the Memory Stick chooses the folders in it
    await page.locator(".dht-xmb-item").first().evaluate((e) => e.dispatchEvent(new CustomEvent("vgp_onbuttondown", { detail: { button: 13 }, bubbles: true, cancelable: true }))); await page.waitForTimeout(400);
    assert.equal(await page.locator(".dht-psp-choice [aria-checked]").count(), 2, "SELECT: the switches and the submenu"); await key(page, "ArrowDown", 150); await key(page, "Enter");
    const n = await page.locator(".dht-psp-choice [aria-checked]").count(); assert.ok(n > 1, "the submenu lists the folders"); await key(page, "ArrowDown", 150); await key(page, "Enter"); await shot(page, "native-folders"); await key(page, "Escape", 400); await key(page, "Escape", 400);
    const inside = async () => { await key(page, "Enter", 600); const c = await page.locator(".dht-xmb-item .dht-xmb-photofolder").count(); await key(page, "ArrowLeft", 500); return c; };
    assert.equal(await inside(), n - 2); await page.evaluate(() => localStorage.removeItem("dht-psp-hidden-folders"));
    assert.match(await page.locator(".dht-xmb-title").first().evaluate((e) => getComputedStyle(e).fontFamily), /PSP XMB/); assert.ok(await page.evaluate(() => document.fonts.check('16px "PSP XMB"')), "the font is loaded");
    // L2 and R2 never reach ThemeHub, L1 does
    assert.deepEqual(await page.evaluate(() => [7, 8, 5].map((button) => { let n = 0; const f = () => n++; document.body.addEventListener("vgp_onbuttondown", f); document.querySelector("[data-psp-xmb]").firstElementChild.dispatchEvent(new CustomEvent("vgp_onbuttondown", { detail: { button }, bubbles: true, cancelable: true })); document.body.removeEventListener("vgp_onbuttondown", f); return n; })), [0, 0, 1]);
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
  })(), (async () => {
    // ThemeHub loads the theme anew on every way back from a game or Steam's own pages: the menu is where it was left
    const { page, errors } = await open(false), row = () => page.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name"), folder = () => page.locator('.dht-xmb-parent[data-open="true"]').getAttribute("data-name", { timeout: 1500 }).catch(() => "");
    const where = async () => [await selected(page), await folder(), await row()], native = await page.evaluate(() => window.__getThemeSettings().activeTheme);
    const same = async (what) => {
      const before = await where(); await page.evaluate(() => { document.querySelector("[data-psp-xmb]").__old = true; window.__updateTheme({ theme: "switch" }); }); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => globalThis.__pspXmbLook.active()), false, "other pages stop matching it"); await page.evaluate((a) => window.__updateTheme({ theme: "native", activeTheme: a }), native);
      await page.locator("[data-psp-xmb] .dht-xmb-item").first().waitFor(); await page.waitForTimeout(900); assert.deepEqual(await where(), before, what); assert.equal(await page.evaluate(() => globalThis.__pspXmbLook.active()), true); return before;
    };
    await page.locator("[data-psp-xmb]").click({ position: { x: 900, y: 700 } }); await key(page, "ArrowDown"); await key(page, "ArrowUp");
    for (let i = 0; i < 4 && (await row()) !== "Memory Stick™"; i++) await key(page, "ArrowDown", 200); await key(page, "Enter", 700); for (let i = 0; i < 4; i++) await key(page, "ArrowDown", 150);
    // the icons are there with the rows: nothing about them is looked up again
    const art = () => page.evaluate(() => [...document.querySelectorAll(".dht-xmb-item .dht-smart-art img")].map((i) => [i.src, i.style.opacity, i.complete && i.naturalWidth > 0]));
    for (let i = 0; i < 100 && (await art()).some((x) => x[1] !== "1"); i++) await page.waitForTimeout(200); const drawn = await art(); assert.ok(drawn.length > 3 && drawn.every((x) => x[1] === "1"), `game icons: ${drawn.map((x) => x[1])}`);
    await page.evaluate(() => { const asked = (window.__asked = []), f = window.fetch, old = document.querySelector("[data-psp-xmb]"); window.fetch = (u, o) => { asked.push(String(u?.url ?? u)); return f(u, o); };
      window.__first = null; const look = () => { const now = document.querySelector("[data-psp-xmb]"), l = now && now !== old ? [...now.querySelectorAll(".dht-xmb-item .dht-smart-art img")] : []; if (l.length) window.__first = l.map((i) => i.style.opacity); else requestAnimationFrame(look); }; look(); });
    assert.equal((await same("a game in the Memory Stick"))[1], "Memory Stick™");
    const first = await page.evaluate(() => window.__first), pictures = new Set((await art()).map((x) => x[0])); assert.ok(first?.length > 3 && first.every((o) => o === "1"), `every icon shows at once: ${first}`); assert.deepEqual(await page.evaluate(() => window.__asked).then((l) => l.filter((u) => pictures.has(u))), []);
    await key(page, "ArrowLeft", 500); for (let i = 0; i < 9 && (await selected(page)) !== "Settings"; i++) await key(page, "ArrowLeft", 250);
    for (let i = 0; i < 9 && (await row()) !== "System Settings"; i++) await key(page, "ArrowDown", 150); await key(page, "Enter", 500); for (let i = 0; i < 9 && (await row()) !== "Video Cache"; i++) await key(page, "ArrowDown", 150); await key(page, "Enter", 500); await key(page, "ArrowDown");
    assert.deepEqual((await same("folders in folders")).slice(0, 2), ["Settings", "Video Cache"]); assert.deepEqual(errors, []);
    console.log("PASS native theme: back at the same place");
  })(), (async () => {
    // the start screen and the PS button, with a stand-in for Steam's windows, menu and game events
    const { page, errors } = await open(false, () => {
      window.__audio = []; const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__audio.push(this); } };
      const on = {}, reg = (n) => (cb) => { (on[n] ??= new Set()).add(cb); return { unregister: () => on[n].delete(cb) }; };
      window.__steam = { on, fire: (n, ...a) => [...(on[n] ?? [])].forEach((f) => f(...a)), ended: [] };
      window.SteamClient = { System: { UI: { RegisterForFocusChangeEvents: reg("focus") }, RegisterForBatteryStateChanges: (cb) => { const r = reg("power")(cb); cb({ bHasBattery: true, flLevel: 0.42, eACState: 1 }); return r; } }, GameSessions: { RegisterForAppLifetimeNotifications: reg("life") },
        Apps: { RegisterForGameActionStart: reg("start"), RegisterForGameActionShowError: reg("error"), RegisterForGameActionTaskChange: reg("task"), TerminateApp: (id) => window.__steam.ended.push(id) } };
      class Menu { m = 0; OpenSideMenu(e) { this.m = e; } ToggleSideMenu(e) { this.m = this.m === e ? 0 : e; } OpenMainMenu() { this.OpenSideMenu(1); } CloseSideMenus() { this.m = 0; } GetOpenSideMenu() { return this.m; } }
      window.__menu = new Menu();
      window.SteamUIStore = { WindowStore: { GamepadUIMainWindowInstance: { MenuStore: window.__menu, VirtualKeyboardManager: { IsShowingVirtualKeyboard: { Value: false, Subscribe: (cb) => { const r = reg("keys")(cb); return { Unsubscribe: r.unregister }; } } } } } };
      window.__keys = (v) => { window.SteamUIStore.WindowStore.GamepadUIMainWindowInstance.VirtualKeyboardManager.IsShowingVirtualKeyboard.Value = v; window.__steam.fire("keys", v); };
    });
    await page.evaluate(() => {
      const f = document.createElement("iframe"); f.id = "steam-menu"; f.style.cssText = "position:fixed;left:0;top:0;width:200px;height:200px"; document.body.append(f);
      f.contentDocument.title = "MainMenu_uid1"; f.contentDocument.body.innerHTML = "<button>Library</button>";
      window.FocusNavController = { m_rgAllContexts: [{ m_rgGamepadNavigationTrees: [{ id: "MainNavMenuContainer", Root: { Element: f.contentDocument.body } }] }] };
      window.__press = (button) => { const w = f.contentWindow; for (const n of ["vgp_onbuttondown", "vgp_onbuttonup"]) f.contentDocument.querySelector("button").dispatchEvent(new w.CustomEvent(n, { bubbles: true, cancelable: true, detail: { button } })); };
    });
    const native = await page.evaluate(() => window.__getThemeSettings().activeTheme);
    const cover = () => page.evaluate(() => { const e = document.querySelector(".psp-xmb-start"); return e ? Number(e.style.opacity) : null; });
    const fire = (...a) => page.evaluate((a) => window.__steam.fire(...a), a);
    const focus = (appid) => fire("focus", { focusedApp: { appid: appid || 769, windowid: 1 }, rgFocusable: appid ? [{ appid, windowid: 5 }] : [] });
    assert.ok(await page.evaluate(() => !!window.__pspXmbShell), "the shell runs with the home");
    const hubs = () => page.evaluate(() => getComputedStyle(document.querySelector("#hub-launch")).opacity); await page.evaluate(() => { const e = document.createElement("div"); e.id = "hub-launch"; e.className = "dht-launch"; document.body.append(e); });
    await fire("start", 1, "4084710", "LaunchApp"); assert.equal(await hubs(), "0", "ThemeHub's launch screen never shows through"); await page.waitForTimeout(500);
    assert.equal(await cover(), 1, "a starting game gets the black start screen"); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector(".psp-xmb-start")).fontFamily), /PSP XMB/); await shot(page, "native-start");
    await fire("task", 1, "4084710", "LaunchApp", "ShowInterstitials"); await page.waitForTimeout(300); assert.equal(await cover(), 1, "a step without a question does not show Steam's page"); await page.waitForTimeout(700); assert.equal(await cover(), 0, "Steam's own questions stay visible");
    await fire("task", 1, "4084710", "LaunchApp", "CreatingProcess"); assert.equal(await cover(), 1);
    await fire("focus", { focusedApp: { appid: 769, windowid: 1 }, rgFocusable: [{ appid: 4084710, windowid: 5 }] }); await page.waitForTimeout(500); assert.equal(await cover(), 1, "a window that is not in front yet does not end it");
    await focus(4084710); await page.waitForTimeout(500); assert.equal(await cover(), 0, "the game's window ends it");
    await focus(0); assert.equal(await cover(), 1, "back while a launcher hands over to the game");
    await focus(4084710); await page.waitForTimeout(400); assert.equal(await cover(), 0);
    await fire("life", { unAppID: 4084710, bRunning: false }); await page.waitForTimeout(400); assert.equal(await cover(), null, "gone when the game stops");
    await fire("start", 2, "10", "LaunchApp"); await fire("error", 2, "10", "LaunchApp", "no"); await page.waitForTimeout(400); assert.equal(await cover(), null, "gone when Steam reports an error"); assert.equal(await hubs(), "1", "with ThemeHub's message");

    // ○ while a game starts: the start is called off and the home is there again, not the page Steam has opened for the game
    { const main = () => page.evaluate(() => window.__route.pathname), covered = () => page.locator(".psp-xmb-back").count(), go = (r) => page.evaluate((r) => { window.__route.pathname = r; }, r), page1 = "/library/app/4084710", home = "/library/home";
      await page.evaluate(() => { window.__route = { pathname: "/library/home" }; window.SteamUIStore.WindowStore.GamepadUIMainWindowInstance.m_history = { location: window.__route }; window.__cancelled = []; window.SteamClient.Apps.CancelGameAction = (a) => window.__cancelled.push(a); window.__went = []; let dfl = window.DFL; const to = (r) => { window.__went.push(r); setTimeout(() => { window.__route.pathname = r; }, 200); }, own = (d) => { window.__nav = d.Navigation.Navigate; d.Navigation.Navigate = to; return d; };
        own(dfl); Object.defineProperty(window, "DFL", { configurable: true, get: () => dfl, set: (d) => { dfl = own(d); } }); // (every load of the theme brings the stand-ins anew)
        window.__bad = []; const look = () => { if (window.__route.pathname !== "/library/home" && !document.querySelector(".psp-xmb-back,.psp-xmb-start") && !window.__fine) window.__bad.push(performance.now()); requestAnimationFrame(look); }; look(); });
      const press = () => page.evaluate(() => window.dispatchEvent(new CustomEvent("vgp_onbuttondown", { bubbles: true, cancelable: true, detail: { button: 2 } })));
      await fire("start", 31, "4084710", "LaunchApp"); await go(page1); await page.waitForTimeout(400); await press(); assert.equal(await covered(), 1); await page.waitForTimeout(1300);
      assert.deepEqual([await main(), await covered(), await cover()], [home, 0, null], "the home is there"); assert.deepEqual(await page.evaluate(() => window.__cancelled), [31], "the start is called off");
      // Steam opens its page only after the press
      await fire("start", 32, "4084710", "LaunchApp"); await page.waitForTimeout(400); await press(); await page.waitForTimeout(250); await go(page1); await page.waitForTimeout(1500); assert.deepEqual([await main(), await covered()], [home, 0], "also when Steam is late");
      // a question of Steam's: its ○ is Steam's, and once it is cancelled the home follows
      await page.waitForTimeout(1200); await fire("start", 33, "4084710", "LaunchApp"); await go(page1); await fire("task", 33, "4084710", "LaunchApp", "ShowCloudConflict"); await page.waitForTimeout(1000); await press(); assert.equal(await cover(), 0); assert.equal(await page.evaluate(() => window.__cancelled.length), 2, "not called off behind Steam's back");
      await fire("task", 33, "4084710", "LaunchApp", "Cancelled"); await page.waitForTimeout(1300); assert.deepEqual([await main(), await covered(), await cover()], [home, 0, null], "cancelled there");
      // it could not start: ThemeHub's message first, then the home
      await page.waitForTimeout(1300); await fire("start", 34, "4084710", "LaunchApp"); await go(page1); await page.evaluate(() => { window.__fine = true; }); await fire("error", 34, "4084710", "LaunchApp", "no"); await page.waitForTimeout(700); assert.equal(await main(), page1); await page.evaluate(() => { window.__hub = document.querySelector("#hub-launch"); window.__hub.remove(); window.__fine = false; }); await page.waitForTimeout(1500); assert.deepEqual([await main(), await covered()], [home, 0], "after the message"); await page.evaluate(() => document.body.append(window.__hub));
      assert.deepEqual(await page.evaluate(() => window.__bad), [], "Steam's page is never seen on the way");
      // after a game, too, the cover waits until Steam has left its page
      await fire("start", 35, "4084710", "LaunchApp"); await go(page1); await focus(4084710); await page.waitForTimeout(300); await fire("life", { unAppID: 4084710, bRunning: false }); await page.evaluate(() => window.dispatchEvent(new Event("themehub-game-return"))); await page.waitForTimeout(1000); assert.equal(await covered(), 1, "Steam is still on its page"); await go(home); await page.waitForTimeout(900); assert.equal(await covered(), 0); assert.deepEqual(await page.evaluate(() => window.__bad), []);
      await page.evaluate(() => { window.__fine = true; delete window.SteamUIStore.WindowStore.GamepadUIMainWindowInstance.m_history; const d = window.DFL; d.Navigation.Navigate = window.__nav; delete window.DFL; window.DFL = d; }); await focus(0); await page.waitForTimeout(300); }

    const asked = () => page.locator(".psp-xmb-quit").count(), menu = () => page.evaluate(() => [window.__menu.m, document.querySelector("#steam-menu").contentDocument.documentElement.style.opacity]);
    const steam = async () => { await page.evaluate(() => window.__menu.OpenMainMenu()); await page.waitForTimeout(150); }, press = async (b) => { await page.evaluate((b) => window.__press(b), b); await page.waitForTimeout(120); };
    await steam(); assert.equal(await asked(), 0, "no game: Steam's own menu"); await page.evaluate(() => window.__menu.CloseSideMenus());
    await page.evaluate(() => { window.DFL.Router.MainRunningApp = { appid: 4084710, gameid: "4084710" }; });
    // the very first time Steam's menu may only just be coming into being
    await page.evaluate(() => { window.__trees = window.FocusNavController; window.FocusNavController = undefined; window.__menu.OpenMainMenu(); }); await page.waitForTimeout(120); assert.equal(await asked(), 0);
    await page.evaluate(() => { window.FocusNavController = window.__trees; }); await page.waitForTimeout(90); assert.equal(await asked(), 1, "found as soon as it is there"); assert.deepEqual(await menu(), [1, "0"]); await page.evaluate(() => window.__menu.CloseSideMenus()); await page.waitForTimeout(1200);
    assert.deepEqual(await menu(), [0, "0"], "made invisible ahead of time");
    await page.evaluate(() => localStorage.setItem("dht-psp-hero-v1", JSON.stringify({ 4084710: { u: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 31'><rect width='96' height='31' fill='%23a21'/><circle cx='60' cy='14' r='12' fill='%23fc5'/></svg>", at: 1 } })));
    await steam(); assert.equal(await asked(), 1, "a game: the question"); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector(".psp-xmb-quit")).backgroundImage), /^linear-gradient\(rgba\(148, 157, 176, 0\.86\).*url\(/, "a grey veil over the game's picture"); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('.psp-xmb-choices [data-selected="true"]'), "::before").animationName), /pspXmbGlow/); assert.deepEqual(await menu(), [1, "0"]);
    assert.equal(await page.locator('.psp-xmb-choices [data-selected="true"]').innerText(), "No"); await shot(page, "native-quit");
    // the clock and the battery stand where the home has them
    const box = (s) => page.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), at = (e.closest("[data-psp-xmb]") ?? e.closest(".psp-xmb-quit")).getBoundingClientRect(), k = 1280 / at.width; return [(r.x - at.x) * k, (r.y - at.y) * k, r.width * k, r.height * k]; }, s), near = (a, b, what) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1.5), `${what}: ${a} / ${b}`);
    assert.match(await page.locator(".psp-xmb-clock").innerText(), /^\d+\/\d+ \d+:\d\d( [AP]M)?$/); assert.equal(await page.locator(".psp-xmb-clock").innerText(), await page.locator("[data-psp-xmb] .dht-xmb-clock").innerText());
    near(await box(".psp-xmb-clock"), await box("[data-psp-xmb] .dht-xmb-clock"), "clock"); near(await box(".psp-xmb-battery svg"), await box("[data-psp-xmb] .dht-xmb-battery svg"), "battery");
    const bars = () => page.evaluate(() => document.querySelector(".psp-xmb-battery [data-bars]")?.dataset.bars ?? null); assert.equal(await bars(), "2");
    await fire("power", { bHasBattery: true, flLevel: 0.1, eACState: 1 }); assert.equal(await bars(), "1", "it follows the battery"); await fire("power", { bHasBattery: true, flLevel: 0.1, eACState: 2 }); assert.equal(await bars(), "3"); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector(".psp-xmb-battery svg:last-of-type")).animationName), /dhtPspCharge3/, "and fills up while charging");
    { const anim = () => page.evaluate(() => { const e = document.querySelector(".psp-xmb-battery svg:last-of-type"), h = document.querySelector("[data-psp-xmb] .dht-xmb-battery svg:last-of-type"); window.__bars ??= [e, h]; return [e === window.__bars[0], h === window.__bars[1], h.style.animationName]; }); await anim();
      await fire("power", { bHasBattery: true, flLevel: 0.13, eACState: 2 }); await page.waitForTimeout(150); assert.deepEqual(await anim(), [true, true, "dhtPspCharge3"], "a percent more does not start the drawing anew");
      await fire("power", { bHasBattery: true, flLevel: 0.1, eACState: 1 }); await page.waitForTimeout(400); assert.deepEqual(await anim(), [true, true, "dhtPspCharge3"], "a charger that drops out for a moment does not disturb it"); await fire("power", { bHasBattery: true, flLevel: 0.1, eACState: 2 }); await page.waitForTimeout(100); assert.deepEqual(await anim(), [true, true, "dhtPspCharge3"]);
      await fire("power", { bHasBattery: true, flLevel: 0.1, eACState: 1 }); await page.waitForTimeout(4300); assert.equal(await bars(), "1", "unplugged"); assert.equal(await page.getAttribute("[data-psp-xmb] .dht-xmb-battery", "data-bars"), "1"); }
    await fire("power", { bHasBattery: false }); assert.equal(await bars(), null, "a machine without a battery"); await fire("power", { bHasBattery: true, flLevel: 0.42, eACState: 1 });
    await page.evaluate(() => { const D = Date; window.__date = D; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 26, 21, 7); } }; }); await page.waitForTimeout(400); assert.match(await page.locator(".psp-xmb-clock").innerText(), /^\S+ (9:07 PM|21:07)$/, "the clock runs on"); await page.evaluate(() => { window.Date = window.__date; });
    await page.waitForTimeout(900); assert.equal(await asked(), 1, "it stays while it is visible");
    // closing: Steam's menu needs a moment to slide out and must not show meanwhile
    const gone = async (what) => { assert.deepEqual(await menu(), [0, "0"], what + ": Steam's menu stays invisible while it closes"); await page.waitForTimeout(500); assert.equal(await asked(), 0); assert.deepEqual(await menu(), [0, "0"]); await page.waitForTimeout(600); assert.deepEqual(await menu(), [0, "0"], what + ": and waits for the next time"); };
    await press(2); await gone("back");
    await steam(); await press(1); await gone("No");
    await steam(); await press(1); await focus(4084710); assert.equal(await asked(), 0, "nothing covers the game once it is back"); await steam(); assert.equal(await asked(), 1, "asks again right after No"); assert.deepEqual(await menu(), [1, "0"]); await page.waitForTimeout(1100); assert.deepEqual([await asked(), ...(await menu())], [1, 1, "0"]); await press(1); await gone("No again"); assert.deepEqual(await page.evaluate(() => window.__steam.ended), []);
    await steam(); await press(4); assert.equal(await asked(), 0); assert.deepEqual(await menu(), [1, ""], "triangle shows Steam's menu"); await page.evaluate(() => window.__menu.CloseSideMenus());
    await page.evaluate(() => window.__menu.OpenSideMenu(2)); assert.equal(await asked(), 0, "the quick access menu is left alone"); await page.evaluate(() => window.__menu.CloseSideMenus());
    // black lies over Steam's own page as long as the game is in front of it: it is there before Steam tells that the game is over
    { const under = () => page.locator(".psp-xmb-under").count(), top = () => page.evaluate(() => { const e = document.querySelector(".psp-xmb-under"), r = e?.getBoundingClientRect(); return !!r && r.width === innerWidth && r.height === innerHeight && getComputedStyle(e).backgroundColor === "rgb(0, 0, 0)" && Number(getComputedStyle(e).zIndex) > Number(getComputedStyle(document.querySelector(".psp-xmb-start") ?? document.body).zIndex || 0); });
      const steamPage = (still) => fire("focus", { focusedApp: { appid: 769, windowid: 1 }, rgFocusable: still ? [{ appid: 4084710, windowid: 5 }] : [] }), close = async () => { await page.evaluate(() => window.__menu.CloseSideMenus()); await page.waitForTimeout(550); };
      await close(); await fire("start", 4, "4084710", "LaunchApp"); await focus(4084710); assert.equal(await under(), 1); assert.ok(await top());
      await steamPage(true); assert.equal(await under(), 0, "Steam was opened over the running game"); await page.waitForTimeout(2200); assert.equal(await under(), 0); await focus(4084710); assert.equal(await under(), 1, "back in the game");
      await steam(); assert.deepEqual([await asked(), await under()], [1, 1], "under the question, too"); await press(1); await page.waitForTimeout(700); assert.deepEqual([await asked(), await under()], [0, 1], "after No there is nothing of Steam's to see"); await page.waitForTimeout(1000);
      await steam(); await press(4); assert.deepEqual([await asked(), await under()], [0, 0], "Steam's own menu goes without it"); await page.waitForTimeout(2200); assert.equal(await under(), 0); await close(); assert.equal(await under(), 1);
      await page.evaluate(() => window.__menu.OpenSideMenu(2)); assert.equal(await under(), 0, "so does the quick access menu"); await close(); assert.equal(await under(), 1);
      await page.evaluate(() => window.__keys(true)); assert.equal(await under(), 0, "and Steam's keyboard"); await page.waitForTimeout(2200); assert.equal(await under(), 0); await page.evaluate(() => window.__keys(false)); await page.waitForTimeout(550); assert.equal(await under(), 1);
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("vgp_onbuttondown", { detail: { button: 9 } }))); assert.equal(await under(), 0, "a press on Steam's page shows it"); await steamPage(true); await focus(4084710); assert.equal(await under(), 1);
      // the window goes first, the news of the end follows half a second later; no frame between the two shows Steam's page
      await page.evaluate(() => { window.__bare = 0; const end = performance.now() + 1100, look = () => { if (!document.querySelector(".psp-xmb-under,.psp-xmb-back")) window.__bare++; if (performance.now() < end) requestAnimationFrame(look); }; look(); });
      await steamPage(false); await page.waitForTimeout(500); await page.evaluate(() => { window.__run = window.DFL.Router.MainRunningApp; delete window.DFL.Router.MainRunningApp; }); await fire("life", { unAppID: 4084710, bRunning: false }); await page.waitForTimeout(700);
      assert.equal(await page.evaluate(() => window.__bare), 0, "covered from the first moment on"); assert.deepEqual([await under(), await page.locator(".psp-xmb-back").count()], [0, 1]);
      await page.evaluate(() => window.dispatchEvent(new Event("themehub-game-return"))); await page.waitForTimeout(1000); assert.equal(await page.locator(".psp-xmb-back,.psp-xmb-under").count(), 0, "then the home is there");
      await page.evaluate(() => { window.DFL.Router.MainRunningApp = window.__run; }); await page.waitForTimeout(2200); }
    await page.evaluate(() => window.__pspXmbShell.setButton("steam")); await steam(); assert.equal(await asked(), 0, "the setting turns it off"); assert.deepEqual(await menu(), [1, ""], "Steam's menu is visible again");
    await page.evaluate(() => { window.__menu.CloseSideMenus(); window.__pspXmbShell.setButton("quit"); });
    await steam(); await press(11); await press(1); assert.deepEqual(await page.evaluate(() => window.__steam.ended), ["4084710"], "Yes ends the game"); assert.equal(await page.locator(".psp-xmb-clock").isVisible(), false, "only Please wait... on the black");
    await fire("start", 3, "4084710", "LaunchApp"); await focus(4084710); await page.waitForTimeout(500);
    await page.evaluate(() => { delete window.DFL.Router.MainRunningApp; }); await fire("life", { unAppID: 4084710, bRunning: false });
    const black = () => page.evaluate(() => { const e = document.querySelector(".psp-xmb-back"); return e ? Number(getComputedStyle(e).opacity) : null; });
    assert.equal(await black(), 1, "the way back is covered"); await page.waitForTimeout(700); assert.equal(await black(), 1, "until the home is there");
    await page.evaluate(() => window.dispatchEvent(new Event("themehub-game-return"))); await page.waitForTimeout(250); assert.equal(await black(), 1); await page.waitForTimeout(900); assert.equal(await black(), null, "then it goes");
    assert.equal(await asked(), 0); await page.waitForTimeout(700); assert.deepEqual(await menu(), [0, ""]);
    // ThemeHub loads the theme anew the moment the game is over, while the menu under the question is still open or sliding out
    for (const wait of [0, 350]) {
      await page.evaluate(() => { window.DFL.Router.MainRunningApp = { appid: 4084710, gameid: "4084710" }; }); await steam(); await press(11); await press(1);
      await page.evaluate(() => { const d = document.querySelector("#steam-menu").contentDocument, end = performance.now() + 1100; window.__seen = []; const look = () => { const o = d.documentElement.style.opacity; if (o !== "0") window.__seen.push([window.__menu.m, Math.round(end - performance.now())]); if (performance.now() < end) requestAnimationFrame(look); }; look(); delete window.DFL.Router.MainRunningApp; window.__steam.fire("life", { unAppID: 4084710, bRunning: false }); });
      await page.waitForTimeout(wait); await page.evaluate(() => window.__updateTheme({ theme: "switch" })); await page.waitForTimeout(60); await page.evaluate((a) => window.__updateTheme({ theme: "native", activeTheme: a }), native);
      await page.waitForTimeout(1600); assert.deepEqual(await page.evaluate(() => window.__seen), [], `Steam's menu never shows after a game (${wait} ms)`); await page.waitForTimeout(1200); assert.deepEqual(await menu(), [0, ""], "and is itself again afterwards");
      await steam(); assert.equal(await asked(), 0); assert.deepEqual(await menu(), [1, ""], "Steam's own menu without a game"); await page.evaluate(() => window.__menu.CloseSideMenus());
    }
    // the game was left by its own menu; then the Steam button is pressed at once
    await page.evaluate(() => { window.DFL.Router.MainRunningApp = { appid: 4084710, gameid: "4084710" }; }); await page.waitForTimeout(2200); assert.deepEqual(await menu(), [0, "0"]);
    await page.evaluate(() => { delete window.DFL.Router.MainRunningApp; window.__steam.fire("life", { unAppID: 4084710, bRunning: false }); }); await page.waitForTimeout(300); assert.deepEqual(await menu(), [0, "0"]); await steam(); assert.deepEqual(await menu(), [1, ""], "visible as soon as it is wanted"); await page.evaluate(() => window.__menu.CloseSideMenus());
    // every load of the theme starts its own sound engine, and ends it when it goes
    for (let i = 0; i < 2; i++) {
      await page.locator("[data-psp-xmb]").click({ position: { x: 900, y: 700 } }); await key(page, "ArrowLeft", 250); await key(page, "ArrowRight", 250);
      await page.evaluate(() => window.__updateTheme({ theme: "switch" })); await page.waitForTimeout(100); await page.evaluate((a) => window.__updateTheme({ theme: "native", activeTheme: a }), native); await page.locator("[data-psp-xmb] .dht-xmb-item").first().waitFor(); await page.waitForTimeout(500);
    }
    await page.waitForTimeout(4000); const engines = await page.evaluate(() => window.__audio.map((a) => a.state)); assert.ok(engines.filter((x) => x === "closed").length >= 2 && engines.filter((x) => x !== "closed").length <= 2, `old sound engines are closed: ${engines}`);
    // a new trophy is shown in this look, whoever loaded the theme last; any other notice is left alone
    const toast = () => page.evaluate(() => { window.__toasts = []; const body = { type: "old", props: { unlock: { id: "a", name: "First" }, game: "Hades" } }; window.__toaster.toast({ className: "dht-achievement-toast", body, duration: 5 }); window.__toaster.toast({ title: "x", body }); return window.__toasts.map((d) => [d.body.type !== "old", d.body.props.unlock.name, d.duration]); });
    assert.deepEqual(await toast(), [[true, "First", 5], [false, "First", null]].map((x, i) => (i ? [x[0], x[1], undefined] : x)));
    // leaving the theme takes everything away again
    await page.evaluate(() => window.__updateTheme({ theme: "ps3" })); await page.waitForTimeout(2300);
    assert.deepEqual(await page.evaluate(() => [!!window.__pspXmbShell, Object.keys(window.__menu).join(), Object.values(window.__steam.on).reduce((n, s) => n + s.size, 0)]), [false, "m", 0]);
    assert.equal((await toast())[0][0], false, "another theme has ThemeHub's own notice");
    assert.deepEqual(errors, []);
    console.log("PASS start screen and PS button");
  })(), (async () => {
    // ───── the start-up sequence ─────
    const intro = (page) => page.locator(".dht-psp-startup"), gone = (page, timeout) => intro(page).waitFor({ state: "detached", timeout });
    const again = async (page) => { const mine = await page.evaluate(() => window.__getThemeSettings().activeTheme); await page.evaluate(() => window.__updateTheme({ theme: "switch" })); await page.waitForTimeout(150); await page.evaluate((a) => window.__updateTheme({ theme: "native", activeTheme: a }), mine); await page.locator("[data-psp-xmb] .dht-xmb-item").first().waitFor(); await page.waitForTimeout(300); };
    await Promise.all([(async () => {
      const { page, errors } = await open(false, null, true);
      assert.equal(await intro(page).getAttribute("data-kind"), "drawn"); await page.waitForTimeout(700); await shot(page, "native-startup");
      await gone(page, 6000); assert.equal(await selected(page), "Game");
      await again(page); assert.equal(await intro(page).count(), 0, "once after a start of Steam, not on every return to the home");
      // switched off and on again in the settings: it is shown at once; any button ends it and does nothing else
      await page.locator("[data-psp-xmb]").click({ position: { x: 900, y: 700 } }); await key(page, "ArrowDown"); await key(page, "ArrowUp");
      for (let i = 0; i < 9 && (await selected(page)) !== "Settings"; i++) await key(page, "ArrowLeft", 250);
      const row = async (name) => { const label = () => page.locator('.dht-xmb-item[data-selected="true"]').innerText(); for (let i = 0; i < 14 && !(await label()).includes(name); i++) await key(page, "ArrowDown", 220); assert.ok((await label()).includes(name), name); };
      await row("Theme Settings"); await key(page, "Enter", 600); await row("Startup Screen");
      const choose = async (k) => { await key(page, "Enter", 500); await key(page, k, 200); await key(page, "Enter", 400); };
      await choose("ArrowUp"); assert.equal(await page.evaluate(() => localStorage.getItem("dht-psp-startup")), "off"); assert.equal(await intro(page).count(), 0);
      await choose("ArrowDown"); assert.equal(await page.evaluate(() => localStorage.getItem("dht-psp-startup")), null); assert.equal(await intro(page).count(), 1, "shown after it is switched on");
      await page.waitForTimeout(600); await key(page, "ArrowLeft", 450); assert.equal(await intro(page).count(), 0, "a button ends it"); await row("Startup Screen");
      assert.deepEqual(errors, []);
    })(), (async () => {
      // a video chosen in ThemeHub's own menu inside this theme takes its place; one that cannot be played leaves the drawn one
      for (const good of [true, false]) {
        const { page, errors } = await open(false);
        await page.evaluate(async (good) => {
          let url = "data:video/webm;base64,AAAA";
          if (good) { const c = document.createElement("canvas"); c.width = 64; c.height = 40; const x = c.getContext("2d"), r = new MediaRecorder(c.captureStream(30), { mimeType: "video/webm" }), parts = []; r.ondataavailable = (e) => parts.push(e.data); const done = new Promise((f) => { r.onstop = f; }); r.start(); for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${i * 9},90%,50%)`; x.fillRect(0, 0, 64, 40); await new Promise((f) => setTimeout(f, 30)); } r.stop(); await done; url = URL.createObjectURL(new Blob(parts, { type: "video/webm" })); }
          window.__introVideoUrls = { "0123456789abcdef01234567.webm": url }; delete window.__pspXmbStarted; localStorage.removeItem("dht-psp-startup");
          window.__updateTheme({ skinIntroVideos: { '["psp",""]': "0123456789abcdef01234567.webm" } });
        }, good);
        await again(page); if (good) assert.equal(await intro(page).getAttribute("data-kind"), "video"); else await page.locator('.dht-psp-startup[data-kind="drawn"]').waitFor();
        await gone(page, 7000); assert.deepEqual(errors, []); await page.close();
      }
    })(), (async () => {
      // never over a running game, without animations, or besides ThemeHub's own start picture
      const { page, errors } = await open(false);
      const tries = async (before) => { await page.evaluate((b) => { delete window.__pspXmbStarted; localStorage.removeItem("dht-psp-startup"); new Function(b)(); }, before); await again(page); return intro(page).count(); };
      assert.equal(await tries("const d = { ...window.DFL, Router: { MainRunningApp: { appid: 5 } } }; Object.defineProperty(window, 'DFL', { get: () => d, set() {}, configurable: true })"), 0, "a game runs");
      assert.equal(await tries("delete window.DFL; window.__updateTheme({ animations: false })"), 0, "no animations");
      assert.equal(await tries('window.__updateTheme({ animations: true, startupSplash: "a.bmp" })'), 0, "ThemeHub's own");
      assert.equal(await tries('window.__updateTheme({ startupSplash: "" })'), 1); assert.deepEqual(errors, []);
    })()]);
    console.log("PASS start-up sequence");
  })()]);
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
