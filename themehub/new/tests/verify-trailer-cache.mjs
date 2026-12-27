// The trailer cache in a real browser: pieces are fetched once, the background job is slow, waits for the home, and stops when told no.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { chromium } from "playwright";
const js = (await build({ entryPoints: ["src/trailerCache.ts"], bundle: true, write: false, format: "iife", globalName: "T" })).outputFiles[0].text;
const server = createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end("<p>"); }).listen(0);
await new Promise((r) => server.once("listening", r));
const b = await chromium.launch();
try {
  const p = await b.newPage(); await p.goto(`http://localhost:${server.address().port}/`); await p.addScriptTag({ content: js });
  const r = await p.evaluate(async () => {
    const out = {}, sleep = (ms) => new Promise((f) => setTimeout(f, ms)); let calls = [];
    const get = async (u) => { calls.push([u, performance.now()]); return new Uint8Array(1000).fill(7).buffer; };
    window.__testTrailerPace = 0.004; // 20 s → 80 ms
    const a = await T.cachedPiece(5, "https://x/a.m4s?t=1", get), b = await T.cachedPiece(5, "https://x/a.m4s?t=2", get);
    out.once = calls.length; out.same = a.byteLength === 1000 && new Uint8Array(b)[9] === 7; out.size = T.trailerCacheSize();
    calls = []; let free = false; const asked = [];
    const games = [{ appid: 1, lastPlayed: 1, installed: false }, { appid: 2, lastPlayed: 5, installed: true }, { appid: 3, lastPlayed: 9, installed: false }, { appid: 9, shortcut: true, lastPlayed: 99, installed: true }];
    const pieces = async (id) => { asked.push([id, performance.now()]); return id === 3 ? null : [`https://x/${id}/0`, `https://x/${id}/1`]; };
    let stop = T.startTrailerJob(games, () => free, pieces, get);
    await sleep(400); out.waits = asked.length; free = true;
    await sleep(1200); stop(); out.order = asked.map((x) => x[0]); out.gap = Math.min(...asked.slice(1).map((x, i) => x[1] - asked[i][1])); out.fetched = calls.length;
    calls = []; asked.length = 0; stop = T.startTrailerJob(games, () => true, pieces, get); await sleep(600); stop(); out.again = asked.length;
    // refused by Steam: longer and longer breaks, then it gives up
    window.__testTrailerPace = 0.00002; let bad = 0;
    stop = T.startTrailerJob(Array.from({ length: 30 }, (_, i) => ({ appid: 100 + i, lastPlayed: 1, installed: true })), () => true, async () => { bad++; throw new Error("429"); }, get);
    await sleep(900); stop(); out.bad = bad;
    T.rememberTrailer(5, { mpd: "m" }); T.rememberTrailer(6, null); out.info = [T.trailerInfo(5)?.mpd, T.trailerInfo(6), T.trailerInfo(7) === undefined];
    // a smaller limit drops the oldest at once; nothing is fetched ahead when that is off; deleting keeps the settings
    T.clearTrailerCache(); out.cleared = [T.trailerCacheOn(), T.trailerCacheSize()]; const big = async () => new Uint8Array(40e6).buffer; for (const id of [21, 22, 23]) { await T.cachedPiece(id, `https://x/${id}`, big); await sleep(5); }
    out.limit = [T.trailerLimit(), T.trailerCacheSize()]; await T.setTrailerLimit(100); calls = []; await T.cachedPiece(23, "https://x/23", get); await T.cachedPiece(21, "https://x/21", get); out.small = [T.trailerLimit(), calls.map((c) => c[0])];
    // short of space: what comes after the beginnings goes first, the longest unseen one before the others; beginnings only when nothing else is left
    T.clearTrailerCache(); const mb = (n) => async () => new Uint8Array(n * 1e6).buffer; for (const id of [31, 32, 33]) { await T.cachedPiece(id, `https://x/${id}/a`, mb(10)); await sleep(5); await T.cachedPiece(id, `https://x/${id}/b`, mb(20), true); await sleep(5); }
    await T.cachedPiece(34, "https://x/34/a", mb(25)); const has = async () => { const c = await caches.open("dht-trailers-v1"); return (await c.keys()).map((r) => r.url.replace(/^.*invalid\//, "").replace(/https.*%2F/, "")).sort().join(" "); };
    out.tails = [await has(), T.trailerCacheSize()]; await T.cachedPiece(34, "https://x/34/b", mb(60), true); out.starts = [await has(), T.trailerCacheSize()];
    window.__testTrailerPace = 0.004; asked.length = 0; T.clearTrailerCache(); T.setTrailersAhead(false); stop = T.startTrailerJob([{ appid: 77, lastPlayed: 1, installed: true }], () => true, pieces, get); await sleep(500); out.ahead = [asked.length]; T.setTrailersAhead(true); await sleep(400); stop(); out.ahead.push(asked.length);
    T.setTrailerCache(false); out.off = [T.trailerCacheOn(), T.trailerCacheSize()]; calls = []; await T.cachedPiece(5, "https://x/a.m4s", get); await T.cachedPiece(5, "https://x/a.m4s", get); out.offCalls = calls.length;
    return out;
  });
  assert.deepEqual([r.once, r.same, r.size], [1, true, 1000], "a piece is fetched once");
  assert.equal(r.waits, 0, "nothing is fetched while the home is busy");
  assert.deepEqual(r.order, [2, 3, 1], "installed games first, then the last played; no shortcuts");
  assert.ok(r.gap >= 75, `20 seconds between games (${r.gap})`);
  assert.equal(r.fetched, 4); assert.equal(r.again, 0, "finished games are not asked for again");
  assert.equal(r.bad, 5, "gives up after repeated refusals");
  assert.deepEqual(r.info, ["m", null, true]); assert.deepEqual(r.off, [false, 0]); assert.equal(r.offCalls, 2);
  assert.deepEqual([r.cleared, r.limit, r.small, r.ahead], [[true, 0], [300, 120e6], [100, ["https://x/21"]], [0, 1]]);
  assert.deepEqual(r.tails, ["31/a 32/a 32/rest/b 33/a 33/rest/b 34/a", 95e6], "the rest of the oldest goes, its beginning stays");
  assert.deepEqual(r.starts, ["33/a 34/a 34/rest/b", 95e6], "beginnings go last");
  // no answer is not the answer "no trailer"
  const media = (await build({ stdin: { contents: 'export { getTrailer } from "./src/media";', resolveDir: process.cwd(), loader: "ts" }, bundle: true, write: false, format: "iife", globalName: "M", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "steam", setup(x) { x.onResolve({ filter: /^@decky\/(api|ui)$/ }, (a) => (a.path.endsWith("api") ? { path: "api", namespace: "steam" } : { path: `${process.cwd()}/preview/stubs/ui.tsx` })); x.onLoad({ filter: /.*/, namespace: "steam" }, () => ({ contents: "export const fetchNoCors = (u) => window.__steam(u), call = async () => null, callable = () => async () => null, addEventListener = (n, f) => f, removeEventListener = () => {}, toaster = { toast() {} }, routerHook = {};" })); } }] })).outputFiles[0].text;
  await p.addScriptTag({ content: media });
  assert.deepEqual(await p.evaluate(async () => {
    let n = 0; const answers = [() => { throw new Error("offline"); }, () => ({ ok: false, status: 429 }), () => ({ ok: true, text: async () => JSON.stringify({ 50: { success: true, data: { movies: [{ name: "Launch", thumbnail: "t", dash_h264: "https://x/50.mpd" }] } } }) })];
    window.__steam = async () => answers[Math.min(n++, 2)](); return [await M.getTrailer(50), await M.getTrailer(50), (await M.getTrailer(50))?.name, (await M.getTrailer(50))?.name, n];
  }), [null, null, "Launch", "Launch", 3], "a refused trailer is asked for again");
  console.log("PASS trailer cache");
} finally { await b.close(); server.close(); }
