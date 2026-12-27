// Installing a game without Steam's own windows, laid out like the console's questions (480 × 272 units): where to, how big it is and Yes/No,
// the licence agreements, then "The download has started.". Steam's client does the work (installWizard.ts). An agreement is only ever
// accepted by a press on "Accept" here, below its text.
import { CSSProperties, ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { fmtSize } from "../../media";
import { playSound } from "../../steam";
import type { Game } from "../../library";
import { updateErrorText, useDownloads } from "../../downloads";
import { dialogParts } from "./dialogs";
import { attempt, cancelLate, glob, hold, installs, readTerms, release, releaseLater, Request, S, Terms, THEIRS } from "./installWizard";
import { Storage, storages } from "./storage";
import { ChoiceGlow, cut, FADE_IN, FadeIn, pspText, Spinner } from "./ui";

const BUTTONS: Record<number, string> = { 1: "a", 2: "b", 3: "x", 4: "y", 5: "l1", 6: "r1", 9: "up", 10: "down", 11: "left", 12: "right" };
type Step = "wait" | "where" | "ask" | "terms" | "busy" | "done" | "failed" | "gone";

export function PspInstallPage({ g, icon, backdrop, u, W, H, onClose, onSteam }: { g: Game; icon: ReactNode; backdrop: ReactNode; u: number; W: number; H: number; onClose: () => void; onSteam: () => void }) {
  const box = useRef<HTMLDivElement>(null), [k, setK] = useState({ s: 1, x: 0, y: 0 });
  const [step, setStepNow] = useState<Step>("wait"), now = useRef<Step>("wait"), setStep = (s: Step) => { now.current = s; setStepNow(s); };
  const [req, setReq] = useState<Request | null>(null), [folders, setFolders] = useState<Storage[]>([]), [at, setAt] = useState(0), [yes, setYes] = useState(true), [note, setNote] = useState("");
  const [terms, setTerms] = useState<{ appid: number; all: Terms[]; i: number; text: string | null; bad?: boolean } | null>(null), [accept, setAccept] = useState(false), text = useRef<HTMLDivElement>(null), [part, setPart] = useState({ top: 0, size: 1 });
  const flow = useRef({ cancel: null as null | (() => void), seen: false, sent: false, over: false, list: [] as Storage[] }).current;
  const alive = useRef(true), ends = useRef({ onClose, onSteam }); ends.current = { onClose, onSteam };

  /** Leaves; the page stays for the moment in which Steam's dialog below it fades away. */
  const leave = (cancel: boolean) => {
    if (flow.over && cancel) cancel = false;
    flow.over = true;
    if (cancel) { flow.cancel?.(); if (!flow.seen) cancelLate(g.appid); }
    setStep("gone"); setTimeout(() => { releaseLater(1500); if (alive.current) ends.current.onClose(); }, 380);
  };
  const toSteam = () => { if (flow.over) return; flow.over = true; release(); if (flow.seen) ends.current.onClose(); else ends.current.onSteam(); };
  const cont = () => { flow.sent = true; setStep("busy"); attempt(() => void Promise.resolve(installs().ContinueInstall()).catch(() => {})); };

  const loadText = (t: { appid: number; all: Terms[]; i: number }) => {
    setAccept(false); setPart({ top: 0, size: 1 }); setTerms({ ...t, text: null });
    const same = (n: any) => n && n.i === t.i && n.appid === t.appid;
    readTerms(t.all[t.i]).then((x) => setTerms((n) => (same(n) ? { ...n!, text: x } : n)), () => setTerms((n) => (same(n) ? { ...n!, bad: true } : n)));
  };
  const openTerms = async (appid: number) => {
    const all: Terms[] = await Promise.resolve(attempt(() => glob().SteamClient.Apps.LoadEula(appid))).then((l: any) => Array.from<Terms>(l ?? []), () => []);
    if (flow.over || !alive.current) return;
    if (!all.length || !all.every((t) => t?.url)) return toSteam();
    loadText({ appid, all, i: 0 }); setStep("terms");
  };
  const told = useRef<(e: Request) => void>(() => {});
  told.current = (e) => {
    if (!e || flow.over || !alive.current) return;
    const s = e.eInstallState;
    if (s === S.None) { if (flow.sent) { flow.over = true; releaseLater(3000); setStep("done"); } else if (flow.seen) leave(false); return; }
    flow.seen = true;
    if (THEIRS.has(s)) toSteam();
    else if (s === S.Config) {
      if (e.iUnmountedFolder !== undefined && e.iUnmountedFolder !== -1) return toSteam();
      setReq(e);
      if (now.current === "wait" || now.current === "busy") void storages().then((l) => {
        if (flow.over || !alive.current) return;
        flow.list = l; setFolders(l); setAt(Math.max(0, l.findIndex((f) => f.index === e.iInstallFolder)));
        setStep(l.length > 1 && e.bCanChangeInstallFolder !== false ? "where" : "ask");
      });
    } else if (s === S.Terms) { if (now.current !== "terms") { setStep("busy"); void openTerms(e.currentAppID || g.appid); } }
    else if (s === S.Complete) { flow.over = true; releaseLater(3000); setStep("done"); }
    else if (s === S.Failed) { setNote(updateErrorText(e.eAppError)); setStep("failed"); }
    else if (s === S.Canceled) leave(false);
    else if (now.current !== "wait") setStep("busy");
  };

  // Steam may accept the installation and stop it a moment later
  const why = useDownloads().byApp.get(g.appid)?.failed ?? "";

  // above everything, Steam's dialogs included: the browser's top layer
  useLayoutEffect(() => {
    const e = box.current as any, view = e.ownerDocument.defaultView as Window;
    const fit = () => { const s = Math.min(view.innerWidth / W, view.innerHeight / H); setK({ s, x: (view.innerWidth - W * s) / 2, y: (view.innerHeight - H * s) / 2 }); };
    e.setAttribute("popover", "manual"); attempt(() => e.showPopover()); fit();
    view.addEventListener("resize", fit);
    return () => view.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    alive.current = true; flow.cancel = hold();
    if (!flow.cancel) { toSteam(); return () => { alive.current = false; }; }
    const reg = attempt(() => installs().RegisterForShowInstallWizard((e: Request) => told.current(e)));
    attempt(() => void Promise.resolve(installs().OpenInstallWizard([g.appid], "0")).catch(() => {}));
    return () => { alive.current = false; attempt(() => reg?.unregister?.()); if (!flow.over) release(); }; // (the home went away: Steam's own dialog goes on)
  }, []);
  // Steam says nothing at all: its own way then
  useEffect(() => { if (step !== "wait" && step !== "busy") return; const t = setTimeout(toSteam, step === "wait" ? 15_000 : 60_000); return () => clearTimeout(t); }, [step]);

  const need = Number(req?.nDiskSpaceRequired) || 0, here = folders.find((f) => f.index === req?.iInstallFolder), free = Math.min(...[here?.free, Number(req?.nDiskSpaceAvailable)].filter((n): n is number => !!n), Infinity), fits = (f: Storage) => f.free > need, full = step === "ask" && Number.isFinite(free) && need >= free;
  const several = folders.length > 1 && req?.bCanChangeInstallFolder !== false;
  const take = () => {
    const f = folders[at];
    if (!f || !fits(f)) return;
    playSound("select");
    if (f.index === req?.iInstallFolder) return setStep("ask");
    setStep("busy");
    Promise.resolve(attempt(() => installs().SetInstallFolder(f.index))).then((e: any) => { if (flow.over || !alive.current) return; setReq((r) => ({ ...(e?.eInstallState === S.Config ? e : r), iInstallFolder: f.index })); setYes(true); setStep("ask"); }, toSteam);
  };
  const agree = () => {
    const t = terms!, one = t.all[t.i];
    playSound("select");
    attempt(() => glob().SteamClient.Apps.MarkEulaAccepted(t.appid, one.id, one.version));
    if (t.i + 1 < t.all.length) loadText({ ...t, i: t.i + 1 }); else { setTerms(null); cont(); }
  };
  const quit = () => { playSound("back"); leave(true); };
  const scroll = (n: number) => { const e = text.current; e?.scrollBy({ top: n * e.clientHeight, behavior: "smooth" }); };
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (b) => {
    if (step === "where") {
      if (b === "up" || b === "down") { const n = Math.min(folders.length - 1, Math.max(0, at + (b === "up" ? -1 : 1))); if (n !== at) { playSound("move"); setAt(n); } }
      else if (b === "a") take(); else if (b === "b") quit();
    } else if (step === "ask") {
      const back = () => { if (several) { playSound("back"); setStep("where"); } else quit(); };
      if (full) { if (b === "b" || b === "a") back(); }
      else if (b === "left" || b === "right") setYes(b === "left"); // (silent, like in the other questions)
      else if (b === "a" && yes) { playSound("select"); cont(); }
      else if (b === "a") quit(); else if (b === "b") back();
    } else if (step === "terms" && terms) {
      if (b === "b") quit();
      else if (terms.bad) { if (b === "a") loadText(terms); }
      else if (terms.text !== null) {
        if (b === "up" || b === "down") scroll(b === "up" ? -0.3 : 0.3); else if (b === "l1" || b === "r1") scroll(b === "l1" ? -0.9 : 0.9);
        else if (b === "left" || b === "right") setAccept(b === "left");
        else if (b === "a") { if (accept) agree(); else quit(); }
      }
    } else if (step === "failed") { if (b === "a" || b === "b") quit(); }
    else if (step === "done") { if (b === "a" || b === "b") { playSound("back"); ends.current.onClose(); } }
    else if (step === "wait" && b === "b") quit();
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  // Steam gives the buttons to its dialog below: they are taken before it sees them
  useEffect(() => {
    const view = box.current!.ownerDocument.defaultView!, block = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const down = (e: any) => { const n = Number(e.detail?.button); if (n === 27 || n === 28) return; block(e); const b = BUTTONS[n]; if (b && (!e.detail?.is_repeat || n >= 9)) input.current(b); };
    const all: [string, (e: any) => void][] = [["vgp_onbuttondown", down], ["vgp_onbuttonup", (e) => { const n = Number(e.detail?.button); if (n !== 27 && n !== 28) block(e); }], ...["vgp_ondirection", "vgp_onok", "vgp_oncancel"].map((n) => [n, block] as [string, (e: any) => void])];
    for (const [n, f] of all) view.addEventListener(n, f, true);
    return () => { for (const [n, f] of all) view.removeEventListener(n, f, true); };
  }, []);

  const { x, y, line, text: place, answer, key: keyAt } = dialogParts(u, W, H);
  const read = () => { const e = text.current; if (e) setPart({ top: e.scrollTop / Math.max(1, e.scrollHeight), size: Math.min(1, e.clientHeight / Math.max(1, e.scrollHeight)) }); };
  useEffect(read, [terms?.text]);
  const mid = (top: number, css: CSSProperties = {}) => place(240, top, { textAlign: "center", ...css });
  const key = (b: string, label: string, left: number) => keyAt(b, label, left, () => input.current(b.toLowerCase()));
  const busy = step === "wait" || step === "busy" || (step === "terms" && terms?.text === null && !terms.bad);
  return (
    <div ref={box} className="dht-psp-install" data-step={step} style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", maxWidth: "none", maxHeight: "none", margin: 0, padding: 0, border: 0, overflow: "hidden", background: "#000", color: "#fff", zIndex: 40, animation: FADE_IN }}>
      <FadeIn />
      <div style={{ position: "absolute", left: k.x, top: k.y, width: W, height: H, transform: `scale(${k.s})`, transformOrigin: "0 0", overflow: "hidden" }}>
        {backdrop}
        {(step === "where" || step === "ask") && <div style={{ position: "absolute", left: x(168), top: y(14), width: 144 * u, height: 80 * u, overflow: "hidden", boxShadow: "0 3px 8px rgba(0,0,0,0.4)" }}>{icon}</div>}
        {step === "where" && <>
          <div style={line(104)} /><div style={mid(119)}>Select the storage to install to.</div>
          {folders.slice(Math.max(0, Math.min(at - 1, folders.length - 4)), Math.max(0, Math.min(at - 1, folders.length - 4)) + 4).map((f) => { const i = folders.indexOf(f), n = i - Math.max(0, Math.min(at - 1, folders.length - 4)), on = i === at; return (
            <div key={f.index} role="button" className="dht-psp-install-folder" data-selected={on} onClick={() => { if (on) take(); else setAt(i); }} style={{ ...pspText, position: "absolute", left: x(84), width: 312 * u, top: y(131 + n * 22), height: 20 * u, boxSizing: "border-box", padding: `0 ${7 * u}px`, display: "flex", alignItems: "center", gap: 10 * u, fontSize: 14 * u, zIndex: 0 }}>
              {on && <ChoiceGlow u={u} />}<span style={{ ...cut, flex: 1, opacity: fits(f) ? 1 : 0.45 }}>{f.name}</span><span style={{ opacity: fits(f) ? 0.88 : 0.45 }}>{fits(f) ? `${fmtSize(f.free)} free` : "Not enough free space"}</span>
            </div>); })}
          <div style={line(222)} />{key("A", "Enter", 184)}{key("B", "Back", 261)}
        </>}
        {step === "ask" && <>
          <div style={{ ...mid(107), ...cut, width: 440 * u }}>{g.name}</div>
          <div style={line(120)} />
          <div style={mid(137)}>{full ? "There is not enough free space." : "Do you want to install this game?"}</div>
          {([["Required Space", fmtSize(need)], ["Free Space", Number.isFinite(free) ? fmtSize(free) : "-"], ...(here && several ? [["Storage", here.name]] : [])] as [string, string][]).map(([a, b], i) => <div key={a} style={{ position: "absolute", left: 0, right: 0, top: y(157 + i * 16), height: 0, fontSize: 13 * u }}><span style={{ ...pspText, position: "absolute", left: 0, width: x(235), textAlign: "right", transform: "translateY(-50%)", opacity: 0.88 }}>{a}</span><span style={{ ...pspText, ...cut, position: "absolute", left: x(245), width: 150 * u, transform: "translateY(-50%)" }}>{b}</span></div>)}
          {!full && [answer("Yes", yes, 208, 209, () => { setYes(true); playSound("select"); cont(); }), answer("No", !yes, 272, 209, quit)]}
          <div style={line(222)} />
          {Number(g.overview?.steam_deck_compat_category) === 1 && <div style={{ ...mid(234), fontSize: 11.5 * u, opacity: 0.88 }}>Steam lists this game as not supported on Steam Deck.</div>}
          {full ? key("B", "Back", 222) : [key("A", "Enter", 184), key("B", "Back", 261)]}
        </>}
        {step === "terms" && terms && !busy && (terms.bad ? <>
          <div style={line(104)} /><div style={mid(136, { lineHeight: `${19 * u}px` })}>The license agreement could not<br />be loaded.</div><div style={line(168)} />{key("A", "Try Again", 160)}{key("B", "Cancel", 261)}
        </> : <>
          <div style={{ ...mid(17), ...cut, width: 440 * u }}>License Agreement{terms.all.length > 1 ? `  ${terms.i + 1} / ${terms.all.length}` : ""}</div>
          <div style={line(29, 24, 432)} />
          <div ref={text} className="dht-psp-install-terms" onScroll={read} style={{ ...pspText, position: "absolute", left: x(30), top: y(33), width: 412 * u, height: 174 * u, overflowY: "auto", scrollbarWidth: "none", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11.5 * u, lineHeight: `${15 * u}px`, userSelect: "text" } as CSSProperties}>{terms.text}</div>
          {part.size < 1 && <div style={{ position: "absolute", left: x(449), top: y(33), width: 3 * u, height: 174 * u, background: "rgba(0,0,0,.25)", borderRadius: 2 * u }}><div style={{ position: "absolute", left: 0, right: 0, top: `${part.top * 100}%`, height: `${Math.max(6, part.size * 100)}%`, background: "rgba(255,255,255,.85)", borderRadius: 2 * u }} /></div>}
          <div style={line(211, 24, 432)} />
          {answer("Accept", accept, 178, 229, () => { if (accept) agree(); else setAccept(true); })}{answer("Do Not Accept", !accept, 284, 229, () => { if (!accept) quit(); else setAccept(false); })}
          {key("A", "Enter", 184)}{key("B", "Cancel", 261)}
        </>)}
        {(busy || step === "done" || step === "failed") && <>
          <div style={line(104)} /><div style={line(168)} />
          <div className="dht-psp-install-note" style={mid(136, { display: "flex", alignItems: "center", gap: 8 * u, lineHeight: `${19 * u}px`, ...(busy ? {} : { width: 300 * u, justifyContent: "center", whiteSpace: "normal" }) })}>{busy ? <><Spinner size={13 * u} /><span>Please wait...</span></> : <span style={{ whiteSpace: "pre-line" }}>{step === "done" ? (why ? `The download has stopped.\n${why}` : "The download has started.") : note || "The game could not be installed."}</span>}</div>
          {(step === "done" || step === "failed" || step === "wait") && key("B", step === "wait" ? "Cancel" : "Back", 222)}
        </>}
      </div>
    </div>
  );
}
