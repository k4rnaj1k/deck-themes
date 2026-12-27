// PSP store: announcements with Steam's markup (headings, lists, pictures, videos, links) and prices of the account's own country.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const shots = process.argv[2], real = process.argv[3]; // [pictures] [a saved answer of Steam's news service]

// ── the country ──
mkdirSync('out/store-country-test', { recursive: true });
const file = resolve('out/store-country-test/country.mjs');
await build({ entryPoints: ['src/storeCountry.ts'], bundle: true, platform: 'node', format: 'esm', outfile: file });
let n = 0;
const country = async ({ here = 'PL', wallet = '', currency, choice = '' }) => {
  const asked = [], store = { 'themehub.storeCountry': choice };
  globalThis.localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  globalThis.App = { m_CurrentUser: { strSteamID: '1', strAccountBalance: wallet } };
  globalThis.SteamClient = { User: { GetIPCountry: async () => here } };
  globalThis.__testSignedInFetch = async (url, o) => { asked.push(o.credentials); if (!currency) throw Error('offline'); return { json: async () => ({ 1: { success: true, data: [] }, 2: { success: true, data: { price_overview: { currency } } } }) }; };
  const api = await import(`${pathToFileURL(file)}?${n++}`);
  return [await api.storeCountry(), asked.join()];
};
assert.deepEqual(await country({ wallet: '12,50₴' }), ['UA', ''], 'the wallet says it');
assert.deepEqual(await country({ currency: 'UAH' }), ['UA', 'include'], 'an empty wallet: the price Steam shows this account');
assert.deepEqual(await country({ wallet: '$5.00', here: 'AR' }), ['AR', ''], 'a dollar country keeps its own prices');
assert.deepEqual(await country({ wallet: '$5.00' }), ['US', '']); assert.deepEqual(await country({ wallet: '3,20€', here: 'FR' }), ['FR', '']); assert.deepEqual(await country({ wallet: '3,20€' }), ['DE', '']);
assert.deepEqual(await country({}), ['PL', 'include'], 'nothing known: the address'); assert.deepEqual(await country({ choice: 'UA', wallet: '3 zł' }), ['UA', ''], 'the setting wins');
assert.deepEqual(await country({ here: undefined, currency: 'KZT' }), ['KZ', 'include']);

// ── Steam's markup ──
const words = resolve('out/store-country-test/markup.mjs');
await build({ entryPoints: ['src/themes/psp/markup.ts'], bundle: true, platform: 'node', format: 'esm', outfile: words });
const { entities, parse } = await import(pathToFileURL(words));
assert.equal(entities('It&#x27;s &#39;5&#8364;&#39; &amp;lt; &lt;b&gt; &#x110000;'), "It's '5€' &lt; <b> ", 'letters written as numbers, decimal or hexadecimal');
assert.deepEqual(parse('[noparse][b]x[/b][/noparse] [b]y[/b]').map((x) => (typeof x === 'string' ? x : [x.tag, ...x.kids])), ['[b]', 'x', '[/b]', ' ', ['b', 'y']], 'brackets inside noparse are text');

