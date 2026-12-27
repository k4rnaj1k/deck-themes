// PSP look: the short △ menu of a game, its trophies, and the console's volume display.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const open = async (init) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); if (init) await p.addInitScript(init);
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }; p.shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}-${n}.png` }); };
  p.sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name"); await p.key("ArrowLeft"); await p.key("ArrowRight");
  return p;
};
try {
  await Promise.all([(async () => {
    const p = await open(() => { window.__testSets = async (id) => { window.__setsAsked = (window.__setsAsked ?? 0) + 1; await new Promise((r) => setTimeout(r, 900)); return { response: { achievements: [[1, 89.4, 0], [2, 21.5, 0], [3, 3, 1], [4, 12, 1]].map(([i, p, g]) => ({ internal_name: `A${i}`, player_percent_unlocked: String(p), groupid: g })), groups: [{ groupid: 1, localized_name: "Sea of Sorrow", order: 0, ispublic: true }, { groupid: 0, localized_name: "", order: 0, ispublic: true }, { groupid: 2, localized_name: "Secret", developeronly: true }] } }; }; const apps = ((window.SteamClient ??= {}).Apps ??= {}); apps.GetMyAchievementsForApp = async (id) => (window.__getThemeLibrary?.().all.find((g) => g.name === "Hades")?.gameid === id ? {} : { data: { rgAchievements: [1, 2, 3, 4].map((i) => ({ strID: `a${i}`, strName: `A${i}`, bAchieved: i < 4, rtUnlocked: i, flAchieved: 0 })) } }); });
    await p.key("Enter", 700); for (let i = 0; i < 12 && !(await p.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await p.key("ArrowDown", 200);
    const names = async () => (await p.locator(".dht-psp-options .dht-menu-item").allInnerTexts()).map((t) => t.trim()), pick = async (n) => { const i = (await names()).indexOf(n); assert.ok(i >= 0, `${n}: ${await names()}`); for (let k = 0; k < i; k++) await p.key("ArrowDown", 90); await p.key("Enter", 500); }, game = await p.sel();
    await p.key("y", 450); const all = await names(); assert.deepEqual(all.filter((n) => n !== "Delete"), ["Start", "Trophies", "Information", "More"], "only what is about the game"); await p.shot("menu");
    await pick("More"); const more = await names(); for (const n of ["Watch Trailer", "Steam Options", "Steam Home"]) assert.ok(more.includes(n), `${n}: ${more}`); assert.ok(!more.includes("Sort Games"), "that is in the SELECT menu"); await p.shot("more"); await p.key("Escape", 300); assert.deepEqual(await names(), all, "one level back"); await p.key("Escape", 400);
    await p.key("y", 450); await pick("Trophies"); assert.equal(await p.locator(".dht-psp-profile-trophy").count(), 0, "not all in bronze first"); assert.equal(await p.locator(".dht-psp-spinner").count(), 1); await p.waitForTimeout(900); assert.equal(await p.locator(".dht-psp-profile-name").innerText(), game);
    const rows = async () => (await p.locator(".dht-psp-profile-trophy").evaluateAll((l) => l.map((e) => e.innerText.split("\n")[0] + ":" + e.querySelector("[data-grade]").dataset.grade))).join(), cups = () => p.locator(".dht-psp-profile-trophies [data-grade]").allInnerTexts(), text = () => p.locator(".dht-psp-profile").innerText();
    // Steam's own list says 0% for all of them: the shares come from its public service
    assert.equal(await rows(), "A1:bronze,A2:silver,A3:gold,A4:silver", "earned first, the most common first"); assert.deepEqual(await cups(), ["0", "1", "1", "1"]); assert.ok(!/Friends/.test(await text())); await p.shot("trophies");
    await p.key("x"); assert.equal(await rows(), "A4:silver", "only what is not earned"); assert.match(await text(), /1 not earned[\s\S]*Show All/); await p.shot("unearned");
    await p.key("y", 400); const panel = p.locator(".dht-psp-choice"); assert.deepEqual((await panel.locator("[role=button]").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")), ["All", "Base Game 2/2", "Sea of Sorrow 1/2"]); await p.shot("sets"); await p.key("ArrowDown"); await p.key("Enter", 400);
    assert.match(await text(), /You have earned all trophies of this set/); await p.key("x"); assert.equal(await rows(), "A1:bronze,A2:silver"); assert.match(await text(), /Base Game/);
    await p.key("y", 400); await p.key("ArrowDown"); await p.key("Enter", 400); assert.equal(await rows(), "A3:gold,A4:silver"); assert.match(await text(), /50%\s+1 \/ 2/); await p.shot("set"); assert.equal(await p.evaluate(() => window.__setsAsked), 1, "asked once");
    await p.key("ArrowDown"); await p.key("Escape", 500); assert.equal(await p.locator(".dht-psp-profile").count(), 0, "back to the game, not to the profile"); assert.equal(await p.sel(), game);
    // a game without any says so at once
    await p.key("ArrowDown", 400); assert.equal(await p.sel(), "Hades"); await p.key("y", 450); await pick("Trophies"); await p.waitForTimeout(500); assert.match(await p.locator(".dht-psp-profile").innerText(), /There are no trophies/); await p.key("Escape", 400);
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    const p = await open(() => { window.__on = {}; window.__v = 0.5; const reg = (n) => (f) => { window.__on[n] = f; return { unregister() { delete window.__on[n]; } }; }; ((window.SteamClient ??= {}).System ??= {}).Audio = { GetDevices: async () => ({ activeOutputDeviceId: 3, vecDevices: [{ id: 2, flOutputVolume: 0.1 }, { id: 3, flOutputVolume: window.__v }] }), RegisterForVolumeButtonPressed: reg("press"), RegisterForDeviceVolumeChanged: reg("change") }; });
    const bar = p.locator(".dht-psp-volume"), press = async (v) => { await p.evaluate((x) => { window.__on.press(true); if (x != null) { window.__v = x; window.__on.change(3, 1, x); } }, v); await p.waitForTimeout(120); };
    assert.equal(await bar.count(), 0); await p.evaluate(() => window.__on.change(3, 1, 0.6)); await p.waitForTimeout(150); assert.equal(await bar.count(), 0, "only the buttons show it");
    await press(0.7); assert.equal(await bar.getAttribute("data-level"), "21"); assert.equal(await bar.locator("[data-on]").count(), 21); assert.equal(await bar.locator("> div").count(), 30); await p.shot("volume");
    await p.evaluate(() => window.__on.change(2, 1, 0.1)); await p.waitForTimeout(100); assert.equal(await bar.getAttribute("data-level"), "21", "another device"); await press(0); assert.equal(await bar.getAttribute("data-level"), "0"); await p.shot("mute"); await press(1); await press(null); assert.equal(await bar.getAttribute("data-level"), "30", "also when it cannot get louder");
    // Steam's own bar is not seen beside it
    assert.equal(await p.evaluate(() => { const e = document.createElement("div"); e.className = "WcupY86KdX0-"; document.body.appendChild(e); const v = getComputedStyle(e).visibility; e.remove(); return v; }), "hidden");
    await p.waitForTimeout(2100); assert.equal(await bar.count(), 0, "gone after two seconds");
    await p.evaluate(() => window.__updateTheme({ theme: "switch" })); await p.waitForTimeout(500); assert.deepEqual(await p.evaluate(() => Object.keys(window.__on)), [], "nothing listens on"); assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    // the notice of a new trophy, as Decky draws it: graded like in the trophy list
    const stubs = { name: "stubs", setup(b) { b.onResolve({ filter: /^@decky\/(api|ui)$/ }, (a) => ({ path: resolve(a.path.endsWith("api") ? "preview/stubs/api.ts" : "preview/stubs/ui.tsx") })); } };
    const js = (await build({ stdin: { contents: `import { createRoot } from "react-dom/client"; import { PspTrophyToast } from "./src/themes/psp/trophyToast"; createRoot(document.body.appendChild(document.createElement("div"))).render(<><PspTrophyToast appid={5} unlock={{ id: "a2", name: "The Radiance of a very long name that does not fit in here" }} game="Hollow Knight" /><PspTrophyToast appid={5} unlock={{ id: "a1", name: "Pure Vessel", icon: "https://x.test/i.png" }} /></>);`, loader: "tsx", resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", jsx: "automatic", plugins: [stubs], define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0].text;
    const p = await browser.newPage({ viewport: { width: 440, height: 190 } }), errors = []; p.on("pageerror", (e) => errors.push(e.message)); await p.route("https://x.test/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#6b8"/></svg>' }));
    await p.route("https://t.test/", (r) => r.fulfill({ contentType: "text/html", body: "<body style='background:#345'></body>" })); await p.goto("https://t.test/");
    await p.evaluate(() => { window.SteamClient = { Apps: { GetMyAchievementsForApp: async () => ({ data: { rgAchievements: [{ strID: "a1", strName: "x", bAchieved: true, flAchieved: 4 }, { strID: "a2", strName: "y", bAchieved: true, flAchieved: 22 }] } }) } }; });
    await p.addScriptTag({ content: js }); await p.waitForTimeout(500); const t = p.locator(".dht-psp-trophy-toast"); assert.equal(await t.count(), 2); assert.deepEqual([await t.nth(0).getAttribute("data-grade"), await t.nth(1).getAttribute("data-grade")], ["silver", "gold"]); assert.match(await t.nth(0).innerText(), /You have earned a trophy\./);
    const [a, b] = [await t.nth(0).boundingBox(), await t.nth(0).locator(".dht-psp-trophy-name").boundingBox()]; assert.ok(b.x + b.width <= a.x + a.width, "a long name stays inside"); if (shots) await p.screenshot({ path: `${shots}-toast.png` }); assert.deepEqual(errors, []); await p.close();
  })()]);
  console.log("PASS PSP menu, trophies and volume");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
