// The PSP home's settings, information page and video player (measured on firmware 6.61). Build the preview first: node preview/build.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
{ // small icons are drawn larger with softer edges: same place, same inside, no overshoot
  const js = (await build({ entryPoints: ['src/themes/psp/smooth.ts'], bundle: true, write: false, format: 'esm' })).outputFiles[0].text, { smoothPixels } = await import('data:text/javascript,' + encodeURIComponent(js));
  const n = 24, data = new Uint8ClampedArray(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x - 11.5, y - 11.5) < 8) data.set([200, 210, 220, 204], (y * n + x) * 4); // a hard-edged disc, four fifths opaque
  const r = smoothPixels({ data, width: n, height: n }), at = (x, y) => [...r.data.slice((y * r.width + x) * 4, (y * r.width + x) * 4 + 4)], row = Array.from({ length: r.width }, (_, x) => at(x, 48)[3]);
  assert.equal(r.width, n * 4); assert.deepEqual(at(48, 48), [200, 210, 220, 204]); assert.equal(at(2, 2)[3], 0); const steps = row.slice(0, 48).filter((a) => a > 8 && a < 196).length; assert.ok(steps >= 3 && steps <= 9, `a soft edge: ${steps}`);
  const area = r.data.filter((_, i) => i % 4 === 3).reduce((a, v) => a + v, 0) / 16, was = data.filter((_, i) => i % 4 === 3).reduce((a, v) => a + v, 0); assert.ok(Math.abs(area / was - 1) < 0.03, 'as large as before');
}
const { server, url } = await startPreviewServer(0);
const browser = await launch(), errors = [], out = process.env.SHOTS;
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(String(e)));
  const shot = (n) => out && p.screenshot({ path: `${out}-${n}.png` });
  // a six-second clip, recorded here so that no video file is needed
  await p.goto(url + '?theme=psp&embed=1');
  const clip = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
    const r = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' }), parts = []; r.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok) => (r.onstop = ok)); r.start();
    for (let i = 0; i < 90; i++) { g.fillStyle = `hsl(${200 + i} 60% 40%)`; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.fillRect(i * 3, 80, 20, 20); await new Promise((ok) => setTimeout(ok, 66)); }
    r.stop(); await done;
    return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob(parts, { type: 'video/webm' })); });
  });
  await p.addInitScript((src) => { const v = (id, name) => ({ id, kind: 'file', name, appid: 0, created: 1790000000, duration: 6, size: 100000, thumb: '', url: src, folder: 'Videos' }); window.__testVideos = { ok: true, videos: [v('a', 'Holiday.webm'), v('b', 'Garden.webm')] }; }, clip);
  await p.goto(`${url}?theme=psp&h=800&still=1&embed=1`);
  const sel = p.locator('.dht-xmb-item[data-selected="true"]');
  await sel.waitFor(); await p.waitForTimeout(500);
  const key = async (k, ms = 250) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  const has = async (loc, ...words) => { const t = await loc.innerText(); for (const w of words) assert.ok(t.includes(w), `“${w}” in “${t}”`); };
  const settings = () => p.evaluate(() => window.__getThemeSettings());

  // settings: a wrench per setting, its value on the right, the values in a panel
  for (let i = 0; i < 9; i++) await key('ArrowLeft', 60);
  await key('ArrowDown'); assert.match(await sel.innerText(), /^Theme Settings/);
  await key('Enter', 500); assert.ok(await p.locator('.dht-xmb-wrench').count() >= 4, 'wrenches');
  await key('ArrowDown'); await has(sel, 'Color', 'By Month');
  await key('Enter', 400);
  const panel = p.locator('.dht-psp-choice'), picked = p.locator('.dht-psp-choice [data-selected="true"]');
  assert.equal(await panel.count(), 1); assert.equal(await picked.innerText(), 'By Month');
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('*')].some((e) => e.scrollLeft > 0)), false, 'the screen stays where it is');
  await shot('choice');
  await key('ArrowDown'); await key('ArrowDown'); assert.equal(await picked.innerText(), 'February');
  assert.equal((await settings()).xmb.pspColor, -1, 'only tried so far');
  await key('Escape'); assert.equal(await panel.count(), 0); assert.equal((await settings()).xmb.pspColor, -1, 'back keeps the old colour');
  await key('Enter', 400); await key('ArrowDown'); await key('Enter', 400); assert.equal((await settings()).xmb.pspColor, 0);
  assert.match(await sel.innerText(), /January/, 'the new value shows');
  await key('Enter', 400); await key('ArrowUp'); await key('Enter', 400); assert.equal((await settings()).xmb.pspColor, -1);
  await key('Escape', 400); await key('ArrowDown'); await key('Enter', 500); assert.match(await sel.innerText(), /Time Format/);
  await key('Enter', 400); await key('ArrowDown'); await key('Enter', 400); assert.equal((await settings()).clock24, true);
  await key('Escape', 400);

  // video: list with format badge, player, control panel
  for (let i = 0; i < 3; i++) await key('ArrowRight', 150);
  await p.waitForTimeout(300); await key('Enter', 500);
  await has(sel, 'Holiday', `0'06"`, 'WEBM'); await shot('list');
  await key('Enter', 900);
  const player = p.locator('.dht-psp-video'); assert.equal(await player.count(), 1);
  assert.equal(await p.locator('.dht-xmb-clock').count(), 0);
  const video = p.locator('.dht-psp-video video');
  assert.equal(await video.evaluate((v) => v.paused), false, 'plays');
  await key('Enter', 400); assert.equal(await video.evaluate((v) => v.paused), true, 'Ⓐ pauses');
  assert.equal(await p.locator('.dht-psp-video-time').evaluate((e) => e.style.opacity), '1', 'the time shows while paused');
  await key('y', 400); await key('ArrowDown'); await shot('panel');
  const label = () => player.innerText();
  assert.match(await label(), /Repeat|Clear|Playback Speed/);
  await key('Escape'); assert.equal(await player.count(), 1, 'back closes the panel first');
  await key('Escape', 400); assert.equal(await player.count(), 0);

  // System Information: the console's three lines, in the middle of the screen
  await p.evaluate(() => { window.SystemNetworkStore = { wirelessNetworkDevice: { mac: 'a0:b1:c2:d3:e4:f5' } }; (window.SteamClient ??= {}).System = { ...(window.SteamClient.System ?? {}), GetSystemInfo: async () => ({ sOSVersionId: '3.7.13', nSteamVersion: 17 }) }; });
  { const name = () => sel.getAttribute('data-name'), to = async (n) => { for (let i = 0; i < 12 && (await name()) !== n; i++) await key('ArrowDown', 200); assert.equal(await name(), n); };
    for (let i = 0; i < 9; i++) await key('ArrowLeft', 200);
    for (let i = 0; i < 9; i++) await key('ArrowUp', 80);
    await to('System Settings'); await key('Enter', 500);
    await to('Video Cache'); await key('Enter', 500); await to('Maximum Size'); await key('Enter', 400); await key('ArrowDown', 150); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-vcache-size.png` }); await key('Enter', 400); assert.equal(await p.evaluate(() => localStorage.getItem('dht-trailer-limit')), '500');
    await to('Delete Video Cache'); assert.match(await p.locator('.dht-xmb-item[data-selected="true"]').innerText(), /Empty/); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-vcache.png` }); await key('Enter', 500);
    assert.match(await p.locator('.dht-psp-question').innerText(), /delete the saved videos/); assert.equal(await p.locator('.dht-psp-question [data-selected="true"]').innerText(), 'No'); await key('ArrowLeft', 200); if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}-vcache-ask.png` }); await key('Enter', 300); assert.match(await p.locator('.dht-psp-question').innerText(), /has been deleted/); await key('Escape', 500); assert.equal(await p.locator('.dht-psp-question').count(), 0); await key('Escape', 500);
    await to('System Information'); await key('Enter', 600);
    const page = p.locator('.dht-psp-info'); assert.deepEqual((await page.innerText()).split(/\n+/).filter(Boolean).slice(0, 6), ['System Software', 'Version 3.7.13', 'Nickname', 'DeckPlayer', 'MAC Address', 'A0:B1:C2:D3:E4:F5']); await shot('sysinfo');
    const mid = await page.locator('span').nth(2).evaluate((e) => { const b = e.getBoundingClientRect(); return [b.right, b.top + b.height / 2]; }); assert.ok(Math.abs(mid[1] - 400) < 2 && mid[0] < 640 && mid[0] > 610, String(mid));
    await key('Escape', 400); assert.equal(await page.count(), 0);
    // Battery Information, the row above it
    const lines = async () => (await page.innerText()).split(/\n+/).filter(Boolean).slice(0, 8), power = (o) => p.evaluate((o) => { window.SystemPowerStore = { batteryState: o }; }, o);
    await power({ eACState: 1, eBatteryState: 1, nSecondsRemaining: 9300 }); await key('ArrowUp', 250); assert.equal(await name(), 'Battery Information'); await key('Enter', 600); await shot('battery');
    assert.deepEqual(await lines(), ['Charge Level', '72%', 'Hours Left', "2:35'", 'Power Source', 'Battery', 'Battery Status', 'In Use']); await key('Escape', 400);
    await power({ eACState: 2, eBatteryState: 2, nSecondsRemaining: 0 }); await key('Enter', 600); assert.deepEqual(await lines(), ['Charge Level', '72%', 'Hours Left', '-', 'Power Source', 'External', 'Battery Status', 'Charging']); await key('Escape', 400);
    // L2 and R2 stay in the theme until they are allowed to change it
    const trigger = (button) => p.evaluate((button) => { const e = new CustomEvent('vgp_onbuttondown', { detail: { button }, bubbles: true, cancelable: true }); let on = 0; const f = () => on++; document.addEventListener('vgp_onbuttondown', f, true); document.querySelector('.dht-xmb-item').dispatchEvent(e); document.removeEventListener('vgp_onbuttondown', f, true); return on; }, button);
    assert.deepEqual([await trigger(7), await trigger(8), await trigger(5)], [0, 0, 1]); await key('ArrowUp', 250); await has(sel, 'Video Cache'); await key('ArrowUp', 250); await has(sel, 'Store Country', 'Automatic'); await key('ArrowUp', 250); await has(sel, 'L2 / R2 Buttons', 'Off'); await key('Enter', 400); await key('ArrowDown', 200); await key('Enter', 400); await has(sel, 'Switch Theme'); assert.deepEqual([await trigger(7), await trigger(8)], [1, 1]);
    await p.evaluate(() => localStorage.removeItem('dht-psp-l2r2'));
    await key('Escape', 400); for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute('data-name')) !== 'Video'; i++) await key('ArrowRight', 300); await key('Enter', 400); }

  // information of a game
  await key('Escape', 400); await key('ArrowRight', 400); await key('Enter', 600); for (let i = 0; i < 9 && !(await p.locator('.dht-xmb-item[data-selected="true"] .dht-xmb-game-icon').count()); i++) await key('ArrowDown', 200);
  await key('y', 500);
  await p.getByText('Information', { exact: true }).first().click(); await p.waitForTimeout(500);
  const info = p.locator('.dht-psp-info'); assert.equal(await info.count(), 1, 'information page');
  assert.match(await info.innerText(), /Title[\s\S]*Play Time[\s\S]*Last Played[\s\S]*Back/);
  assert.equal(await p.locator('.dht-xmb-game-backdrop').count(), 0, 'over the wave, not over the game picture'); await shot('info');
  await key('Escape', 400); assert.equal(await info.count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS PSP screens: settings with values and choice panel, video list and player, information');
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
