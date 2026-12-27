// PSP look: ✕ does what the button on Steam's own page would do. A game whose files are missing or not complete is never started, even
// when Steam's plain "installed" says yes (it is about any of your computers, and it is set while a game is still being downloaded).
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startPreviewServer } from "../preview/server.mjs";
const { server, url } = await startPreviewServer(0), browser = await chromium.launch(), shots = process.argv[2];
const run = async (cases, action) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { const f = () => ({ unregister() {} }); window.SteamClient = { ...(window.SteamClient ?? {}), Installs: Object.fromEntries(["OpenInstallWizard", "RegisterForShowInstallWizard", "ContinueInstall", "CancelInstall", "SetInstallFolder"].map((k) => [k, f])) }; });
  await p.goto(`${url}?theme=psp&h=800&embed=1&consoleArt=1`); await p.locator(".dht-xmb-item").first().waitFor(); await p.waitForTimeout(700);
  const key = async (k, ms = 300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); }, sel = () => p.locator('.dht-xmb-item[data-selected="true"]').getAttribute("data-name");
  await p.evaluate((a) => { window.__said = []; window.__previewToast = (m) => window.__said.push(m); if (a) window.__updateTheme({ aAction: a }); }, action);
  for (const [n, dir] of [["Video", "ArrowLeft"], ["Game", "ArrowRight"]]) for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute("data-name")) !== n; i++) await key(dir, 260);
  await key("Enter", 700); for (let i = 0; i < 6 && !(await p.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await key("ArrowDown", 250);
  const name = await sel(), id = await p.evaluate((n) => window.__getThemeLibrary().all.find((g) => g.name === n).appid, name);
  for (const [what, client, others, want, label] of cases) {
    await p.evaluate(([id, c, o]) => { const g = window.__libraryGame(id).overview, me = c && { clientid: "0", ...c }; g.installed = true; g.local_per_client_data = me ?? undefined; g.per_client_data = me ? [me, ...(o ?? [])] : undefined; window.__said = []; }, [id, client, others]);
    await key("y", 400); assert.equal((await p.locator(".dht-psp-options .dht-menu-item").first().innerText()).trim(), label, `${what}: the menu`); await key("Escape", 350);
    await key("Enter", 500); const got = { started: await p.evaluate(() => window.__said.join()), page: (await p.locator(".dht-psp-download-text").allInnerTexts()).join().replace(/\s+/g, " "), install: await p.locator(".dht-psp-install").count() };
    if (want === "start") assert.deepEqual(got, { started: `▶ Launching ${name}`, page: "", install: 0 }, what);
    else {
      assert.equal(got.started, "", `${what}: it is not started`); assert.equal(got.install, want === "install" ? 1 : 0, what);
      if (want instanceof RegExp) assert.match(got.page, want, what); else if (want !== "install") assert.ok((await p.locator("body").innerText()).includes(`${name}: ${want}`), `${what}: ${want}`);
      if (shots) await p.screenshot({ path: `${shots}-${what.replace(/\W+/g, "-")}.png` });
    }
    if (want === "start") await p.waitForTimeout(2700); else if (want === "install" || want instanceof RegExp) await key("Escape", 700);
    assert.equal(await sel(), name);
  }
  assert.deepEqual(errors, []); await p.close();
};
const whole = (display_status) => ({ display_status, installed: true }), away = (display_status) => [{ clientid: "77", client_name: "Desktop", installed: true, display_status }], none = { display_status: 9, installed: false };
try {
  await Promise.all([
    run([["ready", whole(11), null, "start", "Start"], ["first download running", whole(7), null, /not downloaded completely/, "Download"], ["first download paused", whole(22), null, /not downloaded completely/, "Download"], ["first download failed", { display_status: 38, installed: false }, null, /not downloaded completely/, "Download"], ["update needed", whole(20), null, /There is an update/, "Update"]]),
    run([["files being checked", whole(5), null, "The files of the game are being checked.", "Start"], ["only on another computer that cannot stream", none, away(7), "The game is not ready on Desktop.", "Start"], ["another computer without Steam's stream call", none, away(11), "install", "Stream"], ["not installed, though Steam says so", none, null, "install", "Install"], ["cloud conflict", whole(35), null, "start", "Start"], ["an older Steam without a status", null, null, "start", "Start"]]),
    run([["started at once by ThemeHub's setting", whole(23), null, /not downloaded completely/, "Download"], ["ready with that setting", whole(11), null, "start", "Start"]], "launch"),
  ]);
  console.log("PASS PSP launch checks");
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
