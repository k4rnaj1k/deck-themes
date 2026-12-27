// PSP look: options menu, game list, news in the store, profile, turning a photo, and pictures that keep their title.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch();
const open = async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000);
  p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.addInitScript(() => { window.__testLevel = 27; window.__testNews = [0, 1, 2].map((i) => ({ id: `n${i}`, appid: 1145360, game: "Hades", title: `Update ${i}`, text: "Line\n".repeat(60), date: 1790000000 - i * 86400 })); });
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  p.cat = async (n, dir) => { for (let i = 0; i < 10 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await p.key(dir, 230); await p.waitForTimeout(300); };
  await p.key("ArrowLeft", 250); await p.key("ArrowRight", 400);
  return p;
};
const box = (l) => l.boundingBox();
try {
  await Promise.all([(async () => {
    const p = await open(); await p.cat("Game", "ArrowRight");
    if (!(await p.locator(".dht-xmb-game-icon").count())) await p.key("Enter", 700);
    for (let i = 0; i < 3; i++) await p.key("ArrowDown", 250);
    await p.waitForTimeout(400);
    // the list: room between the pictures, smaller with their distance
    const r = await p.locator(".dht-xmb-item .dht-xmb-game-icon").evaluateAll((e) => e.map((x) => { const b = x.getBoundingClientRect(); return [b.top, b.bottom, b.width, !!x.closest('[data-selected="true"]')]; }).sort((a, b) => a[0] - b[0]));
    const s = r.findIndex((x) => x[3]), below = r.slice(s);
    assert.ok(below.length >= 4); for (let i = 1; i < 4; i++) { assert.ok(below[i][0] - below[i - 1][1] >= 8, `space ${i}`); assert.ok(below[i][2] < below[i - 1][2] - 3, `smaller ${i}`); }
    assert.ok(r[s][0] - r[s - 1][1] >= 8);
    await p.key("y", 500);
    const m = await box(p.locator(".dht-psp-options"));
    assert.ok(Math.abs(m.width - 1280 / 3) < 2 && Math.abs(m.x + m.width - 1280) < 1 && m.height === 800, "a third of the screen");
    assert.equal(await p.locator(".dht-xmb-statusbox").evaluate((e) => getComputedStyle(e).opacity), "0", "no clock beside the menu");
    const rows = p.locator(".dht-psp-options .dht-menu-item"), first = await box(rows.first()), icon = r[s];
    assert.ok(first.y + first.height / 2 > icon[0] && first.y < icon[1], "the first line stands beside the game");
    assert.equal(await p.locator('.dht-psp-options [data-selected="true"]').count(), 1);
    // no button letters anywhere
    assert.equal(await p.locator('.dht-psp-options >> text=/^[ABXY]$/').count(), 0);
    const names = await rows.allInnerTexts(); for (let i = 0; i < names.findIndex((n) => /^More/.test(n)); i++) await p.key("ArrowDown", 90);
    await p.key("Enter", 500); assert.ok(await p.locator(".dht-menu-item").count(), "a submenu opens");
    assert.deepEqual(p.errors, []);
  })(), (async () => {
    const p = await open(); await p.cat("PlayStation Network", "ArrowRight");
    assert.equal(await p.locator('.dht-xmb-item[data-name="What\'s New"]').count(), 0, "the news is in the store only");
    await p.key("Enter", 2600);
    assert.equal(await p.locator(".dht-psp-store-news").count(), 3); assert.ok(await p.evaluate(() => document.fonts.check('16px "PSP XMB"')), "the store's font is loaded");
    await p.key("ArrowRight"); for (let i = 0; i < 5 && !(await p.locator('.dht-psp-store-news[data-selected="true"]').count()); i++) await p.key("ArrowDown", 150);
    await p.key("Enter", 600); assert.match(await p.locator(".dht-psp-store-article").innerText(), /Update \d[\s\S]*Hades[\s\S]*Line/);
    await p.key("ArrowDown", 500); assert.ok(await p.locator(".dht-psp-store-article").evaluate((e) => [...e.children].some((c) => c.scrollTop > 10)), "it scrolls");
    await p.key("ArrowUp", 500); await p.key("Escape", 500); assert.equal(await p.locator(".dht-psp-store-article").count(), 0);
    await p.key("Escape", 300); await p.key("Enter", 500); assert.equal(await p.locator(".dht-psp-store").count(), 0);
    await p.key("ArrowDown", 400); assert.equal(await p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name"), "Account");
    await p.key("Enter", 700);
    assert.match(await p.locator(".dht-psp-profile-level").innerText(), /27/); assert.ok(await p.locator(".dht-psp-profile-row").count() >= 3);
    await p.key("ArrowDown"); const g = (await p.locator('.dht-psp-profile-row[data-selected="true"]').innerText()).split("\n")[0]; await p.key("Enter", 600);
    assert.equal(await p.locator(".dht-psp-profile-name").innerText(), g); assert.ok(await p.locator(".dht-psp-profile-trophy").count() >= 3);
    await p.key("Escape"); assert.ok(await p.locator(".dht-psp-profile-row").count()); await p.key("Escape", 400); assert.equal(await p.locator(".dht-psp-profile").count(), 0);
    assert.deepEqual(p.errors, []);
  })(), (async () => {
    // Steam knows the progress of some games only (every third is missing here): a ring turns while those are asked for, and what was found is kept
    const p = await open();
    await p.evaluate(() => {
      window.__asked = 0; const apps = ((window.SteamClient ??= {}).Apps ??= {});
      apps.GetMyAchievementsForApp = async () => { window.__asked++; await new Promise((r) => setTimeout(r, 1500)); return { data: { rgAchievements: [1, 2, 3, 4].map((i) => ({ strID: `a${i}`, strName: `A${i}`, bAchieved: i < 4, rtUnlocked: i, flAchieved: [0, 4.2, 25, 61.5, 0.01][i] })) } }; };
    });
    const cups = (at) => p.locator(at).evaluateAll((l) => Object.fromEntries(l.map((e) => [e.dataset.grade, Number(e.textContent)])));
    const trophies = async () => Number((await p.locator(".dht-psp-profile").innerText()).match(/(\d+)\s*Trophies/)[1]);
    await p.cat("PlayStation Network", "ArrowRight"); await p.key("ArrowDown", 200); await p.key("Enter", 300);
    assert.equal(await p.locator(".dht-psp-profile .dht-psp-spinner").count(), 1, "a loading ring"); 
    await p.waitForTimeout(9500); assert.equal(await p.locator(".dht-psp-profile .dht-psp-spinner").count(), 0); const after = await trophies(), asked = await p.evaluate(() => window.__asked);
    assert.ok(asked > 3 && after === asked * 3, `every game comes in: ${after} ${asked}`);
    const home = await cups(".dht-psp-profile-trophies [data-grade]"); assert.deepEqual(home, { platinum: 0, gold: asked, silver: asked, bronze: asked }, "graded by rarity");
    assert.deepEqual(await cups('.dht-psp-profile-row[data-selected="true"] [data-grade]'), { gold: 1, silver: 1, bronze: 1 });
    await p.key("Enter", 600); assert.deepEqual(await cups(".dht-psp-profile-trophies [data-grade]"), { platinum: 0, gold: 1, silver: 1, bronze: 1 });
    assert.deepEqual(await p.locator(".dht-psp-profile-share").allInnerTexts(), ["61.5% of players", "25.0% of players", "4.2% of players", "0.1% of players"]);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}-trophies.png` });
    await p.key("Escape", 300); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}-profile.png` });
    await p.key("Escape", 400); await p.key("Enter", 200); assert.equal(await trophies(), after, "at once the next time"); assert.equal(await p.evaluate(() => window.__asked), asked);
    assert.deepEqual(p.errors, []);
  })(), (async () => {
    const p = await open(); await p.cat("Photo", "ArrowLeft"); for (let i = 0; i < 3 && !(await p.locator(".dht-psp-photo").count()); i++) await p.key("Enter", 700);
    await p.key("y", 400); await p.key("ArrowDown"); for (let i = 0; i < 9 && !/Rotate Right/.test(await p.locator(".dht-psp-panel-name").innerText()); i++) await p.key("ArrowRight", 130);
    const img = p.locator(".dht-psp-photo > img"), at = () => img.evaluate((e) => [e.style.width, e.style.height]), before = await at(), flat = await box(img);
    for (let i = 1; i <= 4; i++) {
      await p.key("Enter", 400); assert.deepEqual(await at(), before, "the picture keeps its shape while it turns");
      const b = await box(img); if (i % 2 === 0) assert.ok(Math.abs(b.width - flat.width) < 1);
      assert.match(await img.evaluate((e) => e.style.transform), new RegExp(`rotate\\(${i * 90}deg\\)`));
    }
    assert.deepEqual(p.errors, []);
  })(), (async () => {
    const code = (await build({ stdin: { contents: 'export * from "./src/themes/psp/art"; export { plain } from "./src/themes/psp/markup"; import { usePspArt } from "./src/themes/psp/art"; import * as React from "react"; import { createRoot } from "react-dom/client"; export function art(g) { const d = document.createElement("div"); createRoot(d).render(React.createElement(() => { window.__art = usePspArt(g); return null; })); }', resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false, format: "iife", globalName: "A", define: { "process.env.NODE_ENV": '"production"' }, alias: { "@decky/api": "./preview/stubs/api.ts", "@decky/ui": "./preview/stubs/ui.tsx" } })).outputFiles[0].text;
    const p = await browser.newPage(); await p.goto(`${url}?embed=1`); await p.addScriptTag({ content: code });
    const r = await p.evaluate(async () => {
      const pic = async (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#246"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; draw(x); const i = new Image(); i.src = c.toDataURL(); await i.decode(); return A.lookAt(i); };
      const text = (t, x, y, s) => (c) => { c.font = `900 ${s}px sans-serif`; c.fillText(t, x, y); };
      const right = await pic(920, 430, text("TITLE", 620, 240, 80)), wide = await pic(920, 430, text("A VERY LONG TITLE", 20, 240, 95)), tall = await pic(600, 900, text("NAME", 150, 820, 110)), empty = await pic(920, 430, () => {});
      window.__testArt = (ids) => ({ response: { store_items: ids.map((appid) => ({ appid, assets: { asset_url_format: `steam/apps/${appid}/\${FILENAME}?t=12`, main_capsule: "abc/capsule_616x353.jpg", library_hero: "def/library_hero.jpg", header: "ghi/header.jpg" } })) } });
      A.art({ appid: 4084710, gameid: "4084710", name: "New", art: { hero: ["https://old/library_hero.jpg"], logo: [], landscape: ["https://old/header.jpg"], portrait: [] } });
      await new Promise((f) => setTimeout(f, 500));
      return { right: A.cropFor(right, 1.8, true), square: A.cropFor(right, 1, true), wide: A.cropFor(wide, 1.8, true), cover: A.cropFor(wide, 1.8, false), tall: A.cropFor(tall, 1.8, true), empty: A.cropFor(empty, 1.8, true), art: window.__art,
        text: A.plain("[h1]Hi[/h1][p]a &amp; b[/p][list][*]one[/list][img]{STEAM_CLAN_IMAGE}/1/x.png[/img]") };
    });
    assert.equal(r.right.scale, 1); assert.ok(parseFloat(r.right.position) > 60, "moves towards a title on the right"); assert.equal(r.square.scale, 1); assert.ok(parseFloat(r.square.position) > 85);
    assert.ok(r.wide.scale < 0.95 && r.wide.scale > 0.8, "a title as wide as the picture is shown whole"); assert.equal(r.cover.scale, 1);
    assert.ok(parseFloat(r.tall.position.split(" ")[1]) > 80, "a cover's title at the bottom"); assert.equal(r.empty.position, "50% 50%");
    assert.equal(r.art.game.art.hero[0], "https://shared.steamstatic.com/store_item_assets/steam/apps/4084710/def/library_hero.jpg?t=12", "newer games' backgrounds are found"); assert.match(r.art.icon[0], /abc\/capsule_616x353/);
    assert.equal(r.text, "Hi\n\na & b\n\n• one");
  })()]);
  console.log("PASS PSP extras");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
