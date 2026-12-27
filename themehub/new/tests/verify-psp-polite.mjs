// PSP look: questions to Steam's web service are few, spaced out, and stop when Steam says so.
import assert from "node:assert/strict";
import { build } from "esbuild";
const js = (await build({ entryPoints: ["src/themes/psp/polite.ts"], bundle: true, write: false, format: "esm", jsx: "automatic", external: ["react"], plugins: [{ name: "none", setup(b) { b.onResolve({ filter: /^react(\/|$)|^@decky/ }, (a) => ({ path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "module.exports=new Proxy({},{get:(_,k)=>k==='__esModule'?false:()=>{}})", loader: "js" })); } }] })).outputFiles[0].text;
const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
let n = 0; const load = () => import("data:text/javascript," + encodeURIComponent(js + `\n//${n++}`));
let log = [], answer = () => 200, open = 0, most = 0;
globalThis.__testSteam = async (url) => { open++; most = Math.max(most, open); log.push([Date.now(), url]); await new Promise((r) => setTimeout(r, 30)); open--; const s = answer(url); return { ok: s === 200, status: s, headers: { get: (k) => (k === "retry-after" ? "7" : null) }, json: async () => ({ url }) }; };
const settle = (l) => Promise.all(l.map((p) => p.then((v) => v.url, (e) => `! ${e.message}`)));
{
  const { steamGet, LIMITS, resting } = await load(); Object.assign(LIMITS, { gap: 40, backGap: 200, span: 3000, all: 12, back: 6 });
  const got = await settle([steamGet("b1", true), steamGet("b2", true), steamGet("f1"), steamGet("f2"), steamGet("f3")]); assert.deepEqual(got, ["b1", "b2", "f1", "f2", "f3"]);
  assert.deepEqual(log.map((x) => x[1]), ["b1", "f1", "f2", "f3", "b2"], "what is waited for goes first"); assert.ok(log.every((x, i) => !i || x[0] - log[i - 1][0] >= 38), "a pause between them"); assert.ok(log[4][0] - log[0][0] >= 195, "a longer one in the background"); assert.ok(most <= 3);
  const from = log[0][0]; await settle(Array.from({ length: 9 }, (_, i) => steamGet(`m${i}`))); assert.equal(log.filter((x) => x[0] - from < 2950).length, 12, "no more than so many in a while"); assert.equal(log.length, 14, "the others follow later");
  // one refusal about a single game is nothing; "too many" ends everything for a while, also for a theme that is loaded anew
  await new Promise((r) => setTimeout(r, 3000)); log = []; answer = (u) => (u === "p" ? 403 : 200); assert.deepEqual(await settle([steamGet("p"), steamGet("q")]), ["! 403", "q"]); assert.equal(resting(), false);
  answer = () => 429; const no = await settle([steamGet("x"), steamGet("y"), steamGet("z", true)]); assert.ok(no.every((x) => /429|resting/.test(x)), no.join()); assert.equal(resting(), true); const asked = log.length;
  const again = await load(); assert.equal(again.resting(), true); assert.deepEqual(await settle([again.steamGet("w")]), ["! resting"]); assert.equal(log.length, asked);
  const until = globalThis.__pspXmbPolite.until; assert.ok(until - Date.now() > 290_000); globalThis.__pspXmbPolite.until = 0; await settle([again.steamGet("v")]); assert.ok(globalThis.__pspXmbPolite.until - Date.now() > 590_000, "twice as long the next time");
  delete globalThis.__pspXmbPolite; const later = await load(); assert.equal(later.resting(), true, "also after Steam was started again");
}
console.log("PASS PSP polite to Steam");
