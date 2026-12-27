// PSP look: coming back to the menu (from a game, or from Steam's own pages) opens the same folders again, on the same row.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
const open = async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  await p.key("ArrowLeft"); await p.key("ArrowRight"); // (the first key ends the preview's intro)
  p.sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name"); p.catNow = () => p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name");
  p.cat = async (n) => { for (const d of ["ArrowLeft", "ArrowRight"]) for (let i = 0; i < 9 && (await p.catNow()) !== n; i++) await p.key(d, 260); assert.equal(await p.catNow(), n); await p.waitForTimeout(300); };
  p.to = async (n) => { for (const d of ["ArrowDown", "ArrowUp"]) for (let i = 0; i < 14 && (await p.sel()) !== n; i++) await p.key(d, 150); assert.equal(await p.sel(), n); };
  p.cover = () => p.locator(".dht-psp-library-name span").first().innerText({ timeout: 2000 }).catch(() => null);
  p.where = async () => [await p.catNow(), await p.sel(), await p.locator('.dht-xmb-parent[data-open="true"]').getAttribute("data-name", { timeout: 1000 }).catch(() => null)];
  p.away = async (change) => { await p.evaluate(() => window.__updateTheme({ theme: "switch" })); await p.waitForTimeout(400); if (change) await p.evaluate(change); await p.evaluate(() => window.__updateTheme({ theme: "psp" })); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(900); };
  p.same = async (what, change, inside = true) => { const before = await p.where(); await p.away(change); assert.deepEqual(await p.where(), before, what); if (inside) assert.ok(before[2], `${what}: a folder was open`); return before; };
  return p;
};
try {
  await Promise.all([(async () => {
    const p = await open(); await p.cat("Game"); await p.to("Memory Stick™"); await p.key("Enter", 700); for (let i = 0; i < 5; i++) await p.key("ArrowDown", 150);
    const [, game] = await p.same("a game in the Memory Stick");
    await p.key("ArrowDown"); assert.notEqual(await p.sel(), game, "it moves on from there"); await p.same("and that is remembered in turn");
    await p.key("ArrowLeft", 500); assert.equal(await p.sel(), "Memory Stick™"); await p.away(); assert.equal(await p.locator(".dht-xmb-parents").count(), 0, "a closed folder stays closed"); assert.equal(await p.sel(), "Memory Stick™");
    // every folder keeps its row, also after a look into another section, and after ThemeHub has loaded the theme anew
    const left = await p.evaluate(() => globalThis.__pspXmbRows["game/ms"]); assert.ok(left); await p.key("ArrowRight", 500); await p.key("ArrowLeft", 500); await p.key("Enter", 700); assert.ok((await p.sel()) !== game && !!(await p.sel())); const kept = await p.sel(); await p.key("ArrowLeft", 500); await p.key("Enter", 700); assert.equal(await p.sel(), kept, "the folder opens where it was left");
    await p.key("ArrowLeft", 500); await p.to("Library"); await p.key("Enter", 700); await p.key("Enter"); await p.key("ArrowRight"); const inLib = await p.cover(); assert.ok(inLib); await p.key("Escape"); await p.key("Escape", 500); await p.to("Memory Stick™"); await p.key("Enter", 700); assert.equal(await p.sel(), kept, "each its own"); await p.key("ArrowLeft", 500); await p.to("Library"); await p.key("Enter", 700); await p.key("Enter"); assert.equal(await p.cover(), inLib); await p.key("Escape"); await p.key("Escape", 500); await p.to("Memory Stick™");
    // one that was started meanwhile is at another place in the list: the game counts, not the number
    await p.evaluate(() => { const e = new CustomEvent("vgp_onbuttondown", { detail: { button: 13 }, bubbles: true, cancelable: true }); document.querySelector(".dht-xmb-item").dispatchEvent(e); }); await p.waitForTimeout(400); for (let i = 0; i < 3; i++) await p.key("ArrowDown"); await p.key("Enter", 400); await p.key("ArrowDown"); await p.key("Enter", 400); await p.key("Enter", 500);
    await p.key("Enter", 700); for (let i = 0; i < 7; i++) await p.key("ArrowDown", 150); const name = await p.sel(); await p.evaluate((n) => { window.__game = window.__getThemeLibrary().all.find((g) => g.name === n).appid; }, name);
    await p.same("a game that moved up in the list", () => { const o = window.__libraryGame(window.__game).overview; o.rt_last_time_played = o.rt_last_time_played_or_installed = o.rt_last_time_locally_played = Math.floor(Date.now() / 1000); });
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    const p = await open(); await p.cat("Settings"); await p.to("System Settings"); await p.key("Enter", 500); await p.to("Video Cache"); await p.key("Enter", 500); await p.to("Maximum Size"); await p.same("three levels deep"); await p.key("ArrowLeft", 500); assert.equal(await p.sel(), "Video Cache", "the way back is the same");
    await p.key("ArrowLeft", 500); await p.key("ArrowLeft", 500); await p.cat("Photo"); await p.key("Enter", 700); await p.key("Enter", 700); await p.key("ArrowDown"); await p.key("ArrowDown"); await p.same("a picture");
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    const p = await open(); await p.cat("Game"); await p.to("Library"); await p.key("Enter", 700); await p.key("x", 500); await p.keyboard.type("a"); await p.waitForTimeout(300); await p.key("ArrowDown"); await p.key("ArrowRight"); const found = await p.cover(); assert.ok(found); await p.away(); assert.equal(await p.cover(), found, "what a search has found");
    for (let i = 0; i < 5 && (await p.locator(".dht-psp-library").count()); i++) await p.key("Escape", 400); assert.equal(await p.sel(), "Library"); await p.away(); assert.equal(await p.locator(".dht-psp-library").count(), 0, "a closed library stays closed"); await p.cat("Network"); await p.same("a section without an open folder", undefined, false);
    assert.deepEqual(p.errors, []); await p.close();
  })()]);
  console.log("PASS PSP return to the same place");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
