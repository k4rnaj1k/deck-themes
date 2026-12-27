// PSP look: how the △ menu, the value lists, their glow and the information page look and move (6.61), trailers in the console's
// player, and the games in the order they were really installed.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const open = async (init) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  if (init) await p.addInitScript(init);
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  p.cat = async (n, dir) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await p.key(dir, 260); await p.waitForTimeout(300); };
  p.sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name");
  p.to = async (n) => { for (let i = 0; i < 12 && (await p.sel()) !== n; i++) await p.key("ArrowDown", 180); assert.equal(await p.sel(), n); };
  await p.cat("Video", "ArrowLeft"); // (the very first presses only wake the page)
  p.shot = (n) => shots && p.screenshot({ path: `${shots}-${n}.png` });
  return p;
};
const opacity = (l) => l.evaluate((e) => +getComputedStyle(e).opacity), x = async (l) => (await l.boundingBox()).x;
const firstGame = async (p) => { for (let i = 0; i < 14 && !(await p.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await p.key("ArrowDown", 200); };
/** SELECT → Sort Games (its last line) */
const sort = async (p) => { await p.evaluate(() => { const e = new CustomEvent("vgp_onbuttondown", { detail: { button: 13 }, bubbles: true, cancelable: true }); document.querySelector(".dht-xmb-item").dispatchEvent(e); }); await p.waitForTimeout(400); const n = await p.locator(".dht-psp-choice [role=button]").count(); for (let i = 1; i < n; i++) await p.key("ArrowDown", 90); await p.key("Enter", 500); };
try {
  await Promise.all([(async () => {
    const p = await open(), cur = p.locator('.dht-xmb-item[data-selected="true"]'), hint = p.locator(".dht-xmb-optionshint"), u = Math.min(1280 / 480, 800 / 272) * 0.85;
    await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); await firstGame(p); assert.equal(await opacity(hint), 0); await p.waitForTimeout(2400);
    assert.equal(await opacity(hint), 1); const h = await hint.boundingBox(); assert.ok(Math.abs(1280 - h.x - h.width - 5 * u) < 2 && Math.abs(h.height - 20.5 * u) < 2 && Math.abs(h.width - 82 * u) < 8 * u, `the hint's box: ${JSON.stringify(h)} for ${u}`); await p.shot("hint");
    const x0 = await x(cur), names = async () => (await p.locator(".dht-psp-options .dht-menu-item").allInnerTexts()).map((t) => t.trim()), pick = async (n) => { if (n !== "More" && !(await names()).includes(n)) await pick("More"); const i = (await names()).indexOf(n); assert.ok(i >= 0, `${n}: ${await names()}`); for (let k = 0; k < i; k++) await p.key("ArrowDown", 90); await p.key("Enter", 500); };
    await p.keyboard.press("y"); await p.waitForTimeout(60); const early = await p.locator(".dht-psp-options").evaluate((e) => [+getComputedStyle(e).opacity, new DOMMatrix(getComputedStyle(e).transform).e]); assert.ok(early[0] < 0.95 && early[1] < 60 * u, `the panel fades in close to its place: ${early}`);
    await p.waitForTimeout(500); assert.ok(Math.abs(x0 - (await x(cur)) - 20 * u) < 2, "the menu moves 20 to the left"); assert.equal(await opacity(hint), 0); assert.equal(await opacity(p.locator(".dht-xmb-statusbox")), 0);
    assert.ok(Math.abs((await opacity(p.locator('.dht-xmb-item[data-selected="false"]').first())) - 0.42) < 0.02, "the others dim"); await p.key("ArrowDown", 60); await p.shot("menu");
    assert.match(await p.locator(".dht-psp-options .dht-psp-rowbar").evaluate((e) => getComputedStyle(e).animation), /1\.2s linear -0\.6s infinite/, "the glow is at its brightest after a move");
    await p.keyboard.press("Escape"); await p.waitForTimeout(70); assert.equal(await p.locator(".dht-psp-ghost").count(), 1, "the panel fades away"); await p.waitForTimeout(500);
    assert.equal(await p.locator(".dht-psp-ghost, .dht-psp-options").count(), 0); assert.ok(Math.abs(x0 - (await x(cur))) < 1); assert.equal(await opacity(p.locator('.dht-xmb-item[data-selected="false"]').first()), 1); assert.equal(await opacity(p.locator(".dht-xmb-statusbox")), 1);
    // from the menu to a list: one panel, nothing moves back in between
    await sort(p); assert.equal(await p.locator(".dht-psp-ghost").count(), 0); assert.ok(Math.abs(x0 - (await x(cur)) - 20 * u) < 2); await p.key("Escape", 300); assert.equal(await p.locator(".dht-psp-choice [role=button]").count(), 4, "back to what SELECT opened"); await p.key("Escape", 500);
    // the information page: in the middle of the screen as on the console, and no trailer goes on behind it
    await p.evaluate(() => window.__updateTheme({ trailers: { ...window.__getThemeSettings().trailers, preview: true } })); await p.waitForTimeout(3600); assert.equal(await cur.locator("video").count(), 1, "the icon's trailer");
    await p.key("y", 400); await pick("Information"); assert.equal(await p.locator(".dht-xmb-item video").count(), 0, "it stops"); await p.shot("info");
    const back = await p.locator(".dht-psp-info-back").boundingBox(); assert.ok(Math.abs(back.x - 640 - 21 * u) < 2, "Back stands where the console has it"); await p.key("Escape", 500);
    // trailers: ○, never B
    await p.key("y", 400); await pick("Watch Trailer"); await p.locator(".dht-psp-video").waitFor(); assert.equal(await p.locator(".dht-psp-video-back").innerText(), "Back"); assert.equal(await p.locator('.dht-psp-video-back [aria-label="Circle"]').count(), 1); assert.equal(await p.locator(".dht-media").count(), 0); await p.shot("trailer");
    await p.key("Escape", 500); assert.equal(await p.locator(".dht-psp-video").count(), 0); assert.ok(await cur.locator(".dht-xmb-game-icon").count()); assert.deepEqual(p.errors, []);
  })(), (async () => {
    // the folder's oldest entry is the date: not the day the game was bought, and not the last update
    const p = await open(() => {
      window.__asked = []; const at = (id) => 1.7e9 + ((id * 7919) % 9973) * 1000; window.__at = at;
      window.appDetailsStore = { GetAppDetails: (id) => ({ strInstallFolder: `/home/deck/.local/share/Steam/steamapps/common/Game ${id}` }) };
      window.DeckyBackend = { call: async (route, dir) => { window.__asked.push([route, dir]); const id = +/(\d+)$/.exec(dir)[1]; return { files: [{ created: at(id) + 5e6 }, { created: at(id) }, { created: 0 }] }; } };
    });
    const games = async () => { const seen = []; for (let still = 0; still < 2;) { for (const n of await p.locator(".dht-xmb-item").evaluateAll((e) => e.filter((x) => x.querySelector(".dht-xmb-game-icon")).map((x) => x.dataset.name))) if (!seen.includes(n)) seen.push(n); const s = await p.sel(); await p.key("ArrowDown", 60); still = s === (await p.sel()) ? still + 1 : 0; } return seen; };
    await p.evaluate(() => window.__updateTheme({ source: "installed" })); await p.waitForTimeout(3000);
    const found = await p.evaluate(() => JSON.parse(localStorage.getItem("dht-psp-installed-found-2") ?? "{}")), ids = Object.keys(found); assert.ok(ids.length > 3, "dates were found"); assert.ok(await p.evaluate((f) => Object.entries(f).every(([id, t]) => t === window.__at(+id)), found));
    assert.ok((await p.evaluate(() => window.__asked)).every(([r, d]) => r === "utilities/filepicker_ls" && d.includes("/steamapps/common/")));
    // ThemeHub reads the library again every 30 s: nothing is worked out anew unless something in it changed
    const again = () => p.evaluate(async () => { const f = Storage.prototype.getItem; let n = 0; Storage.prototype.getItem = function (k) { if (k === "dht-psp-installed") n++; return f.call(this, k); }; document.dispatchEvent(new Event("visibilitychange")); await new Promise((r) => setTimeout(r, 400)); Storage.prototype.getItem = f; return n; });
    await p.waitForTimeout(4200); assert.equal(await again(), 0, "the same library"); await p.evaluate(() => { const a = appStore.allApps?.[0] ?? [...appStore.m_mapApps.values()][0]; a.minutes_playtime_forever += 5; }).catch((e) => { p.skip = e.message; }); if (p.skip) console.log("(no app store in the preview: " + p.skip.split("\n")[0] + ")"); else { await p.waitForTimeout(4200); assert.ok((await again()) > 0, "a change is seen"); }
    const times = await p.evaluate(() => JSON.parse(localStorage.getItem("dht-psp-installed"))); assert.ok(ids.filter((i) => times[i] === found[i]).length > 2, "the list uses them");
    await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); const newest = await games(); await p.key("ArrowLeft", 400);
    await p.evaluate(() => { localStorage.setItem("dht-psp-sort", "installed"); localStorage.setItem("dht-psp-sort-turned", "on"); window.__updateTheme({ theme: "switch" }); }); await p.waitForTimeout(600); await p.evaluate(() => window.__updateTheme({ theme: "psp" })); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
    await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); const oldest = await games(); assert.deepEqual(oldest, [...newest].reverse(), "oldest first is the other way round"); assert.deepEqual(p.errors, []);
  })()]);
  console.log("PSP menus OK");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
