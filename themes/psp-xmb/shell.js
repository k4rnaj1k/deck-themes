// What the PSP home shows while Steam's own pages are on the screen: a black start screen until the game's window is there, and
// the PS button's "Do you want to quit the game?" in place of Steam's menu while a game runs.
// Both must outlive the home (Steam leaves it when a game starts), so they are plain elements in Steam's own document.
const KEY = "psp-xmb.psbutton", NAME = "__pspXmbShell", HELD = "__pspXmbHeld", PLAYED = "__pspXmbPlayed", HOMING = "__pspXmbHoming";
const STEAM = new Set(["0", "769", "413090"]); // Steam's own windows
const PRESSES = ["vgp_onbuttondown", "keydown", "pointerdown"];
const g = globalThis;
const attempt = (f, other) => { try { return f() ?? other; } catch { return other; } };
const el = (doc, css, text) => { const e = doc.createElement("div"); e.style.cssText = css; if (text) e.textContent = text; return e; };
const GLYPH = { cross: "M7 7l10 10M17 7 7 17", circle: "M12 5.500a6.500 6.500 0 1 0 .01 0z", triangle: "M12 5.500l7.200 12.200H4.800z" };
const glyph = (k, s) => `<svg viewBox="3 3 18 18" width="${s}" height="${s}" style="flex:none"><path d="${GLYPH[k]}" fill="none" stroke="#fff" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

export const psButton = () => (attempt(() => localStorage.getItem(KEY), "") === "steam" ? "steam" : "quit");

export function startShell({ settings, face = "", toasts, status }) {
  const left = attempt(() => g[NAME]?.handOver()); // a cover that is still up stays for the new home
  attempt(() => g[NAME]?.stop());
  const mine = attempt(() => { const s = settings(); return `${s.theme}/${s.activeTheme}`; }, "");
  const chosen = () => attempt(() => { const s = settings(); return `${s.theme}/${s.activeTheme}` === mine && s.enabled !== false; }, true);
  let doc = null, mounted = false, stopped = false, font = "";
  const regs = [], client = () => g.SteamClient;
  const listen = (owner, name, cb) => { const r = attempt(() => owner?.[name]?.((...a) => attempt(() => cb(...a)))); if (r) regs.push(r); };
  const plainToasts = attempt(() => toasts?.(chosen)); // new trophies, also while a game runs
  const running = () => attempt(() => (g.DFL?.Router ?? g.Router)?.MainRunningApp);

  // ───────────── start screen ─────────────
  let start = null; // { id, shortcut, el, note, timers, seen, waiting, at }
  const matches = (id) => !!start && (String(id) === String(start.appid) || String(id) === String(start.gameid));
  const show = (on) => { if (start) { start.el.style.transition = on && start.seen ? "none" : on ? "opacity 350ms ease-in" : "opacity 200ms"; start.el.style.opacity = on ? "1" : "0"; } };
  function endStart() {
    if (!start) return;
    const s = start; start = null;
    s.timers.forEach(clearTimeout); clearTimeout(s.hold); clearTimeout(s.hide); clearTimeout(s.asked);
    s.win?.removeEventListener("vgp_onbuttondown", s.key, true); s.win?.removeEventListener("keydown", s.key, true);
    s.el.style.transition = "opacity 200ms"; s.el.style.opacity = "0"; setTimeout(() => s.el.remove(), 250);
    idle();
  }
  function launching(game) {
    if (stopped || !doc?.body || !game || !chosen() || (game.installed === false && !game.shortcut)) return;
    if (!client()?.System?.UI?.RegisterForFocusChangeEvents) return; // nothing would tell when the game is there
    if (start) { if (matches(game.appid)) return; endStart(); }
    played = g[PLAYED] = game.appid; g[HOMING] = 0;
    const h = doc.documentElement.clientHeight || 800, u = h / 272;
    const cover = el(doc, `position:fixed;inset:0;z-index:2147483100;background:#000;opacity:0;pointer-events:none;color:#fff;font-family:${font || "inherit"}`);
    cover.className = "psp-xmb-start";
    // (ThemeHub's own launch screen would show through while the black fades in; it stays usable for ○ and comes back with an error message)
    cover.innerHTML = `<style>${face}.dht-launch{opacity:0!important}@keyframes pspXmbTurn{to{transform:rotate(360deg)}}</style><div style="position:absolute;right:${16 * u}px;bottom:${14 * u}px;display:flex;align-items:center;gap:${7 * u}px;font-size:${11 * u}px"><span class="psp-xmb-note" style="opacity:0;transition:opacity 300ms"></span><span style="width:${15 * u}px;height:${15 * u}px;border-radius:50%;background:conic-gradient(transparent 12%,#fff);-webkit-mask:radial-gradient(closest-side,transparent 68%,#000 72%);mask:radial-gradient(closest-side,transparent 68%,#000 72%);animation:pspXmbTurn 1s linear infinite;opacity:.85"></span></div>`;
    doc.body.appendChild(cover);
    const win = doc.defaultView, note = (t) => { const n = cover.querySelector(".psp-xmb-note"); n.textContent = t; n.style.opacity = t ? "1" : "0"; };
    // ○ calls the start off and leads back to the home; ThemeHub gives up waiting at the same press. (Steam's own questions have a ○ of their own)
    const key = (e) => { if (start && !start.seen && !start.asking && (e.type === "keydown" ? e.key === "Escape" : e.detail?.button === 2)) leave(true); };
    start = { appid: game.appid, gameid: game.gameid, shortcut: !!game.shortcut, el: cover, note, timers: [], seen: false, win, key };
    win?.addEventListener("vgp_onbuttondown", key, true); win?.addEventListener("keydown", key, true);
    start.timers.push(setTimeout(() => note("Please wait..."), 6000), setTimeout(endStart, game.shortcut ? 20_000 : 90_000));
    void cover.offsetHeight;
    show(true);
  }
  function windows(e) {
    if (!start) return;
    const theirs = (a) => (start.shortcut ? !STEAM.has(String(a?.appid ?? 0)) : matches(a?.appid)) && a.windowid !== 0;
    const front = !!e?.focusedApp && theirs(e.focusedApp), there = front || (e?.rgFocusable ?? []).some((a) => theirs(a) && a.windowid);
    clearTimeout(start.hide);
    if (there) {
      start.seen = true; start.note("");
      start.hide = setTimeout(() => show(false), front ? 350 : 2500); // the picture has changed to the game by then; a window that only exists is not in front yet
      start.hold ??= setTimeout(endStart, 8000); // a launcher's window often closes before the game's opens
    } else if (start.seen) { clearTimeout(start.hold); start.hold = undefined; show(true); }
  }
  listen(client()?.System?.UI, "RegisterForFocusChangeEvents", windows);
  listen(client()?.Apps, "RegisterForGameActionStart", (a, id, action) => {
    if (action !== "LaunchApp") return;
    const n = attempt(() => BigInt(id), 0n);
    if (!start) launching({ gameid: String(id), appid: Number(n & 0xffffffffn), shortcut: n > 0xffffffffn });
    if (matches(id)) start.action = a;
  });
  listen(client()?.Apps, "RegisterForGameActionShowError", (_a, id) => { if (matches(id)) failed(); });
  listen(client()?.Apps, "RegisterForGameActionTaskChange", (a, id, _b, task) => {
    if (!matches(id) || typeof task !== "string") return;
    start.action = a;
    if (task === "Cancelled") return leave(false);
    if (task === "Failed") return failed();
    const asks = task.startsWith("Show") && task !== "ShowCheckSystem"; // Steam has a question of its own (cloud conflict, launch options…)
    if (asks === !!start.waiting) return;
    start.waiting = asks; clearTimeout(start.asked);
    // most starts only pass through these steps without a question: Steam's page would show for a moment
    if (asks) start.asked = setTimeout(() => { start.asking = true; show(false); }, 700); else { start.asking = false; show(true); }
  });
  listen(client()?.GameSessions, "RegisterForAppLifetimeNotifications", (e) => {
    if (e?.bRunning) { setTimeout(raise, 0); return; }
    if (e && String(e.unAppID) === String(played) && chosen() && returns()) coverBack();
    if (start && matches(e?.unAppID)) endStart();
    if (ask?.quitting) setTimeout(closeMenu, 300);
    setTimeout(() => { if (!armable()) disarm(true); }, 0);
    setTimeout(idle, 1500);
  });

  // ───────────── way back ─────────────
  // When a game started here ends, Steam shows its own page for a moment before the home is drawn again: black covers that.
  let back = null, played = g[PLAYED] ?? 0; // the cover, its timers; the last game started from the home
  const returns = () => attempt(() => settings().returnToThemeAfterGame !== false, true);
  function coverBack(el0) {
    if (back || stopped || !doc?.body) return;
    const e = el0 ?? shade?.el ?? black();
    if (shade) { const s = shade; shade = null; clearTimeout(s.give); if (e !== s.el) s.el.remove(); }
    e.className = "psp-xmb-back";
    if (!e.isConnected) doc.body.appendChild(e);
    back = { el: e, give: setTimeout(uncover, 5000) };
  }
  function uncover() {
    if (!back) return;
    const b = back; back = null; clearTimeout(b.give); clearTimeout(b.soon);
    b.el.style.transition = "opacity 250ms"; b.el.style.opacity = "0"; setTimeout(() => b.el.remove(), 300);
    idle();
  }
  const HOME = "/library/home", route = () => attempt(() => mainWindow().m_history.location.pathname);
  const away = () => { const r = route(); return typeof r === "string" && r !== HOME; };
  /** The home is drawn: a moment later nothing of Steam's is behind the cover any more. The home can live on under Steam's page of a game:
   *  then it is only there once Steam has gone back to it. */
  const homeThere = () => { if (back && !back.soon) back.soon = setTimeout(function look() { if (!back) return; if (away()) { back.late = true; back.soon = setTimeout(look, 50); } else if (back.late) { back.late = false; back.soon = setTimeout(look, 300); } else uncover(); }, 450); };
  /** From the start of a game back to the home, whatever page Steam has opened for the game meanwhile (or opens a moment later). */
  let homing = 0;
  function leave(cancel) {
    if (!start) return;
    const action = start.action;
    coverBack(); endStart(); played = g[PLAYED] = 0; inFront = false; // (the press came to Steam: no game has the screen)
    if (cancel && action != null) attempt(() => client().Apps.CancelGameAction(action));
    g[HOMING] = Date.now() + 2500; homeward(true);
  }
  /** (Kept outside: ThemeHub may load the theme anew on the way.) */
  function homeward(first) {
    let sent = 0;
    clearInterval(homing);
    homing = setInterval(() => {
      const now = Date.now();
      if (stopped || inFront || start || !(now < g[HOMING])) return clearInterval(homing);
      const r = route();
      if (r === undefined ? first : first ? r !== HOME : /^\/library\/app\//.test(r)) { coverBack(); if (now - sent > 500) { sent = now; goHome(); } }
      else if (mounted && !away()) homeThere();
      // what ThemeHub's own start screen still says would be on top of the home
      const old = first && !!doc?.querySelector(".dht-launch");
      first = false;
      if (old) attempt(() => g.dispatchEvent(new Event("themehub-game-return")));
    }, 50);
  }
  const goHome = () => attempt(() => { const n = g.DFL?.Navigation; n.CloseSideMenus?.(); n.Navigate(HOME); });
  /** Steam could not start it: ThemeHub says so on its own screen, and once that is closed the home follows, not Steam's page of the game. */
  let notice = null;
  function failed() {
    const kept = { action: start?.action };
    endStart(); notice?.disconnect(); notice = null;
    setTimeout(() => {
      if (stopped || start || !doc?.querySelector(".dht-launch")) return; // (Steam's own message, then)
      const w = notice = new doc.defaultView.MutationObserver(() => {
        if (doc.querySelector(".dht-launch")) return;
        w.disconnect(); if (notice === w) notice = null;
        if (stopped || start || inFront || !away()) return;
        start = { el: el(doc, ""), timers: [], ...kept }; leave(false);
      });
      w.observe(doc.body, { childList: true, subtree: true });
    }, 300);
  }
  g.addEventListener?.("themehub-game-return", returned);
  function returned() { if (mounted) homeThere(); }

  // ───────────── under the game ─────────────
  // While a game has the screen, Steam keeps a page of its own under it. When the game's window goes, that page is on the screen before
  // Steam has told that the game is over. So black lies over it all the time, and goes when Steam itself is wanted.
  const black = () => el(doc, "position:fixed;inset:0;z-index:2147483150;background:#000;pointer-events:none");
  let shade = null, inFront = false, wanted = false; // { el, give }; a game's window is in front; Steam is in use over the game
  let frames = null; // { on, last, since, quiet }: whether Steam's window is being drawn
  const aGame = (a) => !!a && !STEAM.has(String(a.appid ?? 0));
  const sideMenu = () => attempt(() => Number(bound.store.GetOpenSideMenu?.() ?? bound.store.m_eOpenSideMenu) || 0, 0);
  const keyboard = () => attempt(() => mainWindow().VirtualKeyboardManager.IsShowingVirtualKeyboard);
  function raise() {
    if (shade || back || stopped || !inFront || wanted || !doc?.body || !chosen() || !returns() || keyboard()?.Value === true) return;
    if (String(running()?.appid) !== String(played) || (sideMenu() && !ask)) return;
    shade = { el: black(), give: undefined }; shade.el.className = "psp-xmb-under";
    doc.body.appendChild(shade.el);
  }
  function lower() { if (!shade) return; const s = shade; shade = null; clearTimeout(s.give); s.el.remove(); }
  const use = () => { wanted = true; lower(); };
  /** Something of Steam's is drawn over the running game (its keyboard, for one) that nothing else has told of: never black over the game. */
  function watchFrames() {
    const w = doc?.defaultView;
    if (frames?.on || !w) return;
    const now = Date.now(), f = frames = { on: true, last: now, since: now, quiet: false }, from = now;
    const tick = () => {
      if (!f.on || frames !== f) return;
      const t = Date.now();
      if (t - f.last > 700) { f.quiet = true; f.since = t; }
      f.last = t;
      if (!inFront || stopped || (!f.quiet && t - from > 5000)) { f.on = false; return; } // (a window that is always drawn tells nothing)
      if (ask || veil || back) f.since = t;
      else if (f.quiet && shade && t - f.since > 700) use();
      w.requestAnimationFrame(tick);
    };
    w.requestAnimationFrame(tick);
  }
  listen(client()?.System?.UI, "RegisterForFocusChangeEvents", (e) => {
    const was = inFront; inFront = aGame(e?.focusedApp);
    if (inFront) { if (!was) wanted = false; if (shade) { clearTimeout(shade.give); shade.give = undefined; } watchFrames(); raise(); return; }
    if (!shade || ask || veil) return;
    // the game is still there: Steam has been opened. Without any window of a game: it is on its way out
    if ((e?.rgFocusable ?? []).some((a) => aGame(a) && a.windowid)) lower(); else shade.give ??= setTimeout(lower, 8000);
  });
  /** A press that reaches Steam's page: somebody is using it. */
  const pressed = () => { if (shade && !shade.give && !ask && !veil && (!start || start.seen)) use(); };

  // ───────────── PS button ─────────────
  let ask = null, bound = null, bypass = false;
  const mainWindow = () => attempt(() => (g.DFL?.Router ?? g.Router)?.WindowStore?.GamepadUIMainWindowInstance) ?? attempt(() => g.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance);
  const store = () => attempt(() => mainWindow()?.MenuStore);
  const menuOpen = () => attempt(() => Number(bound.store.GetOpenSideMenu?.() ?? bound.store.m_eOpenSideMenu) === 1, false);
  /** Steam's menu is a window of its own. */
  function menuDocument() {
    const nav = attempt(() => g.GamepadNavTree?.m_context?.m_controller) ?? g.FocusNavController;
    for (const c of [nav?.m_ActiveContext, nav?.m_LastActiveContext, ...(nav?.m_rgAllContexts ?? [])]) for (const t of c?.m_rgGamepadNavigationTrees ?? []) {
      const d = attempt(() => t.Root.Element.ownerDocument);
      if (d && d !== doc && (/^MainNavMenu/.test(String(t.id ?? t.m_ID ?? "")) || /^MainMenu/.test(d.title ?? "") || /^MainMenu/.test(attempt(() => d.defaultView.name, "")))) return d;
    }
  }
  /** After a game ThemeHub loads this theme anew while Steam's menu may still be sliding out: the menu stays invisible until it has been
   *  closed for a moment, whichever copy of the theme is there. Opened anew, it is visible at once. */
  function keepHidden(menu, opacity, ms) {
    const isOpen = () => { const s = store(); return attempt(() => Number(s.GetOpenSideMenu?.() ?? s.m_eOpenSideMenu) === 1, false); };
    if (g[HELD]?.menu === menu) opacity = g[HELD].opacity;
    g[HELD]?.end();
    menu.documentElement.style.opacity = "0";
    const from = Date.now(); let closed = isOpen() ? 0 : from;
    const h = g[HELD] = { menu, opacity, end() { clearInterval(t); if (g[HELD] === h) delete g[HELD]; attempt(() => { menu.documentElement.style.opacity = opacity; }); } };
    const t = setInterval(() => {
      const now = Date.now();
      if (isOpen()) { if (closed || now - from > 5000) h.end(); }
      else if (!closed) closed = now;
      else if (now - closed > ms) h.end();
    }, 50);
  }
  const usual = (menu) => (g[HELD]?.menu === menu ? g[HELD].opacity : menu.documentElement.style.opacity);
  const native = (name, ...args) => { bypass = true; try { return bound.original[name]?.apply(bound.store, args); } finally { bypass = false; } };
  function closeMenu() { if (bound && menuOpen()) attempt(() => (bound.original.CloseSideMenus ? native("CloseSideMenus") : g.DFL?.Navigation?.CloseSideMenus?.())); endAsk(true); }
  /** Steam slides its menu out when it closes: it stays invisible (and deaf) until that is over, or it would flash up. */
  let veil = null;
  function lift() {
    if (!veil) return;
    const a = veil; veil = null;
    clearTimeout(a.gone); clearTimeout(a.over);
    for (const [n, f] of a.handlers) a.menu.defaultView?.removeEventListener(n, f, true);
    a.menu.documentElement.style.opacity = a.opacity;
    a.el.remove();
    if (shade && !inFront) shade.give ??= setTimeout(lower, 3000);
    arm(); idle();
  }
  function endAsk(closing) {
    if (!ask) return;
    lift();
    const a = veil = ask; ask = null;
    clearInterval(a.watch); clearTimeout(a.alive); clearTimeout(a.give);
    if (!closing) { use(); return lift(); } // Steam's own menu is wanted
    // the words go at once; the plain backdrop covers Steam's page until the game is back
    a.el.style.pointerEvents = "none";
    for (const c of a.el.children) { c.style.transition = "opacity 120ms"; c.style.opacity = "0"; }
    a.gone = setTimeout(() => a.el.remove(), 500);
    a.over = setTimeout(lift, 1000);
  }
  listen(client()?.System?.UI, "RegisterForFocusChangeEvents", (e) => { const id = running()?.appid; if (veil && id && String(e?.focusedApp?.appid) === String(id)) veil.el.remove(); });
  /** While a game runs, Steam's closed menu is made invisible ahead of time: it must not show for a moment when it opens. */
  let armed = null, seek = 0;
  const armable = () => !stopped && !!doc?.body && !!bound && psButton() === "quit" && chosen() && !!running();
  function arm() {
    if (armed || ask || veil || !armable() || menuOpen()) return;
    const menu = menuDocument();
    if (!menu?.documentElement) return;
    const opacity = usual(menu); g[HELD]?.end();
    armed = { menu, opacity };
    menu.documentElement.style.opacity = "0";
    // never an invisible menu without the question in front of it
    armed.watch = setInterval(() => { if (menuOpen()) question(); if (armed && (menuOpen() || !armable())) disarm(); }, 300);
  }
  function disarm(slowly) {
    if (!armed) return;
    const a = armed; armed = null; clearInterval(a.watch);
    if (slowly && !menuOpen()) return keepHidden(a.menu, a.opacity, 1500);
    a.menu.documentElement.style.opacity = a.opacity;
  }
  /** Steam may set up its menu only while it opens for the first time: it is looked for until it is there. */
  function look(tries) { clearTimeout(seek); seek = setTimeout(() => { if (ask || !menuOpen()) return; question(tries); }, 16); }
  /** The console lays a grey veil over the stopped game (measured: 86 %, 148 157 176). Steam's window cannot show the game itself: its
   *  picture, as the home found it, takes that place. */
  function veiled(app) {
    const at = attempt(() => JSON.parse(localStorage.getItem("dht-psp-hero-v1") ?? "{}")?.[app?.appid]?.u, ""), url = typeof at === "string" && /^(https:\/\/|\/|data:image\/)[^"\\\n]+$/.test(at) ? at : "";
    return `linear-gradient(rgba(148,157,176,.86),rgba(148,157,176,.86))${url ? `,url("${url}") center/cover` : ""},#1b1c20`;
  }
  let power = null, unplugged = 0; // the battery, once Steam has told
  listen(client()?.System, "RegisterForBatteryStateChanges", (b) => {
    const now = b && b.bHasBattery !== false && typeof b.flLevel === "number" ? { level: b.flLevel, charging: b.eACState === 2 || b.eACState === 3 } : null;
    clearTimeout(unplugged);
    if (now && !now.charging && power?.charging) { power = { ...now, charging: true }; unplugged = setTimeout(() => { power = now; ask?.tell(); }, status?.hold ?? 0); } // (see useSteadyBattery)
    else power = now;
    ask?.tell();
  });
  /** Date, time and battery at the top right, in the home's places and sizes; `u`: one PSP pixel. */
  function statusLine(box, u) {
    if (!status) return () => {};
    const line = el(doc, `position:absolute;top:${13 * u}px;right:${37 * u}px;transform:translateY(-50%);white-space:nowrap;line-height:1`), bat = el(doc, `position:absolute;top:${12 * u}px;left:calc(100% - ${30 * u}px);transform:translateY(-50%);filter:drop-shadow(${0.9 * u}px ${0.9 * u}px ${0.6 * u}px rgba(30,40,65,.75))`);
    line.className = "psp-xmb-clock"; bat.className = "psp-xmb-battery"; box.append(line, bat);
    let drawn = "";
    const fit = () => { // no wider than the console's letters
      line.style.fontSize = `${16.6 * u}px`;
      const wide = line.offsetWidth, want = 8.9 * u * line.textContent.length;
      if (wide > want) line.style.fontSize = `${16.6 * u * Math.max(0.4, want / wide)}px`;
    };
    const tell = () => attempt(() => {
      const text = status.clock(), now = power ? `${status.bars(power.level, power.charging)} ${power.charging}` : ""; // (the level alone changes nothing in the picture)
      if (line.textContent !== text) { line.textContent = text; fit(); }
      if (drawn !== now) { drawn = now; bat.innerHTML = power ? status.battery(power.level, power.charging, u) : ""; }
    });
    tell(); attempt(() => doc.fonts.ready.then(() => line.isConnected && fit()));
    return tell;
  }
  function question(tries = 90) {
    if (ask || bypass || !menuOpen()) return;
    if (!armable()) return disarm();
    const app = running(), menu = menuDocument();
    if (!menu?.documentElement) return tries > 0 ? look(tries - 1) : (disarm(), use()); // Steam's own menu stays
    if (armed && armed.menu !== menu) disarm();
    const opacity = armed ? armed.opacity : usual(menu); g[HELD]?.end();
    if (armed) { clearInterval(armed.watch); armed = null; }
    menu.documentElement.style.opacity = "0";
    const h = doc.documentElement.clientHeight || 800, w = doc.documentElement.clientWidth || 1280, u = Math.min(w / 480, h / 272) * 0.85;
    const box = el(doc, `position:fixed;inset:0;z-index:2147483200;background:${veiled(app)};color:#fff;font-family:${font || "inherit"};font-size:${13.5 * u}px;text-shadow:${0.9 * u}px ${0.9 * u}px ${1.2 * u}px rgba(30,40,65,.75);text-align:center;transition:background-color 150ms`);
    box.className = "psp-xmb-quit";
    const at = (y, css = "") => `position:absolute;left:0;right:0;top:calc(50% + ${(y - 136) * u}px);transform:translateY(-50%);${css}`;
    const rule = (y) => `<div style="position:absolute;left:calc(50% - ${156 * u}px);width:${311 * u}px;top:calc(50% + ${(y - 136) * u}px);height:${Math.max(1, 0.8 * u)}px;background:rgba(255,255,255,.9)"></div>`;
    box.innerHTML = `<style>${face}@keyframes pspXmbGlow{0%,100%{opacity:.03}50%{opacity:1}}.psp-xmb-choices>div{position:relative;z-index:0}.psp-xmb-choices>div[data-selected=true]::before{content:"";position:absolute;inset:0;z-index:-1;background:rgba(255,255,255,.2);box-shadow:inset 0 0 ${7 * u}px ${1.2 * u}px rgba(255,255,255,.62);animation:pspXmbGlow 1.2s linear -600ms infinite}</style>${rule(102)}${rule(168)}<div class="psp-xmb-text" style="${at(122)}">Do you want to quit the game?</div>
      <div class="psp-xmb-choices" style="${at(151, `display:flex;justify-content:center;gap:${27 * u}px;left:${-5.5 * u}px`)}">${["Yes", "No"].map((l) => `<div role="button" style="padding:0 ${5 * u}px;line-height:${14 * u}px">${l}</div>`).join("")}</div>
      <div class="psp-xmb-hints" style="${at(242, `display:flex;justify-content:center;gap:${14 * u}px;font-size:${12.5 * u}px`)}">${[["cross", "Enter"], ["circle", "Back"], ["triangle", "Steam Menu"]].map(([k, l]) => `<span role="button" data-k="${k}" style="display:inline-flex;align-items:center;gap:${3 * u}px">${glyph(k, 11 * u)}${l}</span>`).join("")}</div>`;
    const choices = [...box.querySelectorAll(".psp-xmb-choices > div")];
    const mark = (i) => { ask.sel = i; choices.forEach((c, k) => { c.dataset.selected = String(k === i); }); };
    const quit = () => {
      ask.quitting = true; box.style.background = "#000"; // black until the home is there
      box.querySelector(".psp-xmb-text").textContent = "Please wait..."; box.querySelector(".psp-xmb-choices").style.display = "none"; for (const c of box.querySelectorAll(".psp-xmb-hints,.psp-xmb-clock,.psp-xmb-battery")) c.style.display = "none";
      const id = attempt(() => app.GetGameID?.()) ?? attempt(() => app.gameid) ?? app.m_gameid ?? app.appid;
      attempt(() => client().Apps.TerminateApp(String(id), false));
      ask.give = setTimeout(closeMenu, 10_000); // the game does not want to go: back to it
    };
    const press = (b) => {
      if (!ask || ask.quitting) return;
      if (b === 1) (ask.sel === 0 ? quit : closeMenu)();
      else if (b === 2) closeMenu();
      else if (b === 4) endAsk(); // △: Steam's own menu, which is open underneath
      else if (b === 11) mark(0);
      else if (b === 12) mark(1);
    };
    const KEYS = { Enter: 1, Escape: 2, y: 4, ArrowLeft: 11, ArrowRight: 12 };
    const block = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const passes = (e) => e.detail?.button === 27 || e.detail?.button === 28; // the Steam and ⋯ buttons keep working
    const handlers = [
      ["vgp_onbuttondown", (e) => { if (passes(e)) return; block(e); if (!e.detail?.is_repeat) press(e.detail?.button); }],
      ["vgp_onbuttonup", (e) => { if (!passes(e)) block(e); }],
      ...["vgp_ondirection", "vgp_onok", "vgp_oncancel", "click"].map((n) => [n, block]),
      ["keydown", (e) => { if (KEYS[e.key]) { block(e); press(KEYS[e.key]); } }],
    ];
    ask = { el: box, menu, handlers, sel: 1, opacity, tell: () => {} };
    choices.forEach((c, i) => c.addEventListener("click", () => { if (ask && !ask.quitting) { mark(i); press(1); } }));
    box.querySelectorAll("[data-k]").forEach((c) => c.addEventListener("click", () => press({ cross: 1, circle: 2, triangle: 4 }[c.dataset.k])));
    for (const [n, f] of handlers) menu.defaultView.addEventListener(n, f, true);
    doc.body.appendChild(box); mark(1); ask.tell = statusLine(box, u);
    // if Steam is not drawing this window right now, the question could not be seen: then its own menu comes back
    ask.alive = setTimeout(() => endAsk(), 700);
    doc.defaultView.requestAnimationFrame(() => doc.defaultView?.requestAnimationFrame(() => { if (ask) clearTimeout(ask.alive); }));
    ask.watch = setInterval(() => { if (!menuOpen()) endAsk(true); else ask?.tell(); }, 300);
  }
  /** Steam's menus over a game: its own ones go without the black, and it is back once they are closed. */
  function beneath() {
    if (sideMenu()) { if (!ask && !(menuOpen() && armable())) use(); }
    else setTimeout(() => { if (sideMenu()) return; wanted = false; raise(); }, 400); // (by then Steam has told if one of its pages was opened)
  }
  function bind() {
    const s = store();
    if (s === bound?.store) return;
    unbind();
    if (!s) return;
    bound = { store: s, original: {}, own: {}, put: {} };
    for (const n of ["OpenMainMenu", "OpenSideMenu", "ToggleSideMenu", "CloseSideMenus"]) {
      const f = s[n];
      if (typeof f !== "function") continue;
      bound.original[n] = f; bound.own[n] = Object.prototype.hasOwnProperty.call(s, n);
      bound.put[n] = function (...a) { const r = f.apply(this, a); attempt(() => { if (menuOpen()) { lift(); question(); if (!ask && !armable()) g[HELD]?.end(); } else endAsk(true); }); attempt(beneath); return r; };
      attempt(() => { s[n] = bound.put[n]; });
    }
  }
  function unbind() {
    if (!bound) return;
    for (const n of Object.keys(bound.put)) attempt(() => { if (bound.store[n] !== bound.put[n]) return; if (bound.own[n]) bound.store[n] = bound.original[n]; else delete bound.store[n]; });
    bound = null;
  }

  // ───────────── life ─────────────
  /** Nothing left to do once the home is gone and no game runs. */
  function idle() { if (!mounted && !start && !ask && !veil && !back && !shade && (!running() || !chosen())) stop(); }
  const beat = setInterval(() => { if (!chosen()) { endAsk(); lift(); endStart(); lower(); unbind(); } else { bind(); arm(); if (wanted && frames?.on && Date.now() - frames.last > 1000 && !sideMenu()) wanted = false; raise(); if (shade && !running()) shade.give ??= setTimeout(lower, 8000); } if (armed && !armable()) disarm(true); idle(); }, 2000);
  function stop() {
    if (stopped) return;
    g.removeEventListener?.("themehub-game-return", returned);
    if (back) { clearTimeout(back.give); clearTimeout(back.soon); back.el.remove(); back = null; }
    // the game is over: its question goes together with Steam's menu, which must not be seen on its way out
    const going = ask?.quitting ? ask : veil;
    if (ask?.quitting && menuOpen()) attempt(() => (bound.original.CloseSideMenus ? native("CloseSideMenus") : g.DFL?.Navigation?.CloseSideMenus?.()));
    clearTimeout(seek); mounted = false; stopped = true; lower(); clearInterval(homing); clearTimeout(unplugged); notice?.disconnect(); if (frames) frames.on = false;
    for (const n of PRESSES) doc?.defaultView?.removeEventListener(n, pressed, true); endAsk(); lift(); disarm(true); start && endStart();
    if (going) keepHidden(going.menu, going.opacity, 1200);
    attempt(() => plainToasts?.()); clearInterval(beat); unbind(); regs.forEach((r) => attempt(() => r.unregister?.()));
    if (g[NAME] === shell) delete g[NAME];
  }
  const shell = {
    launching, stop,
    mount(d, f) { doc = d; font = f || ""; mounted = true; for (const n of PRESSES) d.defaultView?.addEventListener(n, pressed, true); bind();
      const k = keyboard(), r = attempt(() => k.Subscribe((on) => { if (on) use(); else setTimeout(() => { wanted = false; raise(); }, 400); })); if (r) regs.push({ unregister: () => (r.Unsubscribe ?? r.unregister)?.call(r) });
      if (left?.isConnected && !back) coverBack(left); homeThere(); if (g[HOMING] > Date.now()) homeward(false); },
    handOver() { if (!back) return null; const b = back; back = null; clearTimeout(b.give); clearTimeout(b.soon); return b.el; },
    unmount() { mounted = false; setTimeout(idle, 1500); }, // a starting game counts as running a moment later
    get button() { return psButton(); },
    setButton(v) { attempt(() => (v === "steam" ? localStorage.setItem(KEY, "steam") : localStorage.removeItem(KEY))); if (armable()) arm(); else disarm(); },
  };
  g[NAME] = shell;
  return shell;
}
