// The console's plain pages and questions: a text to write, Yes or No, information.
import { CSSProperties, ReactNode, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { playSound, useBattery } from "../../steam";
import { opensKeyboardOnTap, showSteamKeyboard } from "../../steamKeyboard";
import { ChoiceGlow, cut, FADE_IN, FadeIn, KeyHint, pspText, Spinner } from "./ui";

/** The console's screen in the middle of this one: its places (480 × 272) and the parts its questions are made of. */
export function dialogParts(u: number, W: number, H: number) {
  const x = (n: number) => W / 2 + (n - 240) * u, y = (n: number) => H / 2 + (n - 136) * u;
  /** a text around a point */
  const text = (left: number, top: number, css: CSSProperties = {}): CSSProperties => ({ ...pspText, position: "absolute", left: x(left), top: y(top), transform: "translate(-50%,-50%)", fontSize: 14.5 * u, ...css });
  return {
    x, y, text,
    /** the thin line above and below a question */
    line: (top: number, left = 84, width = 312): CSSProperties => ({ position: "absolute", left: x(left), width: width * u, top: y(top), height: Math.max(1, 0.8 * u), background: "rgba(255,255,255,0.9)" }),
    /** an answer; the chosen one glows */
    answer: (label: string, on: boolean, left: number, top: number, go: () => void) => <div key={label} role="button" className="dht-psp-dialog-choice" data-selected={on} onClick={go} style={text(left, top, { padding: `0 ${5.5 * u}px`, lineHeight: `${16.3 * u}px`, zIndex: 0 })}>{on && <ChoiceGlow u={u} />}<span style={{ opacity: on ? 1 : 0.88 }}>{label}</span></div>,
    /** a button's meaning at the lower edge */
    key: (k: string, label: string, left: number, onClick?: () => void, bottom = H - y(267)) => <KeyHint key={k} k={k} label={label} u={u} onClick={onClick} style={{ ...pspText, position: "absolute", left: x(left), bottom, fontSize: 14 * u }} />,
  };
}

/** The console's plain dialog with a line to write in. `save` may answer with what is wrong. */
export function PspTextDialog({ title, help, value, u, W, H, ok = "Save", save, onClose }: { ok?: string; title: string; help: string; value: string; u: number; W: number; H: number; save: (v: string) => Promise<string | void>; onClose: () => void }) {
  const box = useRef<HTMLInputElement>(null), [v, setV] = useState(value), [note, setNote] = useState(""), [busy, setBusy] = useState(false), alive = useRef(true);
  const done = () => {
    if (busy) return;
    setBusy(true); setNote(""); playSound("select");
    void save(v).catch(() => "It could not be saved.").then((wrong) => { if (!alive.current) return; setBusy(false); if (wrong) setNote(wrong); else onClose(); });
  };
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (btn) => { if (btn === "b") { playSound("back"); onClose(); } else if (btn === "a") showSteamKeyboard(box.current); else if (btn === "y" || btn === "menu") done(); return true; };
  useEffect(() => { const t = setTimeout(() => { box.current?.focus(); showSteamKeyboard(box.current); }, 250), off = pushModalInput((e) => input.current(e.btn)); return () => { alive.current = false; clearTimeout(t); off(); }; }, []);
  const { y, line } = dialogParts(u, W, H), at = (top: number, css: CSSProperties = {}): CSSProperties => ({ ...pspText, position: "absolute", left: 0, right: 0, top: y(top), transform: "translateY(-50%)", textAlign: "center", whiteSpace: "normal", ...css });
  return (
    <div className="dht-psp-text" style={{ position: "absolute", inset: 0, zIndex: 46, background: "rgba(147,162,184,0.94)", animation: FADE_IN }}>
      <FadeIn />
      <div style={line(86)} /><div style={line(186)} />
      <div style={at(104, { fontSize: 14 * u })}>{title}</div>
      <form onSubmit={(e) => { e.preventDefault(); done(); }}><input ref={box} value={v} onChange={(e) => setV(e.target.value)} {...opensKeyboardOnTap} aria-label={title} spellCheck={false} autoComplete="off"
        style={{ position: "absolute", left: W / 2 - 145 * u, width: 290 * u, top: H / 2 - 18 * u, height: 22 * u, boxSizing: "border-box", border: `${u}px solid #fff`, background: "rgba(255,255,255,0.92)", color: "#22314d", fontSize: 12.5 * u, padding: `0 ${6 * u}px`, fontFamily: "inherit" }} /></form>
      <div className="dht-psp-text-note" style={at(160, { fontSize: 11 * u, lineHeight: 1.35, padding: `0 ${W / 2 - 150 * u}px`, display: "flex", justifyContent: "center", alignItems: "center", gap: 6 * u })}>{busy ? <><Spinner size={11 * u} />Please wait...</> : note || help}</div>
      <div style={at(242, { display: "flex", justifyContent: "center", gap: 14 * u, fontSize: 12.5 * u })}>{[["A", "Keyboard"], ["Y", ok], ["B", "Back"]].map(([k, l]) => <KeyHint key={k} k={k} label={l} u={u} />)}</div>
    </div>
  );
}

/** A Yes/No question on a page of its own ("No" is chosen), then what was done. */
export function PspQuestionPage({ text, done, run, u, W, H, onClose }: { text: string; done: string; run: () => void; u: number; W: number; H: number; onClose: () => void }) {
  const [yes, setYes] = useState(false), [over, setOver] = useState(false), back = () => { playSound("back"); onClose(); }, go = () => { playSound("select"); run(); setOver(true); };
  const input = useRef<(b: string) => boolean>(() => true);
  input.current = (b) => {
    if (b === "b" || (b === "a" && (over || !yes))) back();
    else if (b === "a") go();
    else if (!over && (b === "left" || b === "right")) setYes(b === "left"); // (silent, like in the other questions)
    return true;
  };
  useEffect(() => pushModalInput((e) => input.current(e.btn)), []);
  const { text: at, line, answer, key } = dialogParts(u, W, H);
  return (
    <div className="dht-psp-question" style={{ position: "absolute", inset: 0, zIndex: 30, animation: FADE_IN }}>
      <FadeIn />
      <div style={line(102)} /><div style={line(168)} />
      <div style={at(240, over ? 135 : 122)}>{over ? done : text}</div>
      {!over && [answer("Yes", yes, 208, 151, go), answer("No", !yes, 272, 151, back)]}
      {over ? key("B", "Back", 222) : [key("A", "Enter", 184), key("B", "Back", 261)]}
    </div>
  );
}

/** Name and value pairs. With a picture: a game's page. Without one: the console's System Information, in the middle of the screen
 *  (measured on 6.61: names end at 234, values start at 245, 20 apart around the middle, "Back" keeps its place at 261). */
export function PspInfoPage({ image, square, rows, u, W, H, onClose }: { image?: ReactNode; square?: boolean; rows: [string, ReactNode][]; u: number; W: number; H: number; onClose: () => void }) {
  useEffect(() => pushModalInput((e) => { if (e.btn === "b" || e.btn === "a") { playSound("back"); onClose(); } return true; }), []);
  const y0 = H / 2 - 136 * u, x0 = W / 2 - 240 * u, names = x0 + (image ? 155 : 234) * u, values = x0 + (image ? 165 : 245) * u, first = image ? 104 : 136 - (rows.length - 1) * 10;
  return (
    <div className="dht-psp-info" style={{ position: "absolute", inset: 0, zIndex: 30, animation: FADE_IN }}>
      <FadeIn />
      {image && <div style={{ position: "absolute", left: x0 + (square ? 140 : 124) * u, top: y0 + 31 * u, width: (square ? 40 : 72) * u, height: 40 * u, boxShadow: "0 3px 8px rgba(0,0,0,0.4)", overflow: "hidden" }}>{image}</div>}
      {rows.map(([k, v], i) => (
        <div key={k} style={{ position: "absolute", left: 0, right: 8 * u, top: y0 + (first + i * 20) * u, height: 0, fontSize: 14.5 * u }}>
          <span style={{ ...pspText, position: "absolute", left: 0, width: names, textAlign: "right", transform: "translateY(-50%)" }}>{k}</span>
          <span style={{ ...pspText, ...cut, position: "absolute", left: values, right: 0, transform: "translateY(-50%)" }}>{v}</span>
        </div>
      ))}
      <KeyHint className="dht-psp-info-back" k="B" label="Back" u={u} style={{ ...pspText, position: "absolute", left: x0 + 261 * u, bottom: 5 * u, fontSize: 14 * u }} />
    </div>
  );
}

/** The console's Battery Information, kept up to date while it is open. */
export function PspBatteryPage(p: { u: number; W: number; H: number; onClose: () => void }) {
  const b = useBattery(), s = (globalThis as any).SystemPowerStore?.batteryState; // (time left and power source: only in Steam's own store)
  const outside = s?.eACState ? s.eACState > 1 : !!b?.charging, full = s?.eBatteryState === 3 || (outside && (b?.level ?? 0) >= 0.995), min = Math.floor((Number(s?.nSecondsRemaining) || 0) / 60);
  return <PspInfoPage {...p} rows={[
    ["Charge Level", b ? `${Math.round(b.level * 100)}%` : "-"],
    ["Hours Left", b && !outside && min > 0 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}'` : "-"],
    ["Power Source", !b || outside ? "External" : "Battery"],
    ["Battery Status", !b ? "-" : full ? "Charge Complete" : outside ? "Charging" : "In Use"],
  ]} />;
}
