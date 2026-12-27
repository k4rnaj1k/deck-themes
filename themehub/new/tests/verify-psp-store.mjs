// The PSP home's own store page, over the preview's sample catalog. Build the preview first: node preview/build.mjs
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const { server, url } = await startPreviewServer(0);
const browser = await launch(), errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${url}?theme=psp&h=800&still=1&embed=1`);
  await p.locator('.dht-xmb-item[data-selected="true"]').waitFor();
  const key = async (k, ms = 80) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  const on = (c) => p.locator(`.dht-psp-store-${c}[data-selected="true"]`);
  await p.waitForTimeout(500);
  for (let i = 0; i < 9; i++) await key('ArrowRight');
  await key('Enter', 100);
  const store = p.locator('.dht-psp-store'); await store.waitFor();
  assert.equal(await p.locator('.dht-psp-store-busy').count(), 1, 'opens on the loading screen');
  await on('side').waitFor(); assert.equal(await on('side').innerText(), 'New Releases');
  assert.equal(await p.locator('.dht-xmb-clock').count(), 0, 'no clock over the store');
  // banners, then the rows below them
  await key('ArrowRight'); assert.equal(await on('banner').count(), 1);
  await key('ArrowRight'); await key('ArrowDown'); await key('ArrowUp'); await key('ArrowUp'); assert.equal(await on('head').getAttribute('aria-label'), 'Wishlist');
  await key('ArrowDown'); await key('Enter', 300); assert.equal(await store.getAttribute('data-page'), 'item', 'a banner opens its game');
  assert.match(await p.locator('.dht-psp-store-price').innerText(), /\d|Free|Owned/);
  await key('ArrowDown'); assert.equal(await on('button').innerText(), 'Screenshots');
  await key('Enter', 300); assert.equal(await p.locator('.dht-psp-photo').count(), 1, 'screenshots open full screen');
  await key('Escape', 200); assert.equal(await p.locator('.dht-psp-photo').count(), 0);
  await key('Escape', 200); assert.equal(await store.getAttribute('data-page'), 'home');
  assert.equal(await on('banner').count(), 1, 'back lands where it left');
  // a category
  await key('ArrowLeft'); await key('ArrowLeft'); assert.equal(await on('side').innerText(), 'Top Sellers');
  await key('Enter', 300); assert.equal(await store.getAttribute('data-page'), 'list');
  const first = await on('row').innerText(); await key('ArrowDown'); assert.notEqual(await on('row').innerText(), first);
  // search
  await key('y', 200); await p.locator('.dht-psp-dialog input').fill('hades'); await key('Enter', 300);
  assert.match(await on('row').innerText(), /Hades/, 'search results');
  // leaving asks first
  await key('Escape', 150); await key('Escape', 150);
  assert.equal(await p.locator('.dht-psp-dialog-choice[data-selected="true"]').innerText(), 'Yes');
  await key('ArrowRight'); await key('Enter', 150); assert.equal(await p.locator('.dht-psp-dialog').count(), 0, 'No stays');
  await key('Escape', 150); await key('Enter', 250); assert.equal(await store.count(), 0, 'Yes leaves');
  assert.equal(await p.locator('.dht-xmb-item[data-selected="true"]').count(), 1);
  assert.deepEqual(errors, []);
  console.log('PASS PSP store: loading, banners, game page, screenshots, categories, search, exit dialog');
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
