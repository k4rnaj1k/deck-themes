// The PSP home without a theme file: the console's proportions, folders, row names and background
// (measured on firmware 6.61). Build the preview first: node preview/build.mjs
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const { server, url } = await startPreviewServer(0);
const browser = await launch();
const errors = [], u = 1280 / 480, near = (a, b, m, d = 2) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a}, expected ~${b}`);
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${url}?theme=psp&h=800&still=1`);
  await p.evaluate(() => window.__updateTheme({ animations: false, xmb: { ...window.__getThemeSettings().xmb, pspColor: 7, pspSize: 'console' } }));
  const row = '.dht-xmb-item[data-selected="true"]';
  await p.locator(row).waitFor();
  const place = (sel) => p.locator(sel).first().evaluate((e) => { const r = (e.querySelector('.dht-xmb-placed') ?? e.firstElementChild).getBoundingClientRect(), root = document.querySelector('.dht-root'), o = root.getBoundingClientRect(), k = e.offsetWidth / e.getBoundingClientRect().width; return [(r.left - o.left + r.width / 2) * k, (r.top - o.top + r.height / 2) * k]; });
  let [x, y] = await place(row);
  near(x, 109 * u, 'icon column'); near(y, 136 * u, 'selected row');
  assert.equal(await p.locator('.dht-xmb-wave').evaluate((e) => getComputedStyle(e).mixBlendMode), 'plus-lighter', 'the sheet is added to the gradient');
  // names around the selected row: shown while scrolling, gone at rest
  const other = () => p.locator('.dht-xmb-item[data-selected="false"] .dht-xmb-label').first().evaluate((e) => +e.style.opacity);
  await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150);
  assert.ok(await other() > 0.2, 'names show while scrolling');
  await p.waitForTimeout(1500);
  assert.equal(await other(), 0, 'names fade at rest');
  // the games are in the Memory Stick, the column's last row and its starting place; it opens to the right, folders first
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
  assert.match(await p.locator(row).innerText(), /^Memory Stick/, 'the Memory Stick is the start row');
  await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  [x, y] = await place(row);
  near(x, 92 * u, 'the list stands beside the category'); near(y, 136 * u, 'and its row on the console\'s line');
  assert.equal(await p.locator('.dht-xmb-parent[data-open="true"]').count(), 1, 'the Memory Stick is kept on the left');
  assert.equal(await p.locator(`${row} .dht-xmb-photofolder`).count(), 1, 'a folder comes first');
  await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  assert.equal(await p.locator('.dht-xmb-item').first().evaluate((e) => !!e.querySelector('.dht-xmb-game-icon')), true, 'a folder opens on its games');
  near((await place(row))[0], 92 * u, 'games beside the category');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300);
  for (let i = 0; i < 9 && !(await p.locator(`${row} .dht-xmb-game-icon`).count()); i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200); }
  // a game that has a background picture shows it in place of its name
  await p.waitForTimeout(1300);
  assert.equal(await p.locator('.dht-xmb-game-backdrop').count(), 1, 'the game shows its background');
  assert.equal(await p.locator(`${row} .dht-xmb-label`).evaluate((e) => getComputedStyle(e).visibility), 'hidden', 'and no name');
  // holding a direction fills in the rows between two repeats (20 a second), and stops soon after
  const at = () => p.locator(row).evaluate((e) => [...e.parentElement.children].indexOf(e));
  const from = await at();
  await p.evaluate(async () => { for (let i = 0; i < 3; i++) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', repeat: i > 0, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 160)); } });
  await p.waitForTimeout(400);
  const ran = await p.locator(row).getAttribute('data-name');
  await p.waitForTimeout(400);
  assert.equal(await p.locator(row).getAttribute('data-name'), ran, 'the scroll stops by itself');
  assert.ok(await at() - from >= 5, `held scrolling runs faster than the repeats: ${await at() - from} rows`);
  // the glow is behind the selected row only, holds still without animations and pulses with them (0.6 s each way)
  const glow = () => p.locator('.dht-xmb-glow').evaluateAll((g) => g.map((e) => [!!e.closest('[data-selected="true"]'), getComputedStyle(e).animationName, getComputedStyle(e).animationDuration]));
  assert.deepEqual((await glow()).map((g) => g.slice(0, 2)), [[true, 'none']], 'one still glow');
  await p.evaluate(() => window.__updateTheme({ animations: true })); await p.waitForTimeout(100);
  assert.deepEqual(await glow(), [[true, 'dhtPspGlow', '0.604s']], 'the glow pulses');
  await p.evaluate(() => window.__updateTheme({ animations: false }));
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300);
  assert.equal(await p.locator('.dht-xmb-parents').count(), 0, 'left leaves the Memory Stick');
  // a list's icons keep one size, and pass behind the category's icon
  const sizes = await p.locator('.dht-xmb-item:not(:has(.dht-xmb-game-icon)) .dht-xmb-placed').evaluateAll((e) => [...new Set(e.map((x) => Math.round(x.getBoundingClientRect().width)))]);
  assert.equal(sizes.length, 1, 'plain icons keep one size');
  assert.equal(await p.locator('.dht-xmb-cat[data-selected="true"]').evaluate((e) => getComputedStyle(e).zIndex), '1', 'category icons are in front of the rows');
  // the clock's battery is three bars in an outline (72% in the preview: all three lit)
  assert.equal(await p.locator('.dht-xmb-battery').getAttribute('data-bars'), '3', 'battery bars');
  // triangle: a full-height panel on the right third, which must not push the screen sideways as it slides in
  await p.evaluate(() => window.__updateTheme({ animations: true }));
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
  assert.equal(await p.locator('.dht-xmb-leaving').count(), 0, 'the old column is gone after the switch');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
  await p.keyboard.press('y'); await p.waitForTimeout(500);
  const box = await p.locator('.dht-psp-options').boundingBox(), screen = await p.locator('.dht-root').boundingBox();
  near(box.x + box.width, screen.x + screen.width, 'panel at the right edge'); near(box.width, screen.width / 3, 'panel is a third wide', 8); near(box.height, screen.height, 'panel is full height');
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.scrollLeft).length), 0, 'the menu leaves the screen in place');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.evaluate(() => window.__updateTheme({ animations: false }));
  // Photo: Memory Stick, folders with a picture in them, thumbnails with their format, and the viewer with its control panel
  const to = async (n) => { for (let i = 0; i < 9 && await p.locator('.dht-xmb-cat[data-selected="true"]').getAttribute('data-name') !== n; i++) { await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); } };
  for (let i = 0; i < 8; i++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(60); }
  await to('Music');
  await p.locator('.dht-xmb-item:has-text("Memory Stick")').waitFor();
  await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  assert.equal(await p.locator(`${row} .dht-xmb-num`).innerText(), '1', 'tracks are numbered');
  near((await place(row))[0], 136 * u, 'track column');
  await p.keyboard.press('Enter'); await p.locator('.dht-psp-music-bar').waitFor();
  assert.equal(await p.locator('.dht-xmb-clock').count(), 0, "the player's bar takes the clock's place");
  await p.keyboard.press('y'); await p.locator('.dht-psp-panel').waitFor();
  assert.equal(await p.locator('.dht-psp-panel-name').innerText(), 'Play');
  await p.keyboard.press('ArrowRight'); assert.equal(await p.locator('.dht-psp-panel-name').innerText(), 'Pause');
  await p.keyboard.press('ArrowDown'); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter');
  assert.match(await p.locator('.dht-psp-panel-name').innerText(), /^Repeat: All/, 'the panel works the player');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); assert.equal(await p.locator('.dht-psp-panel').count(), 0);
  await p.evaluate(() => window.__musicPlayer.stop()); await p.waitForTimeout(200);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  await to('Photo');
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  assert.ok(await p.locator('.dht-xmb-photofolder img').count() > 1, 'folders show a picture');
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  near(await p.locator(`${row} .dht-xmb-photo`).evaluate((e) => e.offsetWidth), 72 * u, 'thumbnail width');
  assert.match(await p.locator(`${row} .dht-xmb-format`).innerText(), /^[A-Z]{3,4}$/);
  await p.keyboard.press('Enter'); await p.locator('.dht-psp-photo').waitFor();
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  assert.equal(await p.locator('.dht-psp-photo').count(), 0, 'B closes the picture');
  assert.equal(await p.locator('.dht-xmb-item').evaluateAll((e) => e.findIndex((x) => x.dataset.selected === 'true')), 1, 'the list follows the picture');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  // Auto draws the screen a little smaller than the console
  await p.evaluate(() => window.__updateTheme({ xmb: { ...window.__getThemeSettings().xmb, pspSize: 'auto' } })); await p.waitForTimeout(300);
  near((await place(row))[0], 109 * u * 0.85, 'auto size');
  // CSS themes can still replace the background and switch the wave off
  await p.addStyleTag({ content: ':root{--dht-xmb-bg:rgb(1, 2, 3);--dht-xmb-wave:off}' });
  assert.equal(await p.locator('.dht-xmb-bg').evaluate((e) => getComputedStyle(e).backgroundColor), 'rgb(1, 2, 3)', '--dht-xmb-bg');
  // the smaller layout is still there
  await p.evaluate(() => window.__updateTheme({ xmb: { ...window.__getThemeSettings().xmb, pspSize: 'compact' } })); await p.waitForTimeout(500);
  near((await place(row))[0], 250, 'compact column');
  assert.equal(await p.locator('.dht-xmb-item:has-text("Memory Stick")').count(), 0, 'compact keeps the games in the column');
  assert.deepEqual(errors, []);
  console.log('PASS PSP stock look: places, focus, names, folders, background hooks, compact layout');
} finally {
  await browser.close(); server.closeAllConnections(); server.close();
}
