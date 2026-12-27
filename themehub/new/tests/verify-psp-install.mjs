// PSP look: installing a game on pages of its own. Steam's client and its wizard dialog are stand-ins that behave like the real ones: the
// dialog lies above everything, takes the buttons, and its licence page cancels the installation when it goes away.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const steam = (o) => {
  const w = window.__s = { log: [], cb: new Set(), state: 0, folder: 0, eulas: [...(o.eulas ?? [])], stolen: 0 }, GB = 1024 ** 3, folders = o.folders ?? [{ nFolderIndex: 0, strDriveName: "/home", strUserLabel: "", nFreeSpace: 12 * GB, bIsMounted: true }];
  const req = () => ({ eInstallState: w.state, currentAppID: w.app, rgApps: [{ nAppID: w.app, lDiskSpaceRequiredBytes: 20 * GB }], nDiskSpaceRequired: (o.need ?? 5) * GB, nDiskSpaceAvailable: folders[w.folder].nFreeSpace, iInstallFolder: w.folder, iUnmountedFolder: -1, bCanChangeInstallFolder: true, eAppError: w.error ?? 0 });
  const dialog = () => { // Steam's own
    const old = document.querySelector("#steam-dialog"), want = [4, 7, 8, 9, 15].includes(w.state);
    if (old && (!want || +old.dataset.s !== w.state)) { old.remove(); if (old.dataset.s === "8") SteamClient.Installs.CancelInstall(); }
    if (want && !document.querySelector("#steam-dialog")) { const d = document.createElement("div"); d.id = "steam-dialog"; d.dataset.s = w.state; d.tabIndex = 0; d.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#c0f"; d.textContent = "Steam"; d.addEventListener("vgp_onbuttondown", () => w.stolen++); document.body.append(d); }
  };
  const go = (s) => { w.state = s; w.cb.forEach((f) => f(req())); setTimeout(dialog, 0); };
  w.go = go;
  const C = window.SteamClient ??= {};
  C.Installs = {
    OpenInstallWizard(a) { w.log.push(`open ${a}`); w.app = a[0]; if (o.dead) return; setTimeout(() => go(5), 30 + (o.slow ?? 0)); setTimeout(() => go(o.first ?? 7), 120 + (o.slow ?? 0)); },
    RegisterForShowInstallWizard(f) { w.cb.add(f); return { unregister: () => w.cb.delete(f) }; },
    SetInstallFolder(i) { w.log.push(`folder ${i}`); w.folder = i; return Promise.resolve(req()); },
    ContinueInstall() { w.log.push("continue"); setTimeout(() => { if (w.state === 7 && w.eulas.length) go(8); else if (o.fail) { w.error = 10; go(15); } else { go(9); setTimeout(() => { go(14); go(0); }, 150); } }, 60); },
    CancelInstall() { w.log.push("cancel"); setTimeout(() => go(0), 30); },
  };
  C.Apps = { ...(C.Apps ?? {}), LoadEula: async () => w.eulas, MarkEulaAccepted: (a, id, v) => w.log.push(`accept ${id} ${v}`) };
  const dl = new Set(); w.stop = (code) => dl.forEach((f) => f(true, [{ appid: w.app, active: false, paused: false, completed: false, queue_index: -1, deferred_time: 0, update_result: code, update_error: "" }]));
  C.Downloads = { RegisterForDownloadItems: (f) => { dl.add(f); return { unregister: () => dl.delete(f) }; }, RegisterForDownloadOverview: () => ({ unregister() {} }), ResumeAppUpdate: (...a) => w.log.push(`resume ${a}`) };
  window.installFolderStore = { MountedInstallFolders: folders };
};
const open = async (o = {}) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.setDefaultTimeout(8000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.addInitScript(steam, o); p.asked = [];
  await p.route("https://store.steampowered.com/eula/**", (r) => { p.asked.push(r.request().url()); return o.offline ? r.abort() : r.fulfill({ headers: { "access-control-allow-origin": new URL(url).origin, "access-control-allow-credentials": "true" }, contentType: "application/json", body: JSON.stringify({ content: `[h1]Terms &amp; Conditions[/h1]\n[url=https://x.y]Link[/url]\n[list][*]one\n[*]two[/list]\n<script>window.__bad=1</script>\n${"All rights reserved by the publisher of this game. ".repeat(160)}` }) }); });
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  p.key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  p.pad = async (n, ms = 250) => { await p.evaluate((n) => { const at = document.querySelector("#steam-dialog") ?? document.activeElement; for (const t of ["down", "up"]) at.dispatchEvent(new CustomEvent(`vgp_onbutton${t}`, { bubbles: true, cancelable: true, detail: { button: n } })); }, n); await p.waitForTimeout(ms); };
  p.cat = async (n, dir) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await p.key(dir, 260); await p.waitForTimeout(300); };
  p.log = () => p.evaluate(() => window.__s.log); p.page = p.locator(".dht-psp-install"); p.step = () => p.page.getAttribute("data-step");
  p.on = () => p.locator('.dht-psp-install [data-selected="true"]').innerText(); p.shot = (n) => shots && p.screenshot({ path: `${shots}-${n}.png` });
  p.until = async (s) => { await p.locator(`.dht-psp-install[data-step="${s}"]`).waitFor(); await p.waitForTimeout(250); };
  p.top = () => p.evaluate(() => !!document.elementFromPoint(640, 400)?.closest(".dht-psp-install"));
  await p.cat("Video", "ArrowLeft"); await p.cat("Game", "ArrowRight"); await p.key("Enter", 700);
  // a game that is not installed (every fourth one in the preview)
  const names = await p.evaluate(() => [...document.querySelectorAll(".dht-xmb-item")].map((e) => e.dataset.name));
  for (let i = 0; i < 16; i++) { await p.key("y", 350); const l = (await p.locator(".dht-psp-options .dht-menu-item").allInnerTexts()).map((t) => t.trim()); if (l[0] === "Install") break; await p.key("Escape", 350); await p.key("ArrowDown", 220); assert.ok(i < 15, `no uninstalled game: ${names}`); }
  await p.key("Escape", 400); p.start = () => p.key("Enter", 100);
  return p;
};
const GB = 1024 ** 3, two = [{ nFolderIndex: 0, strDriveName: "/home/deck", strUserLabel: "", nFreeSpace: 12 * GB, bIsMounted: true }, { nFolderIndex: 1, strDriveName: "/run/media/mmcblk0p1", strUserLabel: "", nFreeSpace: 200 * GB, bIsMounted: true }, { nFolderIndex: 2, strDriveName: "/run/media/usb", strUserLabel: "Old disk", nFreeSpace: 2 * GB, bIsMounted: true }];
try {
  await Promise.all([(async () => { // storage, question, two agreements, start
    const p = await open({ folders: two, eulas: [{ id: "a", url: "http://store.steampowered.com/eula/1", version: 3 }, { id: "b", url: "https://store.steampowered.com/eula/2", version: 1 }] });
    await p.start(); await p.until("where"); assert.ok(await p.top(), "Steam's dialog stays below"); assert.match(await p.on(), /System Storage\s*12/); await p.shot("where");
    await p.pad(10); assert.match(await p.on(), /Memory Card\s*214/); await p.pad(10); assert.match(await p.on(), /Old disk\s*Not enough/); await p.pad(1); assert.equal(await p.step(), "where", "too small to choose"); await p.pad(9); await p.pad(1); await p.until("ask");
    assert.equal(await p.on(), "Yes"); await p.shot("ask"); await p.pad(2); assert.equal(await p.step(), "where", "back to the storage"); await p.pad(1); await p.until("ask"); await p.pad(1); await p.until("terms");
    await p.locator(".dht-psp-install-terms").waitFor(); const t = await p.locator(".dht-psp-install-terms").innerText(); assert.ok(t.startsWith("Terms & Conditions\nLink\n• one\n• two") && !/\[/.test(t.slice(0, 80)), t.slice(0, 80)); assert.equal(await p.evaluate(() => window.__bad), undefined);
    assert.match(p.asked[0], /^https:.*eulaLang=\w+&json=1/); assert.equal(await p.on(), "Do Not Accept"); assert.ok(await p.top()); await p.shot("terms");
    await p.pad(10, 500); assert.ok((await p.locator(".dht-psp-install-terms").evaluate((e) => e.scrollTop)) > 50, "it scrolls"); assert.ok(!(await p.log()).some((l) => /accept/.test(l)), "nothing is accepted by itself");
    await p.pad(11); assert.equal(await p.on(), "Accept"); await p.pad(1, 500); assert.equal(await p.step(), "terms"); assert.equal(await p.on(), "Do Not Accept", "the second one asks anew"); assert.deepEqual((await p.log()).filter((l) => /accept/.test(l)), ["accept a 3"]);
    await p.pad(11); await p.pad(1); await p.until("done"); await p.shot("done"); const log = await p.log(); assert.deepEqual(log.slice(1), ["folder 1", "continue", "accept a 3", "accept b 1", "continue"], "Steam's licence dialog could not cancel it"); assert.match(log[0], /^open \d+$/);
    await p.evaluate(() => window.__s.stop(12)); await p.waitForTimeout(300); assert.match(await p.page.innerText(), /The download has stopped\.\s+Not enough free disk space\./, "it says why"); await p.shot("stopped");
    await p.pad(2); assert.equal(await p.page.count(), 0); await p.key("Enter", 500); assert.equal(await p.page.count(), 0); assert.match(await p.locator(".dht-psp-download").innerText(), /Not enough free disk space\.[\s\S]*Try Again/, "the game itself leads there, too"); await p.key("Escape", 400);
    await p.waitForTimeout(2700); await p.evaluate(() => SteamClient.Installs.CancelInstall()); assert.equal((await p.log()).at(-1), "cancel", "Steam's own call is back"); assert.equal(await p.evaluate(() => window.__s.cb.size), 0); assert.equal(await p.evaluate(() => window.__s.stolen), 0, "no press reached Steam's dialog"); assert.deepEqual(p.errors, []);
  })(), (async () => { // one storage; declined
    const p = await open({ eulas: [{ id: "a", url: "https://store.steampowered.com/eula/1", version: 3 }] });
    await p.start(); await p.until("ask"); await p.key("ArrowRight"); assert.equal(await p.on(), "No"); await p.key("Enter", 100); assert.ok(await p.top(), "covered until Steam's dialog is gone"); await p.waitForTimeout(700); assert.equal(await p.page.count(), 0); assert.equal(await p.locator("#steam-dialog").count(), 0); assert.deepEqual((await p.log()).slice(1), ["cancel"]);
    await p.start(); await p.until("ask"); await p.key("Enter", 100); await p.until("terms"); await p.key("Enter", 700); assert.equal(await p.page.count(), 0, "Do Not Accept"); const log = await p.log(); assert.ok(!log.some((l) => /accept/.test(l)) && log.includes("cancel"), String(log)); assert.deepEqual(p.errors, []);
  })(), (async () => { // no space; no text; an error
    const p = await open({ need: 50 }); await p.start(); await p.until("ask"); assert.match(await p.page.innerText(), /There is not enough free space\./); assert.equal(await p.locator(".dht-psp-install .dht-psp-dialog-choice").count(), 0); await p.shot("full"); await p.key("Enter", 600); assert.deepEqual((await p.log()).slice(1), ["cancel"]);
    const q = await open({ offline: true, eulas: [{ id: "a", url: "https://store.steampowered.com/eula/1", version: 3 }] }); await q.start(); await q.until("ask"); await q.key("Enter", 100); await q.until("terms"); await q.waitForTimeout(500); assert.match(await q.page.innerText(), /could not\s+be loaded/); await q.key("Enter", 400); await q.key("Escape", 600); assert.ok(!(await q.log()).some((l) => /accept/.test(l)));
    const r = await open({ fail: true }); await r.start(); await r.until("ask"); await r.key("Enter", 100); await r.until("failed"); assert.match(await r.page.innerText(), /storage could not be read/); await r.key("Escape", 600); assert.equal(await r.page.count(), 0); assert.equal(await r.locator("#steam-dialog").count(), 0); assert.deepEqual([...p.errors, ...q.errors, ...r.errors], []);
  })(), (async () => { // changed one's mind: nothing of the game stays on the screen, and Steam's late dialog does not come up either
    const p = await open(), heroes = () => p.locator(".dht-xmb-game-backdrop").count(); await p.waitForTimeout(1500); assert.equal(await heroes(), 1);
    for (let i = 0; i < 2; i++) { await p.start(); await p.until("ask"); await p.key("Escape", 900); } assert.equal(await p.page.count(), 0); assert.ok((await heroes()) <= 1, "one background at most");
    await p.key("Escape", 400); await p.cat("Settings", "ArrowLeft"); await p.waitForTimeout(400); assert.equal(await heroes(), 0, "gone with the game"); assert.deepEqual(p.errors, []); await p.close();
    const q = await open({ slow: 1500 }); await q.start(); await q.waitForTimeout(400); await q.key("Escape", 2600); assert.equal(await q.page.count(), 0); assert.equal(await q.locator("#steam-dialog").count(), 0, "cancelled when it came"); assert.equal(await q.evaluate(() => window.__s.state), 0);
    await q.start(); await q.waitForTimeout(400); assert.equal(await q.step(), "wait"); await q.until("ask"); await q.close();
  })(), (async () => { // a product key: Steam's own dialog is in front
    const p = await open({ first: 4 }); await p.start(); await p.waitForTimeout(500); assert.equal(await p.page.count(), 0); assert.equal(await p.locator("#steam-dialog").count(), 1); assert.ok(!(await p.top())); await p.evaluate(() => SteamClient.Installs.CancelInstall()); assert.equal((await p.log()).at(-1), "cancel");
    assert.deepEqual(p.errors, []);
  })()]);
  console.log("PSP install OK");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
