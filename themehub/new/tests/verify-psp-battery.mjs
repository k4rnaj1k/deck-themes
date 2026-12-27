// The charging battery: no picture of it may get stuck at the empty beginning of its animation.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { startPreviewServer } from '../preview/server.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), { build } = createRequire(import.meta.url)('esbuild');
const code = (await build({ entryPoints: [root + 'src/themes/psp/battery.ts'], bundle: true, write: false, format: 'iife', globalName: 'B', external: ['react'], banner: { js: 'var require=()=>({createContext:()=>({})});' } })).outputFiles[0].text;
const browser = await launch();
const { server, url } = await startPreviewServer(0);
try {
  // 1. the drawing itself: drawn anew three times a second, it still fills up
  const p = await browser.newPage();
  await p.setContent('<div id="a"></div>'); await p.addScriptTag({ content: code });
  const seen = await p.evaluate(async () => {
    const a = document.getElementById('a'), bars = () => [...a.querySelectorAll('svg')].slice(1).filter((s) => +getComputedStyle(s).opacity > 0.5).length, all = new Set();
    const draw = () => { a.innerHTML = B.batteryDrawing(0.5, true, true, 2); }; draw();
    const t = setInterval(draw, 350), end = performance.now() + 3600;
    while (performance.now() < end) { all.add(bars()); await new Promise((r) => setTimeout(r, 40)); }
    clearInterval(t); return [...all].sort();
  });
  assert.deepEqual(seen, [0, 1, 2, 3], 'drawn anew again and again, it goes on filling');
  // 2. in the home: while ThemeHub halts all animations, the battery stands still with all its bars
  const h = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await h.goto(`${url}?theme=psp&embed=1&charging=1&h=800`); await h.locator('.dht-xmb-battery').waitFor();
  await h.evaluate(() => window.__updateTheme({ animations: true })); await h.waitForTimeout(300);
  const battery = () => h.evaluate(() => { const b = document.querySelector('.dht-xmb-battery'), s = [...b.querySelectorAll('svg')]; return { moving: s.some((x) => getComputedStyle(x).animationName.startsWith('dhtPspCharge')), bars: s.length === 1 ? s[0].querySelectorAll('rect').length - 2 : null, halted: !!b.closest('[data-dht-stage-active=false]') }; });
  assert.deepEqual(await battery(), { moving: true, bars: null, halted: false }, 'it moves while the home is in front');
  const hide = async (on) => { await h.evaluate((on) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on); await h.waitForTimeout(400); };
  await hide(true); assert.deepEqual(await battery(), { moving: false, bars: 3, halted: true }, 'halted: all bars, not an empty case');
  await hide(false); assert.deepEqual(await battery(), { moving: true, bars: null, halted: false }, 'and it moves again');
  console.log('PASS the charging battery never stays empty');
} finally { await browser.close(); server.closeAllConnections(); server.close(); }
