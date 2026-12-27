// PlayStation Network → Friends: your Steam friends as a list of the menu itself, the way the console lists them.
import { Navigation } from "@decky/ui";
import { useEffect, useState } from "react";
import { Friend, friendLocation } from "../../activity";
import { nicknameOf } from "../../steamData";
import type { XItem } from "./home/types";

const STATES = ["Offline", "Online", "Busy", "Away", "Snooze", "Looking to Trade", "Looking to Play", "Offline"]; // (the last: invisible)
const root = () => globalThis as any;
/** The game's name: Steam only has it for games that are not from Steam; the others are looked up in the library. */
function gameOf(p: any): string {
  const id = Number(p?.m_unGamePlayedAppID) || 0;
  return String(p?.m_strGameExtraInfo || p?.m_strGameName || (id && root().appStore?.GetAppOverviewByAppID?.(id)?.display_name) || (id && p.GetCurrentGameName?.()) || "");
}
/** Read straight from Steam. A Steam ID is an object there that reads as the same text for everybody: the account number tells them apart. */
function read(): Friend[] {
  try {
    const s = root().friendStore, all = Array.from((s?.allFriends ?? s?.m_FriendsUIFriendStore?.allFriends ?? []) as any[]), seen = new Set<string>();
    return all.flatMap((f, i): Friend[] => {
      const p = f?.persona ?? f, persona = String(p?.m_strPlayerName ?? ""), nickname = nicknameOf(f), name = nickname || persona;
      const own = f?.accountid ?? p?.m_steamid?.GetAccountID?.() ?? (typeof p?.m_steamid === "string" ? p.m_steamid : undefined), id = own == null || seen.has(String(own)) ? `${own}-${i}` : String(own);
      if (!name) return [];
      seen.add(id);
      const state = Number(p?.m_ePersonaState) || 0, online = p?.is_online ?? (state > 0 && state !== 7), hash = String(p?.m_strAvatarHash ?? "");
      return [{ id, name, persona, nickname: nickname || undefined, online, status: online ? STATES[state] ?? "Online" : "Offline", game: (online && gameOf(p)) || undefined, avatar: /^(?!0+$)[0-9a-f]{40}$/i.test(hash) ? `https://avatars.steamstatic.com/${hash}_medium.jpg` : undefined }];
    });
  } catch { return []; }
}
const newsOf = () => read().map((f) => `${f.id}/${f.name}/${f.status}/${f.game ?? ""}/${f.avatar ?? ""}`).join();
/** Changes when something about them has, while their list is open. */
export function useFriendNews(on: boolean): string {
  const [news, set] = useState("");
  useEffect(() => { if (!on) { set(""); return; } set(newsOf()); const t = setInterval(() => set(newsOf()), 5000); return () => clearInterval(t); }, [on]);
  return news;
}

const abc = new Intl.Collator();
const place = (f: Friend) => (f.game ? 0 : f.online ? 1 : 2);
const doing = (f: Friend) => (f.game ? `Playing ${f.game}` : f.status);
export const friendPicture = (f: Friend) => f.avatar?.replace("_medium.", "_full.");

/** Those playing something first, then the others who are online. */
export function friendItems(show: (f: Friend) => void, list = read()): XItem[] {
  if (!list.length) return [{ key: "friend-none", label: "There are no friends.", icon: "user" }];
  return [...list].sort((a, b) => place(a) - place(b) || abc.compare(a.name, b.name)).map((f): XItem => ({ key: `friend-${f.id}`, label: f.name, sub: doing(f), icon: "user", image: friendPicture(f), friend: f, action: () => show(f) }));
}
export function friendRows(f: Friend): [string, string][] {
  const p = root().friendStore?.allFriends?.find?.((x: any) => String(x?.accountid) === f.id)?.persona;
  const rows: [string, string | undefined][] = [["Name", f.name], ["Online ID", f.persona !== f.name ? f.persona : undefined], ["Status", f.status], ["Playing", f.game], ["Location", p && friendLocation(p).location]];
  return rows.flatMap(([k, v]): [string, string][] => (v ? [[k, v]] : []));
}
/** Messages can only be written in Steam's own chat. */
export const openChat = () => { try { Navigation.NavigateToChat(); } catch (e) { console.error("[DeckHomeThemes] Steam chat", e); } };
