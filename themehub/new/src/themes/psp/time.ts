// Times and dates as the console writes them.
import { fmtClock } from "../../musicPlayer";

/** "02:35" of a player. */
export const clock = (sec: number) => { const t = fmtClock(sec); return /^\d:/.test(t) ? `0${t}` : t; };
/** The length of a video: 2'35". */
export const videoTime = (sec: number) => (sec > 0 ? `${sec >= 3600 ? `${Math.floor(sec / 3600)}:` : ""}${Math.floor((sec % 3600) / 60)}'${String(Math.floor(sec % 60)).padStart(2, "0")}"` : "");
const two = (n: number) => String(n).padStart(2, "0");
/** "2026/8/9  4:05"; `even`: "2026/08/09  04:05". (seconds since 1970) */
export function dateTime(t: number, even = false): string {
  const d = new Date(t * 1000), n = even ? two : String;
  return `${d.getFullYear()}/${n(d.getMonth() + 1)}/${n(d.getDate())}  ${n(d.getHours())}:${two(d.getMinutes())}`;
}
/** "00:02:46", as the video player writes it. */
export const longClock = (sec: number) => { const s = Math.max(0, Math.floor(sec || 0)); return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`; };
