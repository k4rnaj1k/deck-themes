// Deleting a game as on the PSP (firmware 6.61, in its 480 × 272 units): the icon with name, date and size on the left, the question on the
// right with "No" chosen, then the icon shrinks away and "Delete completed." stands there until ○. Steam does the uninstalling.
import { ReactNode, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { fmtSize } from "../../media";
import { playSound } from "../../steam";
import type { Game } from "../../library";
import { dialogParts } from "./dialogs";
import { deletionOf, type Deletion } from "./partners";
import { dateTime } from "./time";
import { FADE_IN, FadeIn, pspText, Spinner } from "./ui";

const steam = () => (globalThis as any).SteamClient;
/** Games on this device. Of a non-Steam game Steam only has the entry: that is what goes; its files stay, unless the plugin that put it there deletes them. */
export const canDelete = (g: Game) => typeof (g.shortcut ? steam()?.Apps?.RemoveShortcut : steam()?.Installs?.OpenUninstallWizard) === "function";
function stillHere(g: Game): boolean {
  let o: any; try { o = (globalThis as any).appStore?.GetAppOverviewByAppID?.(g.appid); } catch { /* asked again in a moment */ }
  if (g.shortcut) return !!o;
  o ??= g.overview;
  try { const here = Array.from<any>(o?.per_client_data ?? []).find((c) => String(c?.clientid) === "0"); if (here) return !!here.installed; } catch { /* the plain flag */ }
  return !!o?.installed;
}
const LIMIT = 120_000; // Steam says nothing when it refuses, e.g. while the game runs

export function PspDeletePage({ g, icon, when, u, W, H, onDone, onClose }: { g: Game; icon: ReactNode; when?: number; u: number; W: number; H: number; onDone: () => void; onClose: () => void }) {
  const [yes, setYes] = useState(false), [step, setStep] = useState<"ask" | "busy" | "done" | "failed">("ask");
  const [files, setFiles] = useState<Deletion | null | undefined>(g.shortcut ? undefined : null), [wrong, setWrong] = useState(""); // undefined: still asking whose they are
  useEffect(() => { let on = true; if (g.shortcut) void deletionOf(g.appid).then((d) => on && setFiles(d)); return () => { on = false; }; }, []);
  const agreed = useRef<Deletion | null>(null); // what was on the screen at "Yes"
  const remove = () => {
    if (files === undefined) return; // in a moment it says what will be deleted
    agreed.current = files;
    playSound("select");
    // the same calls as Steam's own dialogs make after their buttons
    try { if (g.shortcut) steam().Apps.RemoveShortcut(g.appid); else steam().Installs.OpenUninstallWizard([g.appid], "0", true); setStep("busy"); } catch { setStep("failed"); }
  };
  const told = useRef(onDone); told.current = onDone;
  useEffect(() => {
    if (step !== "busy") return;
    const end = () => {
      clearInterval(t); told.current();
      const run = agreed.current?.run;
      if (!run) { setStep("done"); return; }
      // goes on when the page is left
      void Promise.resolve().then(run).catch(() => "It could not be deleted.").then((e) => { setWrong(e ? String(e) : ""); setStep("done"); });
    };
    const from = performance.now(), t = setInterval(() => { const at = performance.now() - from; if (at > 500 && !stillHere(g)) end(); else if (at > (g.shortcut ? 15_000 : LIMIT)) setStep("failed"); }, 250);
    return () => clearInterval(t);
  }, [step]);
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (b) => {
    if (step === "ask") {
      if (b === "left" || b === "right") setYes(b === "left"); // (silent, like in the other questions)
      else if (b === "a" && yes) remove();
      else if (b === "a" || b === "b") { playSound("back"); onClose(); }
    } else if (b === "b" || (b === "a" && step !== "busy")) { playSound("back"); onClose(); } // Steam goes on without this page
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const { x, y, text, line, answer, key } = dialogParts(u, W, H), size = Number(g.overview?.size_on_disk), ask = step === "ask";
  const rule = (n: number) => <div style={line(n, 201, 264)} />;
  return (
    <div className="dht-psp-delete" data-step={step} style={{ position: "absolute", inset: 0, zIndex: 30, animation: FADE_IN }}>
      <FadeIn />
      <div style={{ position: "absolute", left: 0, top: y(96), width: 144 * u, height: 80 * u, overflow: "hidden", boxShadow: "0 3px 8px rgba(0,0,0,0.4)", transform: ask || step === "failed" ? undefined : "scale(0)", transition: "transform 260ms cubic-bezier(.21,1,.54,.95)" }}>{icon}</div>
      {(ask || step === "failed") && [g.name, when ? dateTime(when, true) : "", size > 0 ? fmtSize(size) : ""].filter(Boolean).map((t, i) => <div key={i} style={{ ...pspText, position: "absolute", left: 10.5 * u, width: x(201) - 18 * u, top: y(204 + i * 18), transform: "translateY(-50%)", fontSize: 14 * u, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "pre" }}>{t}</div>)}
      {ask ? <>
        {rule(87)}{rule(184)}
        <div style={text(333, 120.5, { lineHeight: `${19 * u}px` })}>Are you sure you want to<br />delete this game?</div>
        {g.shortcut && <div className="dht-psp-delete-files" style={text(333, 190, { transform: "translateX(-50%)", fontSize: 11 * u, lineHeight: `${15 * u}px`, width: 264 * u, textAlign: "center", whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 60 * u, overflow: "hidden" })}>{files === undefined ? "Please wait..." : files?.text ?? "This removes it from the list only.\nIts files are not deleted."}</div>}
        {answer("Yes", yes, 298, 162, remove)}{answer("No", !yes, 364, 162, () => { playSound("back"); onClose(); })}
      </> : <>
        {rule(step === "busy" || wrong ? 104 : 114)}{rule(step === "busy" || wrong ? 168 : 158)}
        <div className="dht-psp-delete-note" style={text(333, 136, { lineHeight: `${19 * u}px`, display: "flex", alignItems: "center", gap: 8 * u })}>{step === "busy" ? <><Spinner size={13 * u} /><span>Deleting...<br />Please wait.</span></> : step === "done" ? (wrong ? <span style={{ textAlign: "center", whiteSpace: "normal", width: 256 * u, fontSize: 12 * u, lineHeight: `${16 * u}px`, maxHeight: 48 * u, overflow: "hidden" }}>The game was removed, but not its file.<br />{wrong}</span> : "Delete completed.") : "Delete failed."}</div>
      </>}
      {ask && key("A", "Enter", 184, undefined, 5 * u)}{key("B", "Back", 261, undefined, 5 * u)}
    </div>
  );
}
