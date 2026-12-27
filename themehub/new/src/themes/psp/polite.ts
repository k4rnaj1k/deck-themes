// Everything this theme asks Steam's public web service goes through here, so that Steam never has to turn it away: a few questions at a
// time with a pause between them, what the user waits for before background work, a limit for any five minutes, and a long rest when Steam says
// it was too much. The counters are kept outside of the theme, which ThemeHub loads anew on every way back to the menu.
import { fetchNoCors } from "@decky/api";
import { life } from "./life";

const g = globalThis as any, REST = "dht-psp-steam-rest";
export const LIMITS = { span: 300_000, all: 150, back: 80, gap: 150, backGap: 2000, atOnce: 3, rest: 300_000, most: 6 * 3600_000 };
const state: { times: number[]; until: number; strikes: number; no: number; open: number; last: number; lastBack: number } = (g.__pspXmbPolite ??= { times: [], until: (() => { try { return Number(localStorage.getItem(REST)) || 0; } catch { return 0; } })(), strikes: 0, no: 0, open: 0, last: 0, lastBack: 0 });
interface Job { url: string; back: boolean; done: (v: any) => void; no: (e: Error) => void }
const front: Job[] = [], back: Job[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

/** Steam has asked for less: nothing is asked for a while. (The clock may have been set back meanwhile.) */
export const resting = () => { const left = state.until - Date.now(); return left > 0 && left <= LIMITS.most; };
function rest(seconds: number) {
  state.until = Date.now() + Math.min(LIMITS.most, Math.max(seconds * 1000, LIMITS.rest * 2 ** state.strikes++)); state.no = 0;
  try { localStorage.setItem(REST, String(state.until)); } catch { /* until Steam restarts */ }
}
/** How long the next question has to wait. */
function wait(b: boolean, now: number) {
  while (state.times.length && now - state.times[0] >= LIMITS.span) state.times.shift();
  const most = b ? LIMITS.back : LIMITS.all, full = state.times.length >= most ? state.times[state.times.length - most] + LIMITS.span - now : 0;
  return Math.max(full, state.last + LIMITS.gap - now, b ? state.lastBack + LIMITS.backGap - now : 0);
}
function next() {
  clearTimeout(timer); timer = undefined;
  if (!life.on) back.splice(0).forEach((j) => j.no(new Error("the menu is closed")));
  if (resting()) { [...front.splice(0), ...back.splice(0)].forEach((j) => j.no(new Error("resting"))); return; }
  const list = front.length ? front : back;
  if (!list.length || state.open >= LIMITS.atOnce) return;
  const now = Date.now(), b = list === back, left = wait(b, now);
  if (left > 0) { timer = setTimeout(next, Math.min(left, 1000)); return; }
  const job = list.shift()!;
  state.times.push(now); state.last = now; if (b) state.lastBack = now;
  state.open++;
  void (async () => {
    try {
      const r: Response = await Promise.race([(g.__testSteam ?? fetchNoCors)(job.url, { method: "GET" }), new Promise<never>((_, no) => setTimeout(() => no(new Error("no answer")), 10_000))]);
      if (r.status === 429 || r.status === 503 || (r.status === 403 && ++state.no >= 5)) rest(Number(r.headers?.get?.("retry-after")) || 0); // (a single 403 is about that game)
      if (!r.ok) throw new Error(String(r.status));
      state.strikes = state.no = 0;
      job.done(await r.json());
    } catch (e) { job.no(e as Error); } finally { state.open = Math.max(0, state.open - 1); next(); }
  })();
  next();
}
/** `later`: background work, which waits for everything else and ends with the menu. */
export function steamGet(url: string, later = false): Promise<any> { return new Promise((done, no) => { (later ? back : front).push({ url, back: later, done, no }); next(); }); }
