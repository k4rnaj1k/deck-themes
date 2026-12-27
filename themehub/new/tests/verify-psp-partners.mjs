// PSP look: another Decky plugin's row under the PlayStation Store, and its downloads among Steam's.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const open = async (init) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.route("https://pics.test/**", (r) => (r.request().url().includes("bad") ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215" fill="#a53"/><circle cx="230" cy="107" r="70" fill="#fd6"/></svg>' })));
  await p.addInitScript(() => {
    window.__cmd = []; const did = (n, e = "") => async (id) => { window.__cmd.push([n, id]); return e; };
    window.__d = [{ id: "a", name: "Chrono Quest", state: "active", step: "Downloading on the server", progress: 0.42, bytes: 42e6, total: 1e8, rate: 5e6, secondsLeft: 200, images: ["https://pics.test/bad.png", "https://pics.test/a.svg", "javascript:alert(1)"] }, { id: "b", name: "Half Quest", state: "failed", error: "Not enough free space.", progress: 0.1, total: 5e9 }, { id: "c", name: "Old Quest", state: "done", progress: 1 }, { id: 5, name: "nonsense" }, null];
    window.__tell = () => dispatchEvent(new Event("psp-xmb-partners"));
    window.__join = () => { (globalThis.__pspXmbPartners ??= new Map()).set("shop", { label: "Test Shop", sub: "Other games", open: () => window.__cmd.push(["open"]), openDownloads: () => window.__cmd.push(["downloads"]), downloads: () => window.__d, cancel: did("cancel", "It cannot be canceled now."), retry: did("retry") }); window.__tell(); };
  });
  if (init) await p.addInitScript(init);
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }; p.shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}-${n}.png` }); };
  const now = p.locator('.dht-xmb-item[data-selected="true"]'); p.sel = () => now.getAttribute("data-name"); p.row = () => now.innerText(); p.names = () => p.locator(".dht-xmb-item").evaluateAll((l) => l.map((e) => e.dataset.name)); p.cmd = () => p.evaluate(() => window.__cmd.splice(0));
  p.cat = async (n, k) => { for (let i = 0; i < 12 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await p.key(k, 350); assert.equal(await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name"), n); };
  p.to = async (n) => { for (let i = 0; i < 9; i++) await p.key("ArrowUp", 90); for (let i = 0; i < 12 && (await p.sel()) !== n; i++) await p.key("ArrowDown", 150); assert.equal(await p.sel(), n); };
  await p.key("ArrowLeft"); await p.key("ArrowRight"); return p;
};
try {
  await Promise.all([(async () => {
    const p = await open(() => window.__join());
    await p.cat("PlayStation Network", "ArrowRight"); const names = await p.names(); assert.equal(names[names.indexOf("PlayStation Store") + 1], "Test Shop"); await p.to("Test Shop"); assert.match(await p.row(), /Other games/); await p.shot("row"); await p.key("Enter"); assert.deepEqual(await p.cmd(), [["open"]]);
    await p.evaluate(() => { window.__themeAway = 1; __pspXmbPartners.delete("shop"); __tell(); }); await p.waitForTimeout(300); assert.ok(!(await p.names()).includes("Test Shop"), "gone with its plugin"); await p.evaluate(() => __join()); await p.waitForTimeout(300); assert.ok((await p.names()).includes("Test Shop"));
    await p.cat("Network", "ArrowLeft"); await p.to("Downloads"); assert.match(await p.row(), /1 stopped · \d+ in the queue · downloading/);
    await p.key("Enter", 700); let list = await p.names(); assert.ok(list.includes("Chrono Quest") && list.includes("Half Quest"), String(list)); assert.ok(!list.includes("Old Quest") && !list.includes("nonsense"), String(list)); assert.equal(list.at(-1), "Steam Downloads");
    await p.to("Chrono Quest"); assert.match(await p.row(), /Downloading on the server… 42% · 4\.8 MB\/s · 3 min/); assert.equal(await p.locator('.dht-xmb-item[data-selected="true"] img[src="https://pics.test/a.svg"]').count(), 1, "the first picture that loads"); assert.equal(await p.locator('.dht-xmb-item[data-selected="true"] .dht-psp-bar').count(), 1); await p.shot("list");
    const turns = async (v) => { await p.evaluate((v) => { __d[0] = { ...__d[0], elsewhere: v }; __tell(); }, v); await p.waitForTimeout(200); return p.locator(".dht-xmb-busy").count(); };
    assert.deepEqual([await turns(false), await turns(true)], [1, 0], "the busy sign is not for what another machine does"); assert.match(await p.row(), /42%/, "which is listed all the same"); await p.shot("elsewhere");
    await p.evaluate(() => { __d[0] = { ...__d[0], progress: 0.5, bytes: 5e7 }; __tell(); }); await p.waitForTimeout(200); assert.match(await p.row(), /50%/, "live"); assert.equal(await p.sel(), "Chrono Quest");
    await p.key("Enter", 500); const page = p.locator(".dht-psp-download"); assert.match(await page.innerText(), /Downloading on the server\.\.\.\s+Please wait[\s\S]*Chrono Quest[\s\S]*47\.7 MB \/ 95\.4 MB[\s\S]*50%/); await p.shot("page");
    await p.key("x"); await p.key("y"); assert.deepEqual(await p.cmd(), [["downloads"], ["cancel", "a"]]); assert.match(await page.innerText(), /It cannot be canceled now\./);
    await p.evaluate(() => { __d[0] = { ...__d[0], state: "done", progress: 1 }; __tell(); }); await p.waitForTimeout(300); assert.match(await page.innerText(), /Download completed\.[\s\S]*100%/); await p.key("Enter", 400); assert.equal(await page.count(), 0); assert.ok(!(await p.names()).includes("Chrono Quest"));
    await p.to("Half Quest"); assert.match(await p.row(), /Not enough free space\./); await p.key("Enter", 500); assert.match(await page.innerText(), /The download has stopped\.\s+Not enough free space\./); await p.shot("failed"); await p.key("Enter"); assert.deepEqual(await p.cmd(), [["retry", "b"]]);
    await p.evaluate(() => { __d.splice(1, 1); __tell(); }); await p.waitForTimeout(300); await p.key("Enter", 400); assert.equal(await page.count(), 0, "taken off the list meanwhile");
    // what begins and ends while the menu is open is announced; what was there before is not
    await p.evaluate(() => { __d.push({ id: "n", name: "New Quest", state: "waiting", progress: 0 }); __tell(); }); await p.waitForTimeout(400); assert.ok((await p.locator("body").innerText()).includes("Downloading: New Quest")); assert.ok((await p.names()).includes("New Quest"));
    await p.evaluate(() => { __d.at(-1).state = "done"; __tell(); }); await p.waitForTimeout(400); assert.ok((await p.locator("body").innerText()).includes("Download complete: New Quest"));
    // a plugin that breaks takes nothing with it
    await p.evaluate(() => { __pspXmbPartners.set("bad", { label: "Bad", open() { throw new Error("no"); }, downloads() { throw new Error("no"); } }); __pspXmbPartners.set("worse", null); __tell(); }); await p.waitForTimeout(300); await p.key("Escape", 400); await p.cat("PlayStation Network", "ArrowRight"); await p.to("Bad"); await p.key("Enter"); assert.equal(await p.sel(), "Bad");
    assert.deepEqual(p.errors, []); await p.close();
  })(), (async () => { // without any: as ever
    const p = await open(); await p.cat("PlayStation Network", "ArrowRight"); assert.deepEqual(await p.names(), ["PlayStation Store", "Account", "Friends"]); // what other pages need to match the menu
    const look = () => p.evaluate(() => { const l = globalThis.__pspXmbLook, c = document.createElement("canvas"); c.width = 48; c.height = 27; l.wave?.(c.getContext("2d"), 1, 48, 27); return { ...l, face: l.face.startsWith("@font-face"), active: l.active(), wave: !!l.wave && c.getContext("2d").getImageData(24, 26, 1, 1).data[3] === 255, heard: window.__looks }; });
    const xmb = (o) => p.evaluate((o) => __updateTheme({ xmb: { ...__getThemeSettings().xmb, ...o } }), o);
    await p.evaluate(() => { window.__looks = 0; addEventListener("psp-xmb-look", () => window.__looks++); }); await xmb({ pspColor: 4 }); await p.waitForTimeout(400); const green = await look();
    assert.deepEqual([green.api, green.active, green.face, green.wave, green.glass, /^url\("data:image\/png/.test(green.background)], [1, true, true, true, "6,84,6", true]); assert.match(green.family, /PSP XMB/); assert.ok(green.heard > 0);
    await xmb({ pspColor: 11 }); await p.waitForTimeout(400); const red = await look(); assert.equal(red.glass, "136,16,13"); assert.notEqual(red.background, green.background); assert.deepEqual(p.errors, []); await p.close();
  })()]);
  console.log("PASS PSP rows of other plugins");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
