// Publishing a screenshot on the player's Steam profile, on a page like the console's "Delete": the picture on the left, the question on the
// right. Who can see it is chosen first, and nothing is sent before "Yes". Steam does the uploading.
import { CSSProperties, useEffect, useRef, useState } from "react";
import { pushModalInput } from "../../input";
import { notePublished, Shot } from "../../media";
import { playSound } from "../../steam";
import { dialogParts } from "./dialogs";
import { ChoiceGlow, FADE_IN, FadeIn, pspText, Spinner } from "./ui";

const steam = () => (globalThis as any).SteamClient?.Screenshots;
/** Who can see it, in Steam's numbers. */
const WHO: [number, string][] = [[8, "Public"], [4, "Friends Only"], [2, "Private"], [16, "Unlisted"]];
export const whoSees = (s: Shot) => WHO.find(([n]) => n === s.privacy)?.[1] ?? "Yes";
export const canPublish = (s: Shot) => !s.uploaded && s.handle !== undefined && typeof steam()?.UploadLocalScreenshot === "function";
const LIMIT = 120_000;

/** "" when it is on the profile, otherwise what to tell. */
async function publish(s: Shot, who: number): Promise<string> {
  const id = s.gameid ?? String(s.appid);
  let ok: unknown;
  try {
    ok = await Promise.race([steam().UploadLocalScreenshot(id, s.handle, who), new Promise((r) => setTimeout(() => r("late"), LIMIT))]);
  } catch { ok = false; }
  if (ok !== true) { // Steam's own note on the picture decides
    try { if ((await steam().GetLocalScreenshotByHandle?.(id, s.handle))?.bUploaded) ok = true; } catch { /* then it is not known */ }
  }
  if (ok === true) { notePublished(s, who); return ""; }
  return ok === "late" ? "Steam has not answered yet.\nIt may still be published." : "The screenshot could not be published.\nCheck the connection to Steam.";
}

/** A cloud with an arrow: this picture is on the profile. */
export const PublishedIcon = ({ size, style }: { size: number; style?: CSSProperties }) => (
  <svg className="dht-psp-published" role="img" aria-label="Published" viewBox="0 0 28 20" width={size * 1.4} height={size} style={{ flex: "none", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))", ...style }}><path fill="#fff" fillRule="evenodd" d="M7.500 19A6 6 0 0 1 6 7.200 8 8 0 0 1 21 6.500 6.300 6.300 0 0 1 21 19zM14 6.500 8.800 12h3.400v4.500h3.600V12h3.400z" /></svg>
);

export function PspPublishPage({ shot, name, u, W, H, solid, onClose }: { shot: Shot; name: string; u: number; W: number; H: number; solid?: string; onClose: () => void }) {
  const [step, setStep] = useState<"who" | "ask" | "busy" | "done" | "failed">("who"), [who, setWho] = useState(0), [yes, setYes] = useState(false), [wrong, setWrong] = useState("");
  const alive = useRef(true);
  const send = () => {
    playSound("select"); setStep("busy");
    void publish(shot, WHO[who][0]).then((e) => { if (alive.current) { setWrong(e); setStep(e ? "failed" : "done"); } });
  };
  const ask = () => { playSound("select"); setYes(false); setStep("ask"); }, leave = () => { playSound("back"); onClose(); };
  const input = useRef<(b: string) => void>(() => {});
  input.current = (b) => {
    if (step === "who") {
      if (b === "up" || b === "down") { const n = who + (b === "up" ? -1 : 1); if (WHO[n]) { setWho(n); playSound("move"); } }
      else if (b === "a") ask();
      else if (b === "b") leave();
    } else if (step === "ask") {
      if (b === "left" || b === "right") setYes(b === "left"); // (silent, like in the other questions)
      else if (b === "a" && yes) send();
      else if (b === "a" || b === "b") { playSound("back"); setStep("who"); }
    } else if (b === "b" || (b === "a" && step !== "busy")) leave(); // Steam goes on without this page
  };
  useEffect(() => { const off = pushModalInput((e) => { if (!e.repeat || e.btn === "up" || e.btn === "down") input.current(e.btn); return true; }); return () => { alive.current = false; off(); }; }, []);
  const { x, y, text, line, answer, key } = dialogParts(u, W, H), many: CSSProperties = { lineHeight: `${19 * u}px`, whiteSpace: "pre", textAlign: "center" };
  const rule = (n: number) => <div style={line(n, 201, 264)} />;
  return (
    <div className="dht-psp-publish" data-step={step} style={{ position: "absolute", inset: 0, zIndex: 50, background: solid, animation: FADE_IN }}>
      <FadeIn />
      <div style={{ position: "absolute", left: 10.500 * u, top: y(92), width: 144 * u, height: 90 * u, overflow: "hidden", boxShadow: "0 3px 8px rgba(0,0,0,0.4)", background: "#000" }}><img src={shot.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /></div>
      <div style={{ ...pspText, position: "absolute", left: 10.500 * u, width: x(201) - 18 * u, top: y(200), transform: "translateY(-50%)", fontSize: 14 * u, overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
      {step === "who" ? <>
        {rule(64)}{rule(208)}
        <div style={text(333, 88, many)}>{"Publish on your Steam profile.\nWho can see it?"}</div>
        {WHO.map(([n, label], i) => <div key={n} role="button" className="dht-psp-dialog-choice" data-selected={i === who} onClick={() => { setWho(i); ask(); }} style={text(333, 122 + i * 21, { padding: `0 ${8 * u}px`, lineHeight: `${17 * u}px`, zIndex: 0 })}>{i === who && <ChoiceGlow u={u} />}<span style={{ opacity: i === who ? 1 : 0.88 }}>{label}</span></div>)}
      </> : step === "ask" ? <>
        {rule(80)}{rule(190)}
        <div style={text(333, 120.5, many)}>{`This screenshot will be published\non your Steam profile (${WHO[who][1]}).\nAre you sure?`}</div>
        {answer("Yes", yes, 298, 168, send)}{answer("No", !yes, 364, 168, () => setStep("who"))}
      </> : <>
        {rule(104)}{rule(168)}
        <div className="dht-psp-publish-note" style={text(333, 136, { ...many, display: "flex", alignItems: "center", gap: 8 * u, fontSize: (step === "failed" ? 12.5 : 14.5) * u })}>{step === "busy" ? <><Spinner size={13 * u} />{"Publishing...\nPlease wait."}</> : step === "done" ? <><PublishedIcon size={13 * u} />Published.</> : wrong}</div>
      </>}
      {(step === "who" || step === "ask") && key("A", "Enter", 184, undefined, 5 * u)}{key("B", "Back", 261, undefined, 5 * u)}
    </div>
  );
}
