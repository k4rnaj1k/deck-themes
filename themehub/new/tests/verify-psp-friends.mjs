// PSP look: friends are a list of the menu itself (never ThemeHub's page), and the profile grades trophies as the game's own list does.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const open = async (init) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); if (init) await p.addInitScript(init);
  await p.route("https://avatars.steamstatic.com/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="184" height="184"><rect width="184" height="184" fill="#a4553c"/><circle cx="92" cy="80" r="40" fill="#f2d7b0"/></svg>' }));
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }; p.shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}-${n}.png` }); };
  p.sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name"); p.folder = () => p.locator('.dht-xmb-parent[data-open="true"]').getAttribute("data-name", { timeout: 1000 }).catch(() => null);
  await p.key("ArrowLeft"); for (let i = 0; i < 10 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== "PlayStation Network"; i++) await p.key("ArrowRight", 230); await p.waitForTimeout(300);
  return p;
};
try {
  await Promise.all([(async () => {
    const hash = "ab".repeat(20), p = await open(`window.friendStore = { allFriends: [["Zed", 0], ["Kaida", 1, "Hades"], ["Orrin", 1], ["Mei", 3], ["Abel", 0]].map(([n, st, g], i) => ({ accountid: 100 + i, nickname: n === "Kaida" ? "Kai" : "", persona: { m_strPlayerName: n, m_ePersonaState: st, get is_online() { return this.m_ePersonaState !== 0 && this.m_ePersonaState !== 7; }, m_strGameExtraInfo: g ?? "", m_unGamePlayedAppID: 0, m_steamid: new (class { constructor() { this.low = i; } GetAccountID() { return 100 + this.low; } })(), m_strAvatarHash: i ? "${hash}" : "0".repeat(40) } })) }`);
    await p.key("ArrowDown"); await p.key("ArrowDown"); assert.equal(await p.sel(), "Friends"); await p.shot("icon"); await p.key("Enter", 700);
    assert.equal(await p.folder(), "Friends"); assert.equal(await p.locator(".dht-destination, .dht-psp-profile").count(), 0); await p.shot("list");
    const names = []; for (let i = 0; i < 5; i++) { names.push(await p.sel()); if (i < 4) await p.key("ArrowDown", 200); } assert.deepEqual(names, ["Kai", "Mei", "Orrin", "Abel", "Zed"], "playing, online, offline");
    await p.shot("last"); for (let i = 0; i < 4; i++) await p.key("ArrowUp", 200); await p.key("Enter", 600);
    assert.match((await p.locator(".dht-psp-info").innerText()).replace(/\s+/g, " "), /Name Kai Online ID Kaida Status Online Playing Hades/); await p.shot("info"); await p.key("Escape", 500);
    await p.key("y", 500); assert.deepEqual((await p.locator(".dht-psp-options .dht-menu-item").allInnerTexts()).map((t) => t.trim()).slice(0, 2), ["Information", "Send Message"]); await p.shot("menu"); await p.key("Escape", 400);
    // one comes online while the list is open: the selected one stays
    await p.evaluate(() => { const f = window.friendStore.allFriends.find((x) => x.persona.m_strPlayerName === "Abel"); f.persona.m_ePersonaState = 1; f.persona.m_strGameExtraInfo = "Balatro"; }); await p.waitForTimeout(6600);
    assert.equal(await p.sel(), "Kai"); await p.key("ArrowUp"); assert.equal(await p.sel(), "Abel");
    // from the profile
    await p.key("ArrowLeft", 500); assert.equal(await p.sel(), "Friends"); await p.key("ArrowUp"); await p.key("Enter", 600); await p.key("y", 600); assert.equal(await p.locator(".dht-psp-profile").count(), 0); assert.equal(await p.folder(), "Friends"); await p.key("ArrowLeft", 500); assert.equal(await p.sel(), "Friends");
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    const p = await open(`window.friendStore = { allFriends: [] }`); await p.key("ArrowDown"); await p.key("ArrowDown"); await p.key("Enter", 600); assert.equal(await p.sel(), "There are no friends."); await p.key("Enter"); assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    // a long list: only the rows around the screen exist, however far one goes, and one that is read again keeps the selected friend
    const p = await open(`class Id { constructor(i) { this.low = i; } } window.friendStore = { allFriends: Array.from({ length: 600 }, (_, i) => ({ accountid: 7000 + i, persona: { m_strPlayerName: "Friend " + String(i).padStart(3, "0"), m_ePersonaState: 0, is_online: false, m_steamid: new Id(i), m_strAvatarHash: i.toString(16).padStart(40, "a") } })) }`);
    await p.key("ArrowDown"); await p.key("ArrowDown"); await p.key("Enter", 700); for (let i = 0; i < 40; i++) await p.key("ArrowDown", 50); await p.waitForTimeout(400);
    assert.equal(await p.locator('.dht-xmb-item[data-selected="true"]').count(), 1); assert.equal(await p.sel(), "Friend 040"); const rows = await p.locator(".dht-xmb-item").count(); assert.ok(rows < 26, `${rows} rows`);
    await p.evaluate(() => { const x = window.friendStore.allFriends[300].persona; x.is_online = true; x.m_ePersonaState = 1; }); await p.waitForTimeout(5400); assert.equal(await p.sel(), "Friend 040"); await p.key("ArrowUp"); assert.equal(await p.sel(), "Friend 039");
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => {
    // Steam had no shares yet when the profile was filled: it was kept like that although the game's own list knew better
    const p = await open(() => { window.__share = 0; const apps = ((window.SteamClient ??= {}).Apps ??= {}); apps.GetMyAchievementsForApp = async () => ({ data: { rgAchievements: [1, 2, 3].map((i) => ({ strID: `a${i}`, strName: `A${i}`, bAchieved: true, rtUnlocked: i, flAchieved: window.__share ? [0, 5, 20, 60][i] : 0 })) } }); });
    const cups = () => p.locator('.dht-psp-profile-row[data-selected="true"] [data-grade]').evaluateAll((l) => Object.fromEntries(l.map((e) => [e.dataset.grade, Number(e.textContent)])));
    await p.key("ArrowDown"); await p.key("Enter", 2500); assert.deepEqual(await cups(), {}, "no grades are made up");
    await p.evaluate(() => { window.__share = 1; const real = Date.now, shift = 6 * 60_000; Date.now = () => real() + shift; }); await p.key("Enter", 700); await p.key("Escape", 500); assert.deepEqual(await cups(), { gold: 1, silver: 1, bronze: 1 }, "the same as in the game's own list");
    await p.key("Escape", 500); await p.key("Enter", 2500); assert.deepEqual(await p.locator(".dht-psp-profile-trophies [data-grade=silver]").innerText(), await p.locator(".dht-psp-profile-trophies [data-grade=gold]").innerText(), "the other games are asked for again"); assert.notEqual((await p.locator(".dht-psp-profile-trophies [data-grade=silver]").innerText()).trim(), "1");
    assert.deepEqual(p.errors, []); await p.close();
  })()]);
  console.log("PASS PSP friends and trophy grades");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
