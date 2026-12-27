// PSP look: the Memory Stick counts what is installed, non-Steam games can be deleted (with their files, when a plugin does that), and storages have names instead of paths.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { startPreviewServer } from "../preview/server.mjs";
{
  const js = (await build({ entryPoints: ["src/themes/psp/storage.ts"], bundle: true, write: false, format: "esm" })).outputFiles[0].text, { storages, withoutPaths } = await import("data:text/javascript," + encodeURIComponent(js));
  const names = async (...l) => { globalThis.installFolderStore = { MountedInstallFolders: l.map((f, i) => ({ nFolderIndex: i, bIsMounted: true, ...f })) }; return (await storages()).map((s) => s.name); };
  const home = { strDriveName: "/home", strFolderPath: "/home/deck/.local/share/Steam" };
  assert.deepEqual(await names(home, { strDriveName: "/run/media/deck/3f0c-11aa", strFolderPath: "/run/media/deck/3f0c-11aa" }), ["System Storage", "Memory Card"], "a card under its own number");
  assert.deepEqual(await names(home, { strDriveName: "/run/media/mmcblk0p1/SteamLibrary" }), ["System Storage", "Memory Card"]);
  assert.deepEqual(await names(home, { strUserLabel: "/run/media/deck/SD", strDriveName: "SD" }, { strUserLabel: "Big One", strDriveName: "/run/media/deck/x" }, { strFolderPath: "/run/media/deck/y" }, { strFolderPath: "/run/media/deck/z" }), ["System Storage", "SD", "Big One", "Memory Card", "Memory Card 2"], "the user's own name stays");
  assert.equal(withoutPaths("Could not write to /run/media/deck/3f0c/steamapps/x.acf: full"), "Could not write to Memory Card/x.acf: full"); assert.equal(withoutPaths("/run/media/deck/My Card"), "Memory Card"); assert.equal(withoutPaths("/home/deck/Videos"), "System Storage/Videos"); assert.equal(withoutPaths("Not enough free disk space."), "Not enough free disk space.");
}
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url + "?theme=psp&h=800&embed=1&consoleArt=1&bugs=1"); await p.locator(".dht-xmb-item").first().waitFor();
  await p.evaluate(() => { window.__updateTheme({ source: "installed" }); window.__gone = []; window.__there = new Set(window.__getThemeLibrary().games.map((g) => g.appid)); window.appStore.GetAppOverviewByAppID = (id) => (window.__there.has(id) ? window.__libraryGame(id).overview : null); ((window.SteamClient ??= {}).Apps ??= {}).RemoveShortcut = (...a) => { window.__gone.push(a); setTimeout(() => window.__there.delete(a[0]), 700); }; });
  await p.waitForTimeout(600);
  const key = async (k, ms = 120) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }, selected = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name");
  const sub = () => p.evaluate(() => [...document.querySelectorAll(".dht-xmb-item")].map((e) => e.innerText).find((t) => /Memory Stick/.test(t)) ?? ""), count = async () => Number(/(\d+) games?/.exec(await sub())?.[1]);
  await key("ArrowUp"); // (the preview only wakes up at the first press)
  for (let i = 0; i < 12 && !/Memory Stick/.test(await selected()); i++) await key("ArrowDown"); assert.match(await selected(), /Memory Stick/);
  // only what is on this device counts, not what another computer could stream
  const all = await p.evaluate(() => window.__getThemeLibrary().games.length), before = await count(); assert.equal(before, all);
  const away = await p.evaluate(() => { const l = window.__getThemeLibrary().games.filter((g) => !g.shortcut).slice(0, 3); for (const g of l) g.overview.per_client_data = [{ clientid: "0", installed: false }, { clientid: "9", client_name: "PC", installed: true }]; window.__updateTheme({ sort: "alpha" }); return l.map((g) => g.name); });
  await p.waitForTimeout(600); assert.equal(await count(), before - 3, "three are only on another computer");
  // a non-Steam game: asked first, then Steam is told to forget it, and it leaves the list at once
  const page = p.locator(".dht-psp-delete"), rows = p.locator(".dht-psp-options .dht-menu-item"), names = () => p.locator(".dht-xmb-item").allInnerTexts().then((l) => l.map((t) => t.split("\n")[0].trim())), victim = "Dolphin Emulator";
  await key("Enter", 600); const seen = new Set(); for (let i = 0; i < 60; i++) { seen.add(await selected()); if ((await selected()) === victim) break; await key("ArrowDown", 60); } assert.equal(await selected(), victim); await p.waitForTimeout(300);
  const ask = async () => { await key("y", 400); const i = (await rows.allInnerTexts()).findIndex((x) => /^Delete/.test(x.trim())); assert.ok(i > 0, "Delete is in the menu"); for (let k = 0; k < i; k++) await key("ArrowDown", 90); await key("Enter", 500); };
  await ask(); assert.match(await page.innerText(), /delete this game\?/); assert.match(await page.innerText(), /Its files are not deleted\./); assert.equal(await page.locator('[data-selected="true"]').innerText(), "No"); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await key("Enter", 400); assert.deepEqual(await p.evaluate(() => window.__gone), [], "No keeps it"); assert.equal(await selected(), victim);
  await ask(); await key("ArrowLeft", 200); await key("Enter", 400); assert.equal(await page.getAttribute("data-step"), "busy"); await p.waitForTimeout(900); assert.match(await page.innerText(), /Delete completed\./); assert.deepEqual(await p.evaluate(() => window.__gone), [[5001]]);
  await key("Escape", 500); assert.notEqual(await selected(), victim); assert.ok(!(await names()).includes(victim), "it left the list"); await key("ArrowLeft", 600); assert.equal(await count(), before - 4); assert.deepEqual(errors, []);
  const second = "Heroic Launcher"; await key("Enter", 600); for (let i = 0; i < 60 && (await selected()) !== second; i++) await key("ArrowUp", 60); for (let i = 0; i < 60 && (await selected()) !== second; i++) await key("ArrowDown", 60); assert.equal(await selected(), second); await p.evaluate(() => window.__gone.splice(0)); await p.waitForTimeout(300);
  // a plugin that put the game there tells what happens to its files; nothing goes before that is on the screen, and nothing before Steam has let go
  await p.evaluate(() => { window.__files = []; window.__pspXmbPartners = new Map([["bad", { label: "Bad", open() {}, onDelete() { throw new Error("no"); } }], ["other", { label: "Other", open() {}, onDelete: async () => null }], ["shop", { label: "Shop", open() {}, onDelete: (id) => new Promise((r) => { window.__answer = (d) => r(d); window.__files.push(["asked", id]); }) }]]); });
  await ask(); await key("ArrowLeft", 200); await key("Enter", 300); assert.equal(await page.getAttribute("data-step"), "ask", "not before it says what goes"); assert.match(await page.innerText(), /Please wait/); assert.deepEqual(await p.evaluate(() => window.__gone), []);
  await p.evaluate(() => window.__answer({ text: "This also deletes its file (1.35 GB):\nSome Long Game Name, The - Second Part of the Story (Europe) (En,Fr,De,Es,It) (Disc 1).rvz", run: async () => { window.__files.push(["deleted", window.__there.has(5002)]); return "Read-only file system"; } })); await p.waitForTimeout(200);
  assert.match(await page.innerText(), /This also deletes its file \(1\.35 GB\):\s+Some Long Game Name/); assert.ok(!/are not deleted/.test(await page.innerText())); if (process.argv[2]) await p.screenshot({ path: process.argv[2].replace(".png", "-file.png") });
  await key("Escape", 400); assert.deepEqual(await p.evaluate(() => [window.__gone, window.__files]), [[], [["asked", 5002]]], "Back deletes nothing");
  await ask(); await p.evaluate(() => window.__answer({ text: "This also deletes its file:\nx.rvz", run: async () => { window.__files.push(["deleted", window.__there.has(5002)]); return "Read-only file system"; } })); await p.waitForTimeout(150); await key("ArrowLeft", 200); await key("Enter", 1500);
  assert.deepEqual(await p.evaluate(() => window.__files.at(-1)), ["deleted", false], "after Steam"); assert.match(await page.innerText(), /removed, but not its file\.\s+Read-only file system/); if (process.argv[2]) await p.screenshot({ path: process.argv[2].replace(".png", "-wrong.png") }); assert.deepEqual(await p.evaluate(() => window.__gone.splice(0)), [[5002]]);
  await key("Escape", 500); assert.ok(!(await names()).includes(second), "it left the list");
  assert.deepEqual(errors, []);
  console.log("PASS psp-own");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
