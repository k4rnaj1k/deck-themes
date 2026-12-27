// ThemeHub's PSP home (patched, see ../../patches) as an installable native theme.
// ThemeHub keeps the controller, settings and library; this file hands them to the PSP home.
import { useEffect, useMemo, useRef, useState } from "react";
import { HomeCtx, MenuView, useMenu } from "themehub-src/common";
import { StageHost } from "themehub-src/input";
import { ThemeActivity } from "themehub-src/performance";
import { refreshThemeLists, settingsMenuItems, setThemeSettingsOpener } from "themehub-src/themeSettingsMenu";
import { setDestinationOpener } from "themehub-src/destinations";
import { musicPlayer } from "themehub-src/musicPlayer";
import { refreshThemes } from "themehub-src/engine/registry";
import { refreshPresets } from "themehub-src/presets";
import { closeAudio, fmtDate, fmtTime, refreshPacks } from "themehub-src/steam";
import { hex } from "themehub-src/color";
import { setUiDocument } from "themehub-src/cssvars";
import { PspHome } from "themehub-src/themes/psp/home/Home";
import { host, localModal, syncSettings } from "host-bridge";
import { batteryBars, batteryDrawing, CHARGE_HOLD } from "themehub-src/themes/psp/battery";
import { PSP_FAMILY, PSP_FONT_FACE } from "themehub-src/themes/psp/font";
import { PspStartup } from "themehub-src/themes/psp/startup";
import { PSP_STOCK_MONTHS } from "themehub-src/themes/psp/stock";
import { lookActive } from "themehub-src/themes/psp/look";
import { pspToasts } from "themehub-src/themes/psp/trophyToast";
import { startShell } from "./shell.js";

setDestinationOpener((d: any) => { host.openDestination(d); });
let started = false;
/** Lists the PSP home and its menus read from ThemeHub's backend (sounds, theme files, presets). */
function start() {
  if (started) return;
  started = true;
  for (const load of [refreshThemes, refreshPacks, refreshPresets, refreshThemeLists]) {
    try { void Promise.resolve(load()).catch(() => {}); } catch { /* the home works without them */ }
  }
}

/** The colour the home comes up in: the chosen one, or the month's. */
const startColor = (s: any) => (s.xmb.pspColor < 0 && /^#/.test(s.tint) ? hex(s.tint) : PSP_STOCK_MONTHS[s.xmb.pspColor >= 0 ? s.xmb.pspColor : new Date().getMonth()].grid[4]);

/** The clock and the battery as the home shows them, for the question over a running game. */
const status = {
  clock: () => { const now = new Date(); return `${fmtDate(now)} ${fmtTime(now, host.getSettings().clock24)}`.trim(); },
  battery: (level: number, charging: boolean, u: number) => `<div data-bars="${batteryBars(level, charging)}" style="position:relative">${batteryDrawing(level, charging, host.getSettings().animations !== false, u)}</div>`,
  bars: batteryBars,
  hold: CHARGE_HOLD,
};

function Home({ home }: { home: any }) {
  const hostSettings = host.useSettings();
  const settings = useMemo(() => syncSettings(hostSettings), [hostSettings]);
  const menu = useMenu();
  const items = () => settingsMenuItems();
  const openSettings = () => menu.open(items(), "Settings", { page: true, refresh: items });
  const shell = useRef<any>(null);
  const launch = (g: any) => { shell.current?.launching(g); return home.launch(g); };
  const api = { ...home, settings, openSettings, launch };

  useEffect(start, []);
  useEffect(() => { // the start screen and the PS button's question live on after the home is gone
    const at = box.current!;
    setUiDocument(at.ownerDocument); // --dht- variables, sounds and timers belong to the window the home is drawn in
    const which = () => { const s = host.getSettings(); return `${s.theme}/${s.activeTheme}`; }, mine = which();
    lookActive(() => which() === mine && host.getSettings().enabled !== false); // other plugins' pages follow this theme only while it is chosen
    shell.current = startShell({ settings: () => host.getSettings(), face: PSP_FONT_FACE, toasts: pspToasts, status });
    shell.current.mount(at.ownerDocument, PSP_FAMILY);
    return () => shell.current?.unmount();
  }, []);
  useEffect(() => { setThemeSettingsOpener(openSettings); return () => setThemeSettingsOpener(null); });
  useEffect(() => (menu.isOpen ? localModal((p: any) => menu.handle(p)) : undefined), [menu.isOpen]);

  // ThemeHub marks its stage inactive while a page covers the home: stop the wave and the glow then, too
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  useEffect(() => {
    const stage = box.current?.closest("[data-dht-stage-active]");
    if (!stage) return;
    const read = () => setActive(stage.getAttribute("data-dht-stage-active") !== "false");
    read();
    const watch = new MutationObserver(read);
    watch.observe(stage, { attributes: true, attributeFilter: ["data-dht-stage-active"] });
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={box} data-psp-xmb="" style={{ position: "absolute", inset: 0 }}>
      <ThemeActivity.Provider value={active}>
        <HomeCtx.Provider value={api}>
          <StageHost>
            <PspHome />
            <MenuView menu={menu} variant="psp" />
            <PspStartup host={hostSettings} color={startColor(settings)} />
          </StageHost>
        </HomeCtx.Provider>
      </ThemeActivity.Provider>
    </div>
  );
}

// ThemeHub loads this file anew on every return to the home: what the old copy holds has to go
export default { Home, dispose() { try { musicPlayer.stop(); } catch { /* nothing was playing */ } setTimeout(closeAudio, 4000); } }; // (the sound of a starting game may still be playing)
