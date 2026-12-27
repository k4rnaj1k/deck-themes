// "You have earned a trophy.": ThemeHub's notice of a new achievement in this theme's look. ThemeHub finds the achievement and shows the
// notice through Decky, also over a game; only what is drawn in it is exchanged.
import { useEffect, useState } from "react";
import { toaster } from "@decky/api";
import { Ach, loadAchievements, loadedAchievements } from "../../activity";
import type { Game } from "../../library";
import { PSP_FAMILY, PSP_FONT_FACE } from "./font";
import { Cup, Grade, gradeOf, isRated } from "./profile";
import { loadSets, withShares } from "./rarity";
import { cut } from "./ui";

interface Unlock { id: string; name: string; icon?: string }
const runningApp = (): number => { const g = globalThis as any; try { return Number((g.DFL?.Router ?? g.Router)?.MainRunningApp?.appid) || 0; } catch { return 0; } };
const gradeIn = (appid: number, from: Ach[] | null | undefined, id: string): Grade | "plain" => { const list = from && withShares(appid, from); const a = list?.find((x) => x.id === id); return a && list && isRated(list) ? gradeOf(a) : "plain"; };

export function PspTrophyToast({ unlock, game, appid }: { unlock: Unlock; game?: string; appid: number }) {
  const [grade, setGrade] = useState<Grade | "plain">(() => gradeIn(appid, loadedAchievements(appid), unlock.id));
  useEffect(() => { let on = true; if (appid) void Promise.all([loadAchievements({ appid, gameid: String(appid) } as Game), loadSets(appid)]).then(() => { if (on) setGrade(gradeIn(appid, loadedAchievements(appid), unlock.id)); }); return () => { on = false; }; }, []);
  const icon = unlock.icon && /^https?:\/\//.test(unlock.icon) ? unlock.icon : undefined;
  return (
    <div className="dht-psp-trophy-toast" role="status" data-grade={grade} style={{ position: "relative", width: 390, maxWidth: "90vw", height: 78, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 13, padding: "0 16px", color: "#fff", fontFamily: PSP_FAMILY, background: "linear-gradient(rgba(58,68,88,.95), rgba(20,26,40,.97))", borderTop: "1px solid rgba(255,255,255,.75)", borderBottom: "1px solid rgba(255,255,255,.75)", textShadow: "0 1px 2px rgba(0,0,0,.7)", overflow: "hidden" }}>
      <style>{PSP_FONT_FACE}</style>
      {icon && <img src={icon} alt="" style={{ width: 48, height: 48, flex: "none", display: "block", boxShadow: "0 2px 5px rgba(0,0,0,.5)" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...cut, whiteSpace: "nowrap", fontSize: 14, lineHeight: 1.25, opacity: 0.9 }}>You have earned a trophy.</div>
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 3 }}><Cup grade={grade} size={22} /><span className="dht-psp-trophy-name" style={{ ...cut, whiteSpace: "nowrap", minWidth: 0, fontSize: 18, lineHeight: 1.25 }}>{unlock.name}</span></div>
      </div>
      {game && !icon && <div style={{ ...cut, whiteSpace: "nowrap", maxWidth: 110, fontSize: 11, opacity: 0.7 }}>{game}</div>}
    </div>
  );
}

const NAME = "__pspXmbToasts";
/** While `on` says so. Returns how to end it; a newer copy of the theme takes the place of an older one. */
export function pspToasts(on: () => boolean): () => void {
  const g = globalThis as any, t = toaster as any;
  try { g[NAME]?.(); } catch { /* the old copy is gone */ }
  if (typeof t?.toast !== "function") return () => {};
  const usual = t.toast, own = Object.prototype.hasOwnProperty.call(t, "toast");
  let ended = false;
  const mine = (d: any) => {
    const p = d?.body?.props;
    let ours = false; try { ours = !ended && d?.className === "dht-achievement-toast" && !!p?.unlock && on(); } catch { /* ThemeHub's own look */ }
    return usual.call(t, ours ? { ...d, body: <PspTrophyToast unlock={p.unlock} game={p.game} appid={runningApp()} /> } : d);
  };
  t.toast = mine;
  const end = () => { if (ended) return; ended = true; if (t.toast === mine) { if (own) t.toast = usual; else delete t.toast; } if (g[NAME] === end) delete g[NAME]; };
  g[NAME] = end;
  return end;
}
