// PSP look: Steam's collections are folders in the Memory Stick, before the games, and SELECT chooses which of them are shown.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { startPreviewServer } from "../preview/server.mjs";
// the order: by installation, not moved by playing
{
  const js = (await build({ entryPoints: ["src/themes/psp/order.ts"], bundle: true, write: false, format: "esm" })).outputFiles[0].text, box = {};
  globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const { noteInstalled, byInstalled, noteDeleted } = await import("data:text/javascript," + encodeURIComponent(js));
  const g = (appid, played, either, bought, installed = true) => ({ appid, installed, overview: { rt_last_time_played: played, rt_last_time_played_or_installed: either, rt_purchased_time: bought } });
  const order = (l, now) => byInstalled(l, noteInstalled(l, now)).map((x) => x.appid).join();
  assert.equal(order([g(1, 900, 900, 100), g(2, 500, 500, 300), g(3, 0, 700, 50), g(4, 0, 0, 10, false)], 1000), "3,2,1,4");
  assert.equal(order([g(3, 2000, 2000, 50), g(1, 2100, 2100, 100), g(2, 500, 500, 300)], 2200), "3,2,1", "playing moves nothing");
  assert.equal(order([g(1, 2100, 2100, 100), g(2, 500, 500, 300), g(3, 2000, 2000, 50), g(5, 0, 2300, 5)], 2400), "5,3,2,1", "a new game comes first");
  const five = (a = true, b = true) => [g(1, 2100, 2100, 100, a), g(2, 500, 500, 300, b), g(3, 2000, 2000, 50, b), g(5, 2600, 2600, 5, b)], when = (l, now, fetched) => byInstalled(l, noteInstalled(l, now, fetched)).filter((x) => x.installed).map((x) => x.appid).join();
  assert.equal(when(five(), 2700), "5,3,2,1");
  // nothing is installed yet when Steam has just started, or a card is out: the days stay
  assert.equal(when(five(false, false), 2800), ""); assert.equal(when(five(), 2900), "5,3,2,1", "after a start of Steam");
  assert.equal(when(five(false), 3000), "5,3,2"); assert.equal(when(five(), 3100), "5,3,2,1", "one game's card was out for a moment");
  // on and off with another computer
  const pc = (on) => [...five(), { appid: 6, installed: on, overview: { rt_purchased_time: 1, rt_last_time_played: 90, rt_last_time_played_or_installed: 90, per_client_data: [{ clientid: "0", installed: false }, ...(on ? [{ clientid: "77", installed: true }] : [])] } }];
  for (const on of [true, false, true, true]) assert.equal(when(pc(on), 3200), on ? "5,3,2,1,6" : "5,3,2,1", "a game to stream is not a new one");
  // deleted from the menu, or fetched by Steam: new again; a download that only updates is not
  when(five(false), 3300); assert.equal(when(five(), 3400, (id) => id === 1), "1,5,3,2", "installed again: new again");
  noteDeleted(2); when([g(1, 2100, 2100, 100), g(2, 500, 500, 300, false), g(3, 2000, 2000, 50), g(5, 2600, 2600, 5)], 3500); assert.equal(when(five(), 3600), "2,1,5,3", "deleted from the menu");
  assert.equal(when(five(), 3700, (id) => id === 3), "2,1,5,3", "one that was here all the time does not move");
  // non-Steam games: Steam has no date for them, so the files of their programs tell it; one that is added later is new
  {
    const T = 1_700_000_000, files = { "/home/deck/Emulation": [["roms", T + 50], ["saves", T + 10]], "/home/deck/Emulation/tools": [["launchers", T + 900]], "/home/deck/Emulation/tools/launchers": [["pcsx2.sh", T + 9e6]], "/home/deck/.var/app/org.libretro.RetroArch": [["config", T + 200], ["cache", T + 9e6]], "/home/deck/Applications": [["old.AppImage", T], ["Eden.AppImage", T + 300]], "/home/deck/Heroic/Game": [["a.dll", T + 400], ["game.exe", T + 500]] }, asked = [];
    const exe = { 11: ['"/home/deck/Emulation/tools/launchers/pcsx2.sh"', ""], 12: ['"/usr/bin/flatpak"', "run --branch=stable org.libretro.RetroArch"], 13: ["/home/deck/Applications/Eden.AppImage", ""], 14: ['"/home/deck/Heroic/Game/game.exe"', ""], 15: ["/usr/bin/thing", ""] }, told = {};
    globalThis.appDetailsStore = { GetAppDetails: (id) => told[id], RequestAppDetails: async (id) => { told[id] = exe[id] ? { strShortcutExe: exe[id][0], strLaunchOptions: exe[id][1] } : { strInstallFolder: `/home/deck/.steam/steamapps/common/G${id}` }; } };
    globalThis.DeckyBackend = { call: async (r, dir) => { asked.push(dir); if (dir === null) return { realpath: "/home/deck", files: [] }; const f = /common\/G(\d+)/.exec(dir) ? [["x", T + Number(/G(\d+)/.exec(dir)[1]) * 1000]] : files[dir]; if (!f) throw new Error("no such folder"); return { realpath: dir, files: f.map(([name, created]) => ({ name, created })) }; } };
    for (const k of Object.keys(box)) delete box[k]; box["dht-psp-installed"] = JSON.stringify(Object.fromEntries([11, 12, 13, 14, 15].map((x) => [x, T + 5e7]))); // noted by 1.8.10 as if they had come with the theme
    const fresh = await import("data:text/javascript," + encodeURIComponent(js + "\n//2")), cut = (x) => ({ appid: x, name: `E${x}`, installed: true, shortcut: true, overview: { rt_last_time_played: T + 6e7 } }), steam = (x) => ({ ...g(x, T + 7e7, T + 7e7, 5), name: `S${x}` });
    const lib = [...[11, 12, 13, 14, 15].map(cut), steam(1), steam(2)], now = (l, t) => fresh.byInstalled(l, fresh.noteInstalled(l, t)).map((x) => x.appid).join();
    now(lib, T + 8e7); await new Promise((done, no) => { fresh.findDates(lib, done); setTimeout(() => no(new Error("no dates")), 6000); });
    assert.equal(now(lib, T + 8e7), "2,1,14,13,12,11,15", "each where its files belong, unknown ones last"); assert.ok(!asked.includes("/usr/bin"));
    assert.equal(now([...lib, cut(16)], T + 9e7), "16,2,1,14,13,12,11,15", "added while the theme is there"); assert.equal(now([...lib.map((x) => ({ ...x })), cut(16)], T + 9.5e7), "16,2,1,14,13,12,11,15");
    delete globalThis.appDetailsStore; delete globalThis.DeckyBackend;
  }
  delete globalThis.localStorage;
}
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
try {
  // left and right between the sections tick like moving in a list (one sound in the PSP's firmware), also when a sound pack has another "tab" sound
  {
    const q = await browser.newPage({ viewport: { width: 1280, height: 800 } }); q.setDefaultTimeout(8000);
    const len = { "deck_ui_navigation.wav": 1000, "deck_ui_tab_transition_01.wav": 2000, "deck_ui_default_activation.wav": 3000 };
    await q.addInitScript((files) => {
      window.__psp = [{ folder: "PSP Sounds", name: "PSP Sounds", author: "", description: "", music: false, files, mappings: {}, ignore: [], base: "/psp-test-sounds" }];
      window.__heard = []; const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) { window.__heard.push(Math.round(this.buffer.duration * 44100)); return start.apply(this, a); };
    }, Object.keys(len));
    await q.route("**/psp-test-sounds/*", (r) => {
      const n = len[r.request().url().split("/").pop()], w = Buffer.alloc(44 + n * 2);
      w.write("RIFF"); w.writeUInt32LE(36 + n * 2, 4); w.write("WAVEfmt ", 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(44100, 24); w.writeUInt32LE(88200, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write("data", 36); w.writeUInt32LE(n * 2, 40);
      return r.fulfill({ contentType: "audio/wav", body: w });
    });
    const heard = async (theme, k) => {
      await q.goto(`${url}?theme=${theme}&h=800&embed=1&realsound=1&consoleArt=1`); await q.locator(".dht-xmb-item").first().waitFor(); await q.evaluate(() => { window.__testPacks = window.__psp; return window.__refreshPacks(); }); await q.waitForTimeout(700);
      for (let i = 0; i < 9 && (await q.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== "Video"; i++) { await q.keyboard.press("ArrowLeft"); await q.waitForTimeout(400); }
      await q.waitForTimeout(300); await q.evaluate(() => { window.__heard = []; });
      await q.keyboard.press(k); await q.waitForTimeout(500); return q.evaluate(() => window.__heard.map((n) => Math.round(n / 1000)));
    };
    assert.deepEqual(await heard("psp", "ArrowLeft"), [1], "left/right: the cursor sound"); assert.deepEqual(await heard("psp", "ArrowRight"), [1]);
    // choosing between Yes and No in the store's exit question is silent
    for (let i = 0; i < 9 && (await q.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== "PlayStation Network"; i++) { await q.keyboard.press("ArrowRight"); await q.waitForTimeout(300); }
    await q.keyboard.press("Enter"); await q.locator(".dht-psp-store").waitFor(); await q.waitForTimeout(500); await q.keyboard.press("Escape"); await q.locator(".dht-psp-dialog-choice").first().waitFor(); await q.waitForTimeout(400); await q.evaluate(() => { window.__heard = []; });
    for (const [k, to] of [["ArrowRight", "No"], ["ArrowLeft", "Yes"]]) { await q.keyboard.press(k); await q.waitForTimeout(300); assert.equal(await q.locator('.dht-psp-dialog-choice[data-selected="true"]').innerText(), to); }
    assert.deepEqual(await q.evaluate(() => window.__heard), []);
    await q.close();
  }
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  const key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  const names = () => p.locator(".dht-xmb-item").evaluateAll((e) => e.map((x) => x.dataset.name));
  const selected = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name");
  const select = async () => { const r = await p.evaluate(() => { const e = new CustomEvent("vgp_onbuttondown", { detail: { button: 13 }, bubbles: true, cancelable: true }); document.querySelector(".dht-xmb-item").dispatchEvent(e); return e.defaultPrevented; }); await p.waitForTimeout(350); return r; };
  const panel = p.locator(".dht-psp-choice"), ticks = () => panel.locator("[aria-checked]").evaluateAll((e) => e.map((x) => x.getAttribute("aria-checked") === "true"));
  const sub = async () => { await key("ArrowDown", 120); await key("Enter", 300); }, title = () => panel.locator(':text-is("Show Folders")').first().isVisible(); // the submenu "Show Folders"
  const shot = (n) => shots && p.screenshot({ path: `${shots}-${n}.png` });
  const go = async (n, dir) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await key(dir, 260); await p.waitForTimeout(300); };
  await go("Video", "ArrowLeft"); assert.equal(await select(), false, "SELECT is left alone in other columns"); assert.equal(await panel.count(), 0);
  await go("Game", "ArrowRight");
  assert.equal(await selected(), "Memory Stick™"); assert.equal((await names()).at(-1), "Memory Stick™", "nothing stands under the Memory Stick"); await shot("home");
  const list = async () => (await p.locator(".dht-xmb-item").evaluateAll((e) => e.map((x) => [x.dataset.name, !!x.querySelector(".dht-xmb-photofolder")])));
  const folders = async () => (await list()).filter((x) => x[1]).map((x) => x[0]);
  // only the rows near the selected one are drawn: all names, by walking down the list and back
  const allGames = async () => { for (let last; last !== (last = await selected()); ) for (let i = 0; i < 4; i++) await key("ArrowUp", 50); const seen = []; let n = 0; for (let still = 0; still < 2; n++) { const add = (await list()).filter((x) => !x[1] && !seen.includes(x[0])); seen.push(...add.map((x) => x[0])); const at = await selected(); await key("ArrowDown", 60); still = at === (await selected()) ? still + 1 : 0; } for (let i = 0; i < n; i++) await key("ArrowUp", 40); return seen; };
  await key("Enter", 700); const names1 = await allGames(); await key("ArrowLeft", 500); await key("Enter", 700); const rows = await list(), cols = await folders(); await shot("list");
  assert.ok(cols.length >= 2, "the folders are in the Memory Stick"); assert.deepEqual(rows.slice(0, cols.length).map((x) => x[1]), cols.map(() => true), "before the games"); assert.ok(rows.length > cols.length);
  assert.equal(await selected(), cols[0]);
  const mid = async (n) => { const b = await p.locator(`.dht-xmb-item[data-name="${n}"] .dht-xmb-placed`).boundingBox(); return b.x + b.width / 2; };
  assert.ok(Math.abs(await mid(cols[0]) - await mid(rows[cols.length][0])) < 2, "folders and games share one column");
  await key("Enter", 700); await shot("open"); assert.equal(await select(), true); assert.deepEqual(await panel.locator("[role=button]").allInnerTexts(), ["Show Streamable", "Sort Games"], "inside a folder"); await key("Escape", 400); assert.equal(await panel.count(), 0); assert.ok(await p.locator(".dht-xmb-item .dht-xmb-game-icon").count(), "a folder opens on its games");
  await key("ArrowLeft", 500); assert.equal(await selected(), cols[0], "back to the folder");
  for (let i = 0; i < cols.length; i++) await key("ArrowDown", 200); const game = await selected(); assert.ok(!cols.includes(game)); await p.waitForTimeout(500); await shot("game");
  assert.equal(await select(), true); assert.equal(await panel.count(), 1); assert.deepEqual(await ticks(), [true, true], "two switches"); assert.deepEqual(await panel.locator("[role=button]").allInnerTexts(), ["Show Streamable", "Show Folders", "Show Duplicates", "Sort Games"]); await shot("menu");
  { // Show Duplicates off: what is in a visible folder is only there; without that folder it is in the list again
    const inCols = await p.evaluate((cols) => Object.fromEntries(window.__getThemeLibrary().collections.filter((c) => cols.includes(c.name)).map((c) => [c.name, c.games.map((g) => g.name)])), cols), inside = new Set(Object.values(inCols).flat()); assert.ok(names1.some((n) => inside.has(n)), "some are in a folder");
    const flip = async () => { await key("ArrowDown"); await key("ArrowDown"); await key("Enter"); }; await flip(); assert.deepEqual(await ticks(), [true, false]); await key("Escape", 500); assert.deepEqual(await allGames(), names1.filter((n) => !inside.has(n))); assert.deepEqual((await folders()).length, cols.length); await shot("no-duplicates");
    await p.evaluate(() => { window.__folders = window.__getThemeSettings().xmb; window.__updateTheme({ xmb: { ...window.__folders, collectionFolders: false } }); }); await p.waitForTimeout(500); assert.deepEqual(await allGames(), names1, "nothing disappears with its folder"); await p.evaluate(() => window.__updateTheme({ xmb: window.__folders })); await p.waitForTimeout(500);
    for (let i = 0; i < 60 && (await selected()) !== cols[0]; i++) await key("ArrowUp", 50); assert.equal(await select(), true); await flip(); assert.deepEqual(await ticks(), [true, true]); await key("Escape", 500); assert.deepEqual(await allGames(), names1, "and all again"); for (let i = 0; i < 60 && (await selected()) !== game; i++) await key("ArrowDown", 50); assert.equal(await select(), true);
  }
  await sub(); assert.ok(await title()); assert.deepEqual(await ticks(), [true, ...cols.map(() => true)], "the folders have a menu of their own"); await shot("panel");
  await key("ArrowDown", 120); await key("Enter"); // the first folder off: the panel stays, the list follows, the same game stays selected
  assert.equal(await panel.count(), 1); assert.deepEqual((await ticks()).slice(0, 2), [false, false]); assert.deepEqual(await folders(), cols.slice(1)); assert.equal(await selected(), game);
  await key("Escape", 350); assert.equal(await panel.locator('[data-selected="true"]').innerText(), "Show Folders", "back to the first menu"); await key("ArrowRight", 300); assert.equal((await ticks()).length, cols.length + 1, "right opens it, too"); await key("ArrowLeft", 300); assert.deepEqual(await ticks(), [true, true]);
  await key("Escape", 350); assert.equal(await panel.count(), 0); await key("ArrowLeft", 500);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem("dht-psp-installed"))); assert.ok(Object.keys(stored).length > 2, "arrival times are kept");
  await p.evaluate((t) => localStorage.setItem("dht-psp-installed", JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, 4e9 - v])))), stored); // the opposite order
  await p.reload(); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700); await go("Video", "ArrowLeft"); await go("Game", "ArrowRight");
  // the same on the Memory Stick itself, with SELECT and from the △ menu
  assert.equal(await select(), true); await sub(); assert.deepEqual(await ticks(), [false, false, ...cols.slice(1).map(() => true)], "the choice is remembered"); await key("Escape", 350); await key("Escape", 350);
  await key("Enter", 600); { const now = await allGames(), k = now.indexOf(names1[0]) + 1; assert.ok(k > 2); assert.deepEqual(now.slice(0, k), names1.slice(0, k).reverse(), "the list follows them, installed games first"); } await key("ArrowLeft", 500);
  await key("y", 400); assert.match(await p.locator(".dht-psp-options .dht-menu-item").first().innerText(), /Items to Show/); await key("Enter", 400); await sub();
  const seen = async (want, why) => { await key("Escape", 350); await key("Escape", 350); await key("Enter", 600); assert.deepEqual(await folders(), want, why); await key("ArrowLeft", 500); assert.equal(await select(), true); await sub(); };
  await key("Enter"); await seen(cols, "all back"); await key("Enter"); await seen([], "none");
  await key("ArrowDown", 120); await key("ArrowDown", 120); await key("Enter"); await seen([cols[1]], "one of them"); await key("Enter"); await key("Escape", 350); await key("Escape", 350);
  // Delete: asks with "No" chosen, Steam uninstalls, the game leaves the list at once
  { const at = async (n) => { for (let i = 0; i < 40 && (await selected()) !== n; i++) await key("ArrowDown", 50); await p.waitForTimeout(300); }, page = p.locator(".dht-psp-delete"), known = await p.evaluate(() => window.__getThemeLibrary().games.map((g) => [g.name, g.installed && !g.shortcut])), victim = names1.findLast((n) => known.some(([k, ok]) => ok && k === n)), rows = p.locator(".dht-psp-options .dht-menu-item");
    await p.evaluate(() => window.__updateTheme({ source: "installed" })); await p.waitForTimeout(400); // the usual list
    await key("Enter", 600); await at(victim); await key("y", 400); assert.ok(!(await rows.allInnerTexts()).some((x) => /Delete/.test(x)), "only where Steam can do it"); await key("Escape", 350);
    await p.evaluate(() => { window.__removed = []; ((window.SteamClient ??= {}).Installs ??= {}).OpenUninstallWizard = (...a) => { window.__removed.push(a); setTimeout(() => { window.__libraryGame(a[0][0]).overview.installed = false; }, 900); }; });
    const ask = async () => { await key("y", 400); const i = (await rows.allInnerTexts()).findIndex((x) => /^Delete/.test(x.trim())); assert.ok(i > 0); for (let k = 0; k < i; k++) await key("ArrowDown", 90); await key("Enter", 500); };
    await ask(); assert.match(await page.innerText(), /delete this game\?[\s\S]*Yes[\s\S]*No/); assert.equal(await page.locator('[data-selected="true"]').innerText(), "No"); assert.ok((await page.innerText()).includes(victim)); await shot("delete");
    await key("Enter", 400); assert.equal(await page.count(), 0); assert.deepEqual(await p.evaluate(() => window.__removed), [], "No keeps it"); assert.equal(await selected(), victim);
    await ask(); await key("ArrowLeft", 200); await shot("delete-yes"); await key("Enter", 500); assert.equal(await page.getAttribute("data-step"), "busy"); await shot("deleting"); await p.waitForTimeout(1000); assert.match(await page.innerText(), /Delete completed\./); await shot("deleted");
    const [[ids, from, sure], ...more] = await p.evaluate(() => window.__removed); assert.deepEqual([ids.length, from, sure, more.length], [1, "0", true, 0]); assert.equal(await p.evaluate((id) => window.__libraryGame(id).name, ids[0]), victim);
    await key("Escape", 500); assert.equal(await page.count(), 0); assert.notEqual(await selected(), victim); assert.ok(!(await names()).includes(victim), "it left the list"); await key("ArrowLeft", 500); await p.evaluate(() => window.__updateTheme({ source: "all" })); await p.waitForTimeout(400); }
  // games that are only on another computer: shown and streamed from there, or left out; one that is here as well is a normal game
  const away = names1.slice(0, 2), both = names1[2];
  const reach = async (n) => { for (const dir of ["ArrowUp", "ArrowDown"]) for (let i = 0; i < 40 && (await selected()) !== n; i++) await key(dir, 50); assert.equal(await selected(), n); await p.waitForTimeout(300); };
  const mark = () => p.evaluate(([away, both]) => { for (const g of window.__getThemeLibrary().games) if ([...away, both].includes(g.name)) g.overview.per_client_data = [{ clientid: "0", client_name: "deck", installed: g.name === both }, { clientid: "555", client_name: "DESKTOP", installed: true }]; window.__streamed = []; ((window.SteamClient ??= {}).Apps ??= {}).StreamGame = (...a) => window.__streamed.push(a); }, [away, both]);
  await mark(); await key("Enter", 600); await reach(away[0]); const first = async () => { await key("y", 400); const t = await p.locator(".dht-psp-options .dht-menu-item").first().innerText(); await key("Escape", 350); return t; }; assert.equal(await first(), "Stream"); await shot("stream");
  await key("Enter", 500); { const [[id, from, how], ...more] = await p.evaluate(() => window.__streamed); assert.deepEqual([from, how, more.length], ["555", -1, 0]); assert.equal(await p.evaluate((id) => window.__libraryGame(id).name, id), away[0]); }
  await reach(both); assert.equal(await first(), "Start");
  assert.equal(await select(), true); await key("Enter"); assert.equal((await ticks())[0], false); assert.equal(await selected(), both, "the same game stays selected"); await shot("stream-off");
  await key("Escape", 350); await key("ArrowLeft", 500); await key("Enter", 600); { const now = await allGames(); assert.ok(!now.includes(away[0]) && !now.includes(away[1]) && now.includes(both)); assert.equal(now.length, names1.length - 2); } await key("ArrowLeft", 500);
  await p.reload(); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700); await mark(); await go("Video", "ArrowLeft"); await go("Game", "ArrowRight"); assert.equal(await select(), true); assert.equal((await ticks())[0], false, "remembered");
  await key("Enter"); assert.equal((await ticks())[0], true); await key("Escape", 350); await key("Enter", 600); assert.ok((await allGames()).includes(away[0]), "and back");
  assert.deepEqual(errors, []); console.log("PSP folders OK");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
