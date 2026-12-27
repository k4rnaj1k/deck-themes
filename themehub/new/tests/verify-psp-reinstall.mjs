// PSP look: a game that is deleted and installed again (here or in Steam) is back in every open list by itself, first by date, and starts.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
const run = async (wait) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  const key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }, row = p.locator('.dht-xmb-item[data-selected="true"]'), selected = () => row.getAttribute("data-name");
  const go = async (n, dir) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await key(dir, 260); await p.waitForTimeout(300); };
  const to = async (n) => { for (const d of ["ArrowUp", "ArrowDown"]) for (let i = 0; i < 40 && (await selected()) !== n; i++) await key(d, 60); assert.equal(await selected(), n); await p.waitForTimeout(250); };
  const all = async () => { for (let i = 0; i < 40; i++) await key("ArrowUp", 25); const out = []; for (let i = 0; i < 60; i++) { const n = await selected(); if (out.at(-1) === n) break; out.push(n); await key("ArrowDown", 60); } return out; };
  const steam = (id, on) => p.evaluate(([id, on]) => { window.__libraryGame(id).overview.installed = on; }, [id, on]);
  await p.evaluate(() => { window.__updateTheme({ source: "installed" }); window.__said = []; window.__previewToast = (m) => window.__said.push(m); ((window.SteamClient ??= {}).Installs ??= {}).OpenUninstallWizard = (a) => setTimeout(() => { window.__libraryGame(a[0]).overview.installed = false; }, 300); });
  await go("Video", "ArrowLeft"); await go("Game", "ArrowRight"); await key("Enter", 700);
  const before = await all(), victim = before.at(-3), id = await p.evaluate((n) => window.__getThemeLibrary().games.find((g) => g.name === n).appid, victim);
  // deleted with △, the list stays open
  await to(victim); await key("y", 400); const rows = (await p.locator(".dht-psp-options .dht-menu-item").allInnerTexts()).map((t) => t.trim()); for (let i = 0; i < rows.indexOf("Delete"); i++) await key("ArrowDown", 90); await key("Enter", 500); await key("ArrowLeft", 150); await key("Enter", 1100); await key("Escape", 500);
  assert.ok(!(await all()).includes(victim), "deleted"); if (wait) { await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(4500); }
  const here = await selected(); await steam(id, true); await p.waitForTimeout(4500); // ThemeHub itself has not looked yet
  assert.equal(await selected(), here, "the same row stays selected"); const after = await all(); assert.ok(after.includes(victim), `back in the open list: ${after}`); assert.equal(after.length, before.length);
  assert.equal(after.find((n) => !["Favorites", "RPGs"].includes(n)), victim, "the newest one is the first game");
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(600); await to(victim); await key("y", 400); assert.equal((await p.locator(".dht-psp-options .dht-menu-item").first().innerText()).trim(), "Start"); await key("Escape", 400);
  await key("Enter", 600); assert.deepEqual(await p.evaluate(() => window.__said), [`▶ Launching ${victim}`], "it starts"); assert.deepEqual(errors, []);
  // taken away and put back by Steam itself
  await steam(id, false); await p.waitForTimeout(4500); assert.ok(!(await all()).includes(victim)); await steam(id, true); await p.waitForTimeout(4500); assert.ok((await all()).includes(victim)); assert.deepEqual(errors, []);
};
try { await Promise.all([run(false), run(true)]); console.log("PSP reinstall OK"); } finally { await browser.close(); server.closeAllConnections(); server.close(); }