// ── the article ──
const img = (c) => `{STEAM_CLAN_IMAGE}/1/${c}.png`;
const body = real ? '' : `[h2]Patch [b]1.5[/b][/h2][p align="start"]Hello &amp; welcome, [i]player[/i] [u]one[/u] [strike]two[/strike].[/p][p][/p][p][img src="${img('one')}"][/img][/p]
[list][*][p]First \\[PC] thing[/p][/*][*][p]Second[/p][list][*][p]Inner[/p][/*][/list][/*][/list][olist][*]Uno\n[*]Dos[/olist]
[p]See [url="https://example.com/x"]the page[/url] and [url=https://example.com/y]more[/url]. [PC] stays. <b>Old</b> style<br>line[/p][hr][/hr]
[previewyoutube="abcDEF12345;full"][/previewyoutube][p]${'Some longer text of the update. '.repeat(40)}[/p]
[carousel][img src="${img('two')}"][/img][img src="${img('three')}"][/img][/carousel]
[p]${'More text of the update. '.repeat(40)}[/p][video webm="https://clan.fastly.steamstatic.com/images/1/v.webm" mp4="https://clan.fastly.steamstatic.com/images/1/v.mp4" poster="${img('four')}" autoplay="true" controls="false"][/video]
[table][tr][th]Name[/th][th]Value[/th][/tr][tr][td]Speed[/td][td]+10%[/td][/tr][/table][p][dynamiclink href="https://store.steampowered.com/app/435150/Divinity_Original_Sin_2/"][/dynamiclink][/p][quote]Bye[/quote][img]javascript:alert(1)[/img]`;
const { server, url } = await startPreviewServer(0), browser = await launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [], asked = [];
  p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(String(e)));
  if (!real) {
    await p.route(/steamstatic\.com\/images|img\.youtube\.com/, (r) => { asked.push(r.request().url()); return /\.(webm|mp4)$/.test(r.request().url()) ? r.abort() : r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#c43"/></svg>' }); });
    await p.route(/youtube-nocookie\.com/, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<script>window.log=[];onmessage=(e)=>{const d=JSON.parse(e.data);if(d.event==="listening")parent.postMessage(JSON.stringify({event:"infoDelivery",info:{playerState:window.st??1,currentTime:30}}),"*");else{window.log.push(d.func+":"+d.args.join());window.st=d.func==="pauseVideo"?2:1;}}</script>' }); });
  }
  const items = real ? JSON.parse(readFileSync(real, 'utf8')).appnews.newsitems.map((x) => ({ id: x.gid, appid: x.appid, game: 'Game', title: x.title, text: '', body: x.contents, date: x.date })) : [{ id: 'a', appid: 1145360, game: 'Hades', title: 'Update', text: 'x', body, date: 1790000000 }];
  await p.addInitScript((l) => { window.__testNews = l; }, items);
  await p.goto(`${url}?theme=psp&h=800&still=1&embed=1`); await p.locator('.dht-xmb-item[data-selected="true"]').waitFor(); await p.waitForTimeout(500);
  const key = async (k, ms = 80) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
  for (let i = 0; i < 9; i++) await key('ArrowRight');
  await key('Enter', 1700);
  const open = async (i) => { await p.locator('.dht-psp-store-news').nth(i).click(); await p.waitForTimeout(700); };
  const art = p.locator('.dht-psp-store-article'), on = () => p.evaluate(() => document.querySelector('.dht-psp-news-media[data-on=true]')?.dataset.kind ?? ''), foot = () => p.locator('.dht-psp-store').innerText();
  if (real) { // only pictures, to look at
    for (let i = 0; i < Math.min(items.length, 3); i++) { await open(i); await p.waitForTimeout(1800); for (let k = 0; k < 3; k++) { await p.screenshot({ path: `${shots}-${i}-${k}.png` }); for (let j = 0; j < 4; j++) await key('ArrowDown', 260); await p.waitForTimeout(900); } await key('Escape', 400); }
  } else {
    await open(0);
    const text = await art.innerText();
    for (const s of ['Patch 1.5', 'Hello & welcome, player one two.', 'First [PC] thing', 'Inner', 'See the page and more. [PC] stays. Old style\nline', 'Divinity Original Sin 2']) assert.ok(text.includes(s), s);
    assert.doesNotMatch(text, /\[\/?(p|b|h2|list|url|img|\*)|STEAM_CLAN|&amp;/, 'no markup is left');
    assert.deepEqual(await art.evaluate((e) => ['.dht-psp-news-head', '.dht-psp-news-list', 'b', 'i', 'u', 's', 'td', 'th'].map((s) => e.querySelectorAll(s).length)), [1, 3, 2, 1, 1, 1, 2, 2]);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.dht-psp-news-media')].map((e) => e.dataset.kind)), ['image', 'youtube', 'image', 'video', 'link'], 'nothing but web addresses');
    assert.ok(asked.includes('https://clan.fastly.steamstatic.com/images/1/one.png'));
    if (shots) await p.screenshot({ path: `${shots}-article.png` });
    // the picture in view opens in the viewer, among all pictures of the article
    assert.equal(await on(), 'image'); assert.match(await foot(), /View[\s\S]*Open in Steam/);
    await key('Enter', 400); assert.equal(await p.locator('.dht-psp-photo').count(), 1); await key('Escape', 300); assert.equal(await p.locator('.dht-psp-photo').count(), 0); assert.equal(await art.count(), 1);
    // the YouTube video plays here
    for (let i = 0; i < 12 && (await on()) !== 'youtube'; i++) await key('ArrowDown', 350);
    assert.equal(await on(), 'youtube'); assert.match(await foot(), /Play/);
    await key('Enter', 1500); const film = p.locator('.dht-psp-news-video'); assert.equal(await film.getAttribute('data-state'), 'play');
    assert.ok(asked.some((x) => x.includes('/embed/abcDEF12345?') && x.includes('autoplay=1')));
    await key('ArrowRight', 200); await key('Enter', 900); assert.equal(await film.getAttribute('data-state'), 'pause');
    assert.deepEqual(await p.frames().find((f) => f.url().includes('youtube')).evaluate(() => window.log), ['seekTo:40,true', 'pauseVideo:']);
    if (shots) await p.screenshot({ path: `${shots}-video.png` });
    await key('Escape', 300); assert.equal(await film.count(), 0); assert.equal(await art.count(), 1);
    const seen = new Set(); for (let i = 0; i < 40; i++) { await key('ArrowDown', 230); seen.add(await on()); } assert.ok(seen.has('video') && seen.has('link'), [...seen].join());
    // a file that does not play says so
    for (let i = 0; i < 20 && (await on()) !== 'video'; i++) await key('ArrowUp', 300);
    await key('Enter', 900); assert.equal(await film.getAttribute('data-state'), 'failed'); await key('Escape', 300);
    await key('Escape', 400); assert.equal(await art.count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log('PASS PSP news and store country');
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
