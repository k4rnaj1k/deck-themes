// News of the games you play, from Steam's public news feed (what Steam's own home shows under "What's New").
import { useEffect, useState } from "react";
import type { Game } from "../../library";
import { plain } from "./markup";
import { steamGet } from "./polite";

export interface NewsItem { id: string; appid: number; game: string; title: string; /** without its markup */ text: string; /** as Steam sends it */ body?: string; date: number }

const kept = globalThis as { __pspXmbNews?: { at: number; key: string; list: NewsItem[] } };
let running: Promise<NewsItem[]> | null = null;
async function one(game: Game): Promise<NewsItem[]> {
  const r = await steamGet(`https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${game.appid}&count=3&feeds=steam_community_announcements`);
  return (r?.appnews?.newsitems ?? []).map((n: any): NewsItem => ({ id: String(n.gid), appid: game.appid, game: game.name, title: String(n.title ?? "").trim(), text: plain(String(n.contents ?? "")), body: String(n.contents ?? ""), date: Number(n.date) || 0 }));
}
export async function loadNews(games: Game[]): Promise<NewsItem[]> {
  const test = (globalThis as any).__testNews;
  if (test) return test;
  if (!(globalThis as any).appStore) return []; // no Steam around (the browser preview)
  const mine = games.filter((x) => !x.shortcut && (x.lastPlayed || x.installed)).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 15), key = mine.map((x) => x.appid).join();
  const cache = kept.__pspXmbNews;
  if (cache?.key === key && Date.now() - cache.at < 15 * 60_000) return cache.list;
  running ??= (async () => {
    const out: NewsItem[] = [], rest = [...mine];
    await Promise.all(Array.from({ length: 5 }, async () => { for (let x = rest.shift(); x; x = rest.shift()) out.push(...(await one(x).catch(() => []))); }));
    out.sort((a, b) => b.date - a.date);
    if (out.length) kept.__pspXmbNews = { at: Date.now(), key, list: out.slice(0, 30) };
    return out.slice(0, 30);
  })().finally(() => { running = null; });
  return running;
}
/** null while it loads. */
export function useNews(games: Game[], on: boolean): NewsItem[] | null {
  const [list, setList] = useState<NewsItem[] | null>(null);
  useEffect(() => { if (!on) return; let alive = true; loadNews(games).then((l) => alive && setList(l), () => alive && setList([])); return () => { alive = false; }; }, [on, games]);
  return list;
}
export const newsDate = (n: NewsItem) => { const d = new Date(n.date * 1000); return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`; };
