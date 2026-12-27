// The PSP home's video player and the publishing of screenshots. Build the preview first: node preview/build.mjs
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const { server, url } = await startPreviewServer(0);
const browser = await launch(), errors = [], out = process.env.SHOTS;
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(String(e)));
  const shot = (n) => out && p.screenshot({ path: `${out}-${n}.png` }), key = async (k, ms = 250) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  // two seconds, recorded here, cut into head and body: a hundred bodies are a recording of 200 s in pieces, as Steam keeps them
  await p.goto(url + '?theme=psp&embed=1');
  const [init, chunk] = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
    const r = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm;codecs=vp8' }), parts = []; r.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok) => (r.onstop = ok)); r.start();
    for (let i = 0; i < 30; i++) { g.fillStyle = `hsl(${200 + i * 3} 50% 30%)`; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.fillRect(i * 9, 80, 20, 20); await new Promise((ok) => setTimeout(ok, 66)); }
    r.stop(); await done;
    const all = new Uint8Array(await new Blob(parts).arrayBuffer()), at = all.findIndex((b, i) => b === 0x1f && all[i + 1] === 0x43 && all[i + 2] === 0xb6 && all[i + 3] === 0x75 && all[i + 4] === 1), size = all.slice(at + 5, at + 12).reduce((n, b) => n * 256 + b, 0); // (the index names the block, too: without a length)
    const link = (b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob([b])); });
    return [await link(all.slice(0, at)), await link(all.slice(at, at + 12 + size))];
  });
  await p.addInitScript(([init, chunk]) => {
    const st = () => ({ kind: 'video', mime: 'video/webm', codecs: 'vp8', init, chunks: Array(50).fill(chunk) });
    window.__testVideos = { ok: true, videos: [{ id: 'long', kind: 'recording', name: '', appid: 0, created: 1790000000, duration: 200, size: 0, thumb: '', folder: 'video', parts: [{ streams: [st()], duration: 100 }, { streams: [st()], duration: 100 }] }] };
    window.__sent = []; window.__answer = true;
    (window.SteamClient ??= {}).Screenshots = { UploadLocalScreenshot: async (...a) => { window.__sent.push(a); await new Promise((r) => setTimeout(r, 300)); return window.__answer; }, GetLocalScreenshotByHandle: async () => ({ bUploaded: false }) };
  }, [init, chunk]);
  await p.goto(`${url}?theme=psp&h=800&still=1&embed=1`);
  const sel = p.locator('.dht-xmb-item[data-selected="true"]'), cat = async (name) => { for (let i = 0; i < 9 && (await p.locator('.dht-xmb-cat[data-selected="true"], [data-category][data-selected="true"]').first().innerText().catch(() => '')) !== name; i++) await key('ArrowLeft', 200); };
  await sel.waitFor(); await p.waitForTimeout(500); await key('ArrowUp', 100);
  void cat;
  const toColumn = async (text) => { for (let i = 0; i < 9; i++) await key('ArrowLeft', 60); await p.waitForTimeout(250); for (let i = 0; i < 9 && !text.test(await sel.innerText().catch(() => '')); i++) await key('ArrowRight', 300); assert.match(await sel.innerText(), text); };
  const video = p.locator('.dht-psp-video video').first(), clock = async () => (await p.locator('.dht-psp-video-clock').innerText()).replace(/\s/g, ''), sec = (t) => t.split(':').reduce((a, x) => a * 60 + +x, 0), at = async () => sec((await clock()).split('/')[0]);
  const label = () => p.locator('.dht-psp-panel-name').innerText(), status = () => p.locator('.dht-psp-status').innerText(), seen = () => p.locator('.dht-psp-video-time').evaluate((e) => e.style.opacity);
  const to = async (row, name) => { for (let i = 0; i < 3; i++) await key('ArrowUp', 40); for (let i = 0; i < row; i++) await key('ArrowDown', 40); for (let i = 0; i < 11; i++) await key('ArrowLeft', 25); for (let i = 0; i < 11 && !(await label()).startsWith(name); i++) await key('ArrowRight', 40); assert.ok((await label()).startsWith(name), `${name}: ${await label()}`); };

  await toColumn(/\d Video/); await key('Enter', 500); await key('Enter', 1200);
  // how long it is and what is left are known at once, though only the first pieces are loaded
  assert.match(await clock(), /^00:00:0\d\/00:03:20$/); assert.equal(await seen(), '1', 'the time shows at the start');
  const left = sec((await p.locator('.dht-psp-video-left').innerText()).slice(1)); assert.ok(left >= 196 && left <= 200, `left: ${left}`);
  assert.ok((await video.evaluate((v) => v.buffered.end(0))) < 60, 'not everything is loaded');
  await p.waitForTimeout(4200); assert.equal(await seen(), '0', 'then only the video'); assert.equal(await p.locator('.dht-psp-titlebar').count(), 0);
  // the control panel: "Display" is chosen first, and stays as it was left
  await key('y', 400); assert.equal(await label(), 'Display'); await shot('panel'); await key('Enter', 300); assert.match(await p.locator('.dht-psp-titlebar').innerText(), /Steam[\s\S]*2026\//); await shot('display');
  for (const [row, names] of [[0, ['Scene Search', 'Go To', 'Audio Options', 'Subtitle Options', 'Screen Mode', 'Display', 'Help']], [1, ['Previous', 'Next', 'Fast Reverse', 'Fast Forward', 'Slow Motion', 'Frame Advance', 'Play', 'Playback Speed (+)', 'Playback Speed (-)', 'Pause', 'Stop']], [2, ['A-B Repeat', 'Repeat', 'Shuffle', 'Clear']]]) for (const n of [names[0], names.at(-1)]) await to(row, n);
  await to(0, 'Screen Mode'); await key('Enter'); assert.equal(await status(), 'Zoom'); assert.equal(await video.evaluate((v) => v.style.objectFit), 'cover'); for (let i = 0; i < 4; i++) await key('Enter', 120); assert.equal(await status(), 'Normal');
  await to(1, 'Frame Advance'); await key('Enter', 400); const still = await video.evaluate((v) => v.currentTime); await key('Enter', 400); const one = (await video.evaluate((v) => v.currentTime)) - still; assert.ok(one > 0.02 && one < 0.05, `one picture: ${one}`);
  await to(0, 'Help'); await key('Enter', 400); assert.match(await p.locator('.dht-psp-videohelp').innerText(), /Scene Search[\s\S]*Fast Forward/); await shot('help'); await key('Escape', 300); assert.equal(await p.locator('.dht-psp-panel').count(), 1);
  await key('Escape', 300); assert.equal(await p.locator('.dht-psp-panel').count(), 0);
  // ▲ ▼ change the speed, ▶ winds forward in three steps, ✕ plays on
  await key('Enter', 300); if (await video.evaluate((v) => v.paused)) await key('Enter', 300);
  await key('ArrowDown', 350); assert.equal(await p.locator('.dht-psp-video-speed').innerText(), 'x0.9'); assert.equal(await video.evaluate((v) => v.playbackRate), 0.9); await key('ArrowUp', 350); assert.equal(await p.locator('.dht-psp-video-speed').count(), 0);
  const from = await at(); await key('ArrowRight', 1000); assert.equal(await status(), 'Forward 1'); await shot('forward'); const one1 = (await at()) - from; assert.ok(one1 >= 4 && one1 <= 16, `Forward 1: ${one1} s`);
  await key('ArrowRight', 150); assert.equal(await status(), 'Forward 2'); await key('ArrowRight', 1200); assert.equal(await status(), 'Forward 3'); await key('Enter', 1500);
  const far = await at(); assert.ok(far > 60 && far < 200, `far ahead: ${far}`); assert.equal(await video.evaluate((v) => v.paused), false); await p.waitForTimeout(1500); assert.ok((await at()) > far, 'it plays there, though it was not loaded');
  // …and all the way back, to what has been dropped meanwhile
  await key('ArrowLeft', 100); await key('ArrowLeft', 100); await key('ArrowLeft', 100); for (let i = 0; i < 40 && (await at()) > 0; i++) await p.waitForTimeout(200); await p.waitForTimeout(1800);
  const near = await at(); assert.ok(near >= 1 && near < 15, `from the start again: ${near}`);
  // Go To: digit by digit
  await key('y', 300); await to(0, 'Go To'); await key('Enter', 400); const goto = p.locator('.dht-psp-goto'); await shot('goto'); await key('ArrowLeft', 80); await key('ArrowRight', 80); await key('ArrowUp', 100); await key('ArrowUp', 100); assert.match(await goto.innerText(), /3/); await key('Enter', 1500); assert.equal(await goto.count(), 0); const went = await at(); assert.ok(went >= 120 && went < 145, `Go To: ${went}`);
  // Scene Search: pictures at equal distances, found by a second, silent player
  await key('x', 1500); const scenes = p.locator('.dht-psp-scenes'); assert.match(await scenes.innerText(), /15 Second Intervals[\s\S]*Scene Search/); for (let i = 0; i < 25 && (await scenes.locator('canvas').count()) < 5; i++) await p.waitForTimeout(200); assert.ok((await scenes.locator('canvas').count()) >= 5, 'the pictures come'); await shot('scenes');
  assert.ok(await scenes.locator('[data-selected="true"] canvas').evaluate((c) => { const d = c.getContext('2d').getImageData(10, 10, 1, 1).data; return d[2] > 40; }), 'a picture of the video');
  await key('ArrowUp', 200); assert.match(await scenes.innerText(), /30 Second/); for (let i = 0; i < 7; i++) await key('ArrowLeft', 60); await key('ArrowRight', 100); await key('Enter', 1200); const scene = await at(); assert.ok(scene >= 30 && scene < 36, `the chosen scene: ${scene}`);
  // A-B: the part between the two presses again and again
  await key('y', 300); await to(2, 'A-B'); await key('Enter', 100); assert.equal(await status(), 'A-'); await p.waitForTimeout(1300); const a = await at(); await key('Enter', 100); await p.waitForTimeout(3500); assert.ok((await at()) <= a + 1, 'it stays in the part'); await to(2, 'Clear'); await key('Enter', 100); await key('Escape', 200);
  await key('l', 10); await key('Escape', 500); assert.equal(await p.locator('.dht-psp-video').count(), 0);
  // the menu of a video
  await key('y', 500); const menu = p.locator('.dht-psp-menu, .dht-xmb-menu, [role="menu"]').first(); void menu; assert.match(await p.locator('body').innerText(), /Play[\s\S]*Information/); await key('ArrowDown', 150); await key('Enter', 500); assert.match(await p.locator('.dht-psp-info').innerText(), /Length\s+00:03:20/); await shot('vinfo'); await key('Escape', 400);
  await key('Enter', 900); assert.equal(await p.locator('.dht-psp-titlebar').count(), 1, 'Display is remembered'); await key('Escape', 400);

  // screenshots: the published one carries the sign, the others can be published
  await key('Escape', 300); await toColumn(/\d Image/); await key('Enter', 500); await key('ArrowDown', 200); for (let i = 0; i < 9 && !/^[2-9] Images/m.test((await sel.innerText()).split('\n').at(-1)); i++) await key('ArrowDown', 200); await key('Enter', 500);
  const sign = p.locator('.dht-xmb-label .dht-psp-published'); assert.equal(await sign.count(), 0); await key('ArrowDown', 300); assert.equal(await sign.count(), 1); await shot('row');
  const rows = async () => (await p.locator('.dht-psp-options, .dht-psp-menupage, [class*="dht-psp-row"], [role="menuitem"]').allInnerTexts()).map((t) => t.trim()).filter(Boolean); void rows;
  const pick = async (name) => { await key('y', 500); const all = p.getByText(name, { exact: true }); if (!(await all.count())) return false; for (let i = 0; i < 6; i++) { if ((await p.locator('[data-selected="true"]', { hasText: new RegExp(`^${name}$`) }).count()) || (await p.locator('[aria-selected="true"]', { hasText: new RegExp(`^${name}$`) }).count())) break; await key('ArrowDown', 120); } return true; };
  assert.equal(await pick('Publish'), false, 'published already'); await key('Escape', 300);
  assert.ok(await pick('Information')); await key('Enter', 500); assert.match(await p.locator('.dht-psp-info').innerText(), /Published\s+Public/); assert.equal(await p.locator('.dht-psp-info .dht-psp-published').count(), 1); await shot('pinfo'); await key('Escape', 400);
  await key('ArrowUp', 300); assert.ok(await pick('Publish')); await shot('pmenu'); await key('Enter', 500);
  const page = p.locator('.dht-psp-publish'), step = () => page.getAttribute('data-step'), chosen = () => page.locator('[data-selected="true"]').innerText();
  assert.equal(await step(), 'who'); assert.equal(await chosen(), 'Public'); await shot('who'); await key('ArrowDown', 120); assert.equal(await chosen(), 'Friends Only'); await key('Enter', 300);
  assert.equal(await step(), 'ask'); assert.match(await page.innerText(), /will be published[\s\S]*Friends Only/); assert.equal(await chosen(), 'No'); await shot('ask'); await key('Enter', 300); assert.equal(await step(), 'who'); assert.deepEqual(await p.evaluate(() => window.__sent), [], 'nothing is sent without Yes');
  await key('Enter', 300); await p.evaluate(() => { window.__answer = false; }); await key('ArrowLeft', 120); await key('Enter', 150); assert.equal(await step(), 'busy'); await p.waitForTimeout(500); assert.equal(await step(), 'failed'); assert.match(await page.innerText(), /could not be published/); await shot('failed'); await key('Escape', 400); assert.equal(await sign.count(), 0);
  await p.evaluate(() => { window.__answer = true; window.__sent = []; }); assert.ok(await pick('Publish')); await key('Enter', 400); await key('ArrowDown', 100); await key('Enter', 300); await key('ArrowLeft', 100); await key('Enter', 700); assert.equal(await step(), 'done'); await shot('done');
  const sent = await p.evaluate(() => window.__sent); assert.equal(sent.length, 1); assert.equal(typeof sent[0][0], 'string'); assert.deepEqual(sent[0].slice(1), [1, 4]); await key('Escape', 400); assert.equal(await page.count(), 0); assert.equal(await sign.count(), 1, 'the sign is there at once');
  // the viewer: name, number and date at the top, "Publish" in its control panel
  await key('Enter', 700); await key('y', 400); assert.equal(await label(), 'View Mode'); await key('ArrowLeft', 100); assert.equal(await label(), 'Published'); await key('ArrowRight', 60); await key('ArrowRight', 100); assert.equal(await label(), 'Display'); await key('Enter', 300); assert.match(await p.locator('.dht-psp-titlebar').innerText(), /\(1\/\d\)/); assert.equal(await p.locator('.dht-psp-titlebar .dht-psp-published').count(), 1); await shot('viewer');
  assert.deepEqual(errors, []); console.log('PASS PSP video player, publishing screenshots');
} catch (e) { if (out) for (const c of browser.contexts()) for (const q of c.pages()) await q.screenshot({ path: `${out}-error.png` }); console.log(errors); throw e;
} finally { await browser.close(); server.closeAllConnections?.(); server.close(); }
