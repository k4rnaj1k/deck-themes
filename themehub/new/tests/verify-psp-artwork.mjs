// PSP look: pictures from SteamGridDB (off until a key is entered), its plugin's page in the △ menu, and the order of the games.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2], KEY = "0123456789abcdef0123456789ABCDEF";
const svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215" fill="${c}"/><text x="90" y="120" font-size="60" fill="#fff">GRID</text></svg>`;
const open = async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.route("https://cdn2.steamgriddb.com/**", (r) => r.fulfill({ contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(/hero/.test(r.request().url()) ? "#406" : "#064") }));
  await p.addInitScript(() => {
    window.__grid = [];
    window.__testGrid = async (path, key) => {
      window.__grid.push(path); const j = (status, data) => ({ status, ok: status < 300, json: async () => ({ success: status < 300, data }) });
      if (key !== "0123456789abcdef0123456789abcdef") return j(401);
      const id = /\/(\d+)\?/.exec(path)?.[1], kind = path.split("/")[0];
      return j(200, [{ url: `https://evil.example/${id}.png` }, { url: `https://cdn2.steamgriddb.com/${kind}/${id}.png`, thumb: `https://cdn2.steamgriddb.com/thumb-${kind}/${id}.png` }]);
    };
  });
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  p.cat = async (n, dir) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await p.key(dir, 260); await p.waitForTimeout(300); };
  p.sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name");
  p.to = async (n) => { for (let i = 0; i < 12 && (await p.sel()) !== n; i++) await p.key("ArrowDown", 180); assert.equal(await p.sel(), n); };
  await p.cat("Video", "ArrowLeft"); // (the very first presses only wake the page)
  p.shot = (n) => shots && p.screenshot({ path: `${shots}-${n}.png` });
  return p;
};
/** SELECT → Sort Games (its last line) */
const sort = async (p) => { await p.evaluate(() => { const e = new CustomEvent("vgp_onbuttondown", { detail: { button: 13 }, bubbles: true, cancelable: true }); document.querySelector(".dht-xmb-item").dispatchEvent(e); }); await p.waitForTimeout(400); const n = await p.locator(".dht-psp-choice [role=button]").count(); for (let i = 1; i < n; i++) await p.key("ArrowDown", 90); await p.key("Enter", 500); };
try {
  await Promise.all([(async () => {
    const p = await open(), icon = () => p.locator('.dht-xmb-item[data-selected="true"] .dht-smart-art img').getAttribute("src"), firstGame = async () => { for (let i = 0; i < 9 && !(await p.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await p.key("ArrowDown", 200); };
    await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); await firstGame(); await p.waitForTimeout(700);
    assert.doesNotMatch(await icon(), /steamgriddb/); assert.deepEqual(await p.evaluate(() => window.__grid), [], "nothing is asked before it is turned on");
    await p.key("ArrowLeft", 400); await p.cat("Settings", "ArrowLeft"); await p.to("Theme Settings"); await p.key("Enter", 500); await p.to("Artwork"); await p.shot("setting");
    await p.key("Enter", 400); await p.key("ArrowDown"); await p.key("Enter", 600);
    const box = p.locator(".dht-psp-text input"), note = p.locator(".dht-psp-text-note"); assert.equal(await box.count(), 1, "it asks for the key"); await p.shot("key");
    await box.fill("abc"); await box.press("Enter"); await p.waitForTimeout(300); assert.match(await note.innerText(), /32 characters/);
    await box.fill("f".repeat(32)); await box.press("Enter"); await p.waitForTimeout(400); assert.match(await note.innerText(), /did not accept/); assert.equal(await p.evaluate(() => localStorage.getItem("dht-psp-sgdb-key")), null);
    await box.fill(KEY); await box.press("Enter"); await p.waitForTimeout(500); assert.equal(await box.count(), 0); assert.match(await p.locator('.dht-xmb-item[data-selected="true"]').innerText(), /SteamGridDB/);
    await p.key("ArrowLeft", 400); await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); await firstGame(); await p.waitForTimeout(3000);
    assert.match(await icon(), /^https:\/\/cdn2\.steamgriddb\.com\/thumb-grids\//, "its small picture, from its own server only");
    assert.match(await p.locator(".dht-xmb-game-backdrop .dht-game-hero img").first().getAttribute("src"), /cdn2\.steamgriddb\.com\/heroes/); await p.shot("grid");
    const n = await p.evaluate(() => window.__grid.length); await p.key("ArrowLeft", 400); await p.key("Enter", 900); assert.equal(await p.evaluate(() => window.__grid.length), n, "kept, not asked again");
    // back to Steam's pictures
    await p.key("ArrowLeft", 400); await p.cat("Settings", "ArrowLeft"); await p.to("Theme Settings"); await p.key("Enter", 500); await p.to("Artwork"); await p.key("Enter", 400); await p.key("ArrowUp"); await p.key("Enter", 500);
    await p.key("ArrowLeft", 400); await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); await firstGame(); await p.waitForTimeout(1500); assert.doesNotMatch(await icon(), /steamgriddb/); assert.equal(await p.locator('.dht-xmb-game-backdrop img[src*="steamgriddb"]').count(), 0);
    assert.deepEqual(p.errors, []);
  })(), (async () => {
    const p = await open(), games = async () => { for (let last; last !== (last = await p.sel()); ) for (let i = 0; i < 4; i++) await p.key("ArrowUp", 50); const seen = []; for (let still = 0; still < 2;) { for (const n of await p.locator(".dht-xmb-item").evaluateAll((e) => e.filter((x) => x.querySelector(".dht-xmb-game-icon")).map((x) => x.dataset.name))) if (!seen.includes(n)) seen.push(n); const at = await p.sel(); await p.key("ArrowDown", 60); still = at === (await p.sel()) ? still + 1 : 0; } return seen; };
    await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); const before = await games(); await p.key("ArrowLeft", 400);
    await p.key("y", 400); const items = p.locator(".dht-psp-options .dht-menu-item"), names = async () => (await items.allInnerTexts()).map((x) => x.trim()), pick = async (n) => { if (n !== "More" && !(await names()).includes(n)) await pick("More"); const i = (await names()).indexOf(n); assert.ok(i >= 0, `${n} is in the menu: ${await names()}`); for (let k = 0; k < i; k++) await p.key("ArrowDown", 90); await p.key("Enter", 400); };
    await p.key("Escape", 400); await sort(p); assert.match(await p.locator(".dht-psp-choice").innerText(), /Date Installed[\s\S]*Last Played[\s\S]*Name[\s\S]*Play Time/); await p.shot("sort"); await p.key("ArrowDown"); await p.key("ArrowDown"); await p.key("Enter", 400); assert.deepEqual((await p.locator(".dht-psp-choice [role=button]").allInnerTexts()), ["A to Z", "Z to A"], "each order has its directions"); await p.shot("direction"); await p.key("Enter", 500);
    await p.key("Enter", 700); const sorted = await games(); assert.notDeepEqual(sorted, before); assert.deepEqual(sorted, [...before].sort((a, b) => a.localeCompare(b)), "by name");
    // from a game: the open list follows, the same game stays selected; the plugin's page only when the plugin is there
    const at = await p.sel(); await p.key("y", 400); await pick("More"); assert.ok(!(await names()).includes("Change Artwork")); await p.key("Escape", 300); await p.key("Escape", 300); await sort(p); await p.key("Enter", 400); await p.key("ArrowDown"); await p.key("Enter", 500); assert.equal(await p.sel(), at);
    await p.key("ArrowLeft", 400); await p.key("Enter", 700); assert.deepEqual(await games(), [...sorted].reverse(), "Z to A");
    // the direction has its own line in the settings, too
    await p.key("ArrowLeft", 400); await p.cat("Settings", "ArrowLeft"); await p.to("Theme Settings"); await p.key("Enter", 500); await p.to("Sort Direction"); assert.match(await p.locator('.dht-xmb-item[data-selected="true"]').innerText(), /Z to A/);
    const row = () => p.locator('.dht-xmb-item[data-selected="true"]').innerText(); await p.key("Enter", 400); await p.key("ArrowUp"); await p.key("Enter", 400); assert.match(await row(), /A to Z/, "the open list shows the new value"); await p.key("Enter", 400); await p.key("ArrowDown"); await p.key("Enter", 400); assert.match(await row(), /Z to A/);
    await p.key("ArrowLeft", 400); await p.cat("Game", "ArrowRight"); await p.key("Enter", 700); await games(); const at2 = await p.sel();
    await sort(p); await p.key("ArrowUp"); await p.key("ArrowUp"); await p.key("Enter", 400); await p.key("Escape", 400); assert.match(await p.locator('.dht-psp-choice [data-selected="true"]').innerText(), /Date Installed/, "back to the orders"); await p.key("Enter", 400); await p.key("Enter", 500); assert.equal(await p.sel(), at2);
    await p.evaluate(() => window.__previewLoadedPlugins(["SteamGridDB"])); await p.key("y", 400); await pick("More"); assert.ok((await names()).includes("Change Artwork")); await p.key("Escape", 300); await p.key("Escape", 300);
    await p.key("ArrowLeft", 400); await p.key("Enter", 700); assert.deepEqual(await games(), before, "installed order again");
    assert.deepEqual(p.errors, []);
  })()]);
  console.log("PASS PSP artwork and order");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
