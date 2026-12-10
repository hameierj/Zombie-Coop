import { log } from './core/log.ts';   // first, so it catches errors from everything below
import Phaser from 'phaser';
import '@fontsource/lilita-one/400.css';
import '@fontsource/saira-condensed/800.css';
// canvas text doesn't trigger web-font loading, so ask for the damage-number font up front
document.fonts?.load?.('800 20px "Saira Condensed"').catch(() => {});
import './styles.css';
import { BattleScene, setFxLevel } from './game/BattleScene.ts';
import { graphics } from './core/prefs.ts';
import { game } from './core/state.ts';
import { TREE } from './core/tree.ts';
import { initUI } from './ui/ui.ts';
import { currentSoundtrack, music, pauseAudio, unlockAudio } from './audio/sfx.ts';
import { showTitle, titleUp } from './ui/title.ts';
import { overlayUp } from './ui/unlocks.ts';
import { coachUp, initTutorial } from './ui/tutorial.ts';
import { initTD } from './ui/td.ts';
import { run, TD } from './core/td/run.ts';
import { Room } from './core/td/net.ts';
import { coop } from './ui/coop.ts';

const app = document.getElementById('app')!;
const field = document.getElementById('field')!;
const AUTOSAVE_MS = 10_000;
/** Battlefield render resolution: at most 2 device pixels per CSS pixel (a 3× iPhone draws 2.25× fewer pixels, and the
 * art is soft-shaded so it looks the same), lowered automatically to 1.75 and then 1.5 if frames stay slow. */
const DPR_STEPS = [2, 1.75, 1.5, 1.25, 1];   // the last two only with FPS Stability on
let dprStep = 0;

// ---------- layout: wide vs tall, re-evaluated on every resize, rotation or fold ----------
function viewport() {
  const vv = window.visualViewport;
  return { w: vv?.width ?? window.innerWidth, h: vv?.height ?? window.innerHeight };
}
function applyLayout() {
  const { w, h } = viewport();
  const wide = w >= h * 1.15 && w >= 560;
  app.classList.toggle('wide', wide);
  app.classList.toggle('tall', !wide);
}
applyLayout();

// ---------- save ----------
game.load();   // no offline earnings: only active play counts
run.load();    // a tower defense run in progress resumes at the start of its wave

// ---------- Phaser ----------
// The display font must be loaded before Phaser renders any text with it.
await Promise.race([document.fonts.load('16px "Lilita One"'), new Promise((r) => setTimeout(r, 1500))]);
const scene = new BattleScene();
const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: field,
  backgroundColor: '#1b1d1a',
  scale: { mode: Phaser.Scale.NONE, width: 100, height: 100 },
  pixelArt: false,
  antialias: true,
  roundPixels: false,
  render: { powerPreference: 'low-power' },
  audio: { noAudio: true },
  banner: false,
  scene,
});
// the phone throwing away the battlefield's graphics (a common cause of a frozen or blank field) goes in the problem log
phaser.events.once(Phaser.Core.Events.READY, () => {
  const c = phaser.canvas;
  c?.addEventListener('webglcontextlost', () => log('error', 'WebGL context lost (graphics reset by the phone)'));
  c?.addEventListener('webglcontextrestored', () => log('warn', 'WebGL context restored'));
  // Safety net: an error thrown during a frame would stop Phaser from scheduling the next one, freezing the battle for
  // good. Log it and carry on instead.
  let logged = 0;
  const guard = (step: (t: number) => void) => (t: number) => {
    try { step(t); } catch (e) {
      if (logged++ < 5) log('error', `Battle frame error (recovered): ${e instanceof Error ? `${e.message}\n${(e.stack ?? '').split('\n').slice(0, 5).join('\n')}` : String(e)}`);
    }
  };
  // the loop starts right after this event (and again after the phone wakes it), so wrap whatever it's started with
  const raf = (phaser.loop as unknown as { raf?: { start: (cb: (t: number) => void, ...a: unknown[]) => void; callback?: (t: number) => void } }).raf;
  if (raf) {
    const start = raf.start.bind(raf);
    raf.start = (cb, ...a) => start(guard(cb), ...a);
    if (raf.callback) raf.callback = guard(raf.callback);
  }
});

// Touch self-heal. A touch whose page element is replaced mid-touch (the dock redraws several times a second at 4×)
// never reports its end: the event goes to the detached element and doesn't reach the window, where Phaser listens.
// Phaser then keeps that touch "down" forever, and with its touch slot taken every later tap on the battlefield is
// ignored (iOS gives every touch a new id, so it never matches again). Each new touch lists every finger really on the
// screen: any Phaser touch pointer not among them is let go before Phaser sees the new touch.
const healTouches = (e: TouchEvent) => {
  const live = new Set(Array.from(e.touches).map((t) => t.identifier));
  for (const ptr of phaser.input?.pointers.slice(1) ?? []) if (ptr.active && !live.has(ptr.identifier)) { ptr.active = false; ptr.isDown = false; ptr.primaryDown = false; ptr.buttons = 0; }
};
window.addEventListener('touchstart', healTouches, { capture: true, passive: true });

// The canvas is rendered at device-pixel resolution so it's crisp on Retina screens, then shown at CSS size.
function fitCanvas() {
  const r = field.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  const dpr = Math.min(DPR_STEPS[dprStep], window.devicePixelRatio || 1);
  if (scene.sys?.isActive()) scene.resizeField(r.width, r.height, dpr);
  else phaser.events.once(Phaser.Core.Events.READY, () => setTimeout(fitCanvas, 0));
}
new ResizeObserver(() => fitCanvas()).observe(field);
const onViewportChange = () => { applyLayout(); fitCanvas(); };
window.addEventListener('resize', onViewportChange);
window.visualViewport?.addEventListener('resize', onViewportChange);
screen.orientation?.addEventListener?.('change', onViewportChange);
phaser.events.once(Phaser.Core.Events.READY, () => setTimeout(fitCanvas, 0));

// ---------- UI ----------
initUI();
if (TD) initTD();
showTitle();
{ const sp = document.getElementById('splash'); if (sp) { sp.classList.add('gone'); window.setTimeout(() => sp.remove(), 400); } }   // the load-in splash hands over to the title
if (!TD) initTutorial();
// music follows the battle: the horde track from the WARNING until the horde ends
game.on((evt, data) => { if (evt === 'phase') music(data === 'intro' || data === 'horde' ? 'horde' : 'battle'); });

// ---------- play timer (top right): TOTAL time played on this save; counts only while the app is open and visible ----------
const runEl = document.getElementById('hud-run')!, totalEl = document.getElementById('hud-total')!;
let lastTick = performance.now();
const fmtTime = (sec: number) => {
  const t = Math.floor(sec), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
setInterval(() => {
  const now = performance.now();
  if (!document.hidden && !titleUp() && !overlayUp() && !coachUp()) { const d = Math.min(now - lastTick, 2000) / 1000; game.s.playSec = (game.s.playSec ?? 0) + d; game.s.runSec = (game.s.runSec ?? 0) + d; }   // a long gap = the app was asleep
  lastTick = now;
  runEl.textContent = fmtTime(game.s.runSec ?? 0);
  totalEl.textContent = fmtTime(game.s.playSec ?? 0);
}, 250);

// ---------- persistence & app lifecycle ----------
// iOS can kill a backgrounded web app without warning, so save on every hide, not just on unload.
setInterval(() => game.save(), AUTOSAVE_MS);
// Save right after anything you do (buying, hiring, releasing, a horde won or lost), not just every 10 s:
// iOS often skips the save on close, and an older save would undo recent purchases and hand their DNA back.
let saveSoon = 0;
const LOGGED = new Set(['horde-start', 'horde-won', 'horde-lost', 'prestige', 'unit-evolve', 'zombie-ult', 'release', 'reset', 'phase']);
game.on((evt, data) => {
  if (LOGGED.has(evt)) log('event', `${evt}${data !== undefined ? ` ${typeof data === 'object' ? JSON.stringify(data).slice(0, 80) : data}` : ''}`);
  if (evt === 'horde-won' || evt === 'horde-lost') { game.save(); return; }
  if (evt === 'change' && !saveSoon) saveSoon = window.setTimeout(() => { saveSoon = 0; game.save(); }, 400);
});
// Adaptive quality. Always: if the battlefield stays under 45 FPS for 4 s, draw it at a lower resolution (one step at a
// time, at most every 8 s); at 55+ FPS for 15 s, try a step back up.
// With FPS Stability on (Settings), the aim is the screen's own full rate (60, or 120 on ProMotion screens): effects and
// resolution step down together along LADDER whenever frames dip below ~92% of it for 3 s, and step back up after ~15 s
// of running at full rate, so it settles on the most detail the phone can hold at full speed.
/** The fixed presets: [effects level, resolution step]. */
const GFX_FIXED: Record<string, [number, number]> = { high: [0, 0], medium: [1, 2], low: [3, 4] };
const LADDER: [fx: number, dpr: number][] = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [3, 4]];
let rung = 0;

function applyRung(r: number) {
  rung = Math.max(0, Math.min(LADDER.length - 1, r));
  setFxLevel(LADDER[rung][0]);
  const want = LADDER[rung][1];
  if (want !== dprStep) { dprStep = want; fitCanvas(); }
}
{
  let last = performance.now(), acc = 0, frames = 0, slowFor = 0, fastFor = 0, changed = 0, lowLogged = 0, wasMode = '';
  let peak = 60;   // the screen's refresh rate, learned from the best seconds seen
  const loop = (now: number) => {
    const dt = now - last; last = now;
    if (dt < 250 && !document.hidden) { acc += dt; frames++; }
    if (acc >= 1000) {
      const fps = (frames * 1000) / acc; acc = 0; frames = 0;
      if (fps > peak * 1.15) peak = fps > 100 ? 120 : fps > 75 ? 90 : 60;
      const mode = graphics(), stable = mode === 'auto';
      if (mode !== wasMode) {   // picked in Settings (or first run): Auto starts from full detail; the fixed presets are set once
        wasMode = mode; slowFor = fastFor = 0; changed = now; rung = 0;
        if (stable) applyRung(0);
        else { setFxLevel(GFX_FIXED[mode][0]); dprStep = GFX_FIXED[mode][1]; fitCanvas(); }
      }
      const live = field.getBoundingClientRect().width > 2 && !document.querySelector('#app.menu-open');
      if (live && stable) {
        const target = peak * 0.92;
        slowFor = fps < target ? slowFor + 1 : 0;
        fastFor = fps >= peak * 0.95 ? fastFor + 1 : Math.max(0, fastFor - 3);   // a stray slow second only sets it back a little
        if (slowFor >= 3 && rung < LADDER.length - 1 && now - changed > 3000) { applyRung(rung + 1); changed = now; slowFor = 0; log('perf', `stability: ${fps.toFixed(0)}/${peak} fps → effects ${LADDER[rung][0]}, resolution ${DPR_STEPS[dprStep]}×`); }
        else if (fastFor >= 15 && rung > 0 && now - changed > 15000) { applyRung(rung - 1); changed = now; fastFor = 0; log('perf', `stability: back up to effects ${LADDER[rung][0]}, resolution ${DPR_STEPS[dprStep]}×`); }
      } else if (live && mode === 'high') {   // High keeps the old safety net: resolution only, and only below 45 FPS
        slowFor = fps < 45 ? slowFor + 1 : 0;
        fastFor = fps >= 55 ? fastFor + 1 : 0;
        if (slowFor >= 4 && dprStep < 2 && now - changed > 8000) { dprStep++; changed = now; slowFor = 0; fitCanvas(); log('perf', `slow (${fps.toFixed(0)} fps): resolution down to ${DPR_STEPS[dprStep]}×`); }
        else if (fastFor >= 15 && dprStep > 0 && now - changed > 15000) { dprStep--; changed = now; fastFor = 0; fitCanvas(); log('perf', `resolution back up to ${DPR_STEPS[dprStep]}×`); }
      }
      if (live && fps < 25 && now - lowLogged > 20000) { lowLogged = now; log('perf', `low frame rate: ${fps.toFixed(0)} fps`); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// When the app is hidden the game simply pauses (no offline earnings); save so nothing is lost.
document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
window.addEventListener('blur', () => game.save());
window.addEventListener('pagehide', () => game.save());

// Block pinch/double-tap zoom on iOS (Safari ignores user-scalable=no).
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
// …and a second tap within 300 ms on the cards/tips/title is swallowed (belt and braces for older iOS versions)
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd < 300 && (e.target as Element)?.closest?.('#unlock, #coach, #title')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });

// Debug handle for testing in the console.
(window as unknown as { zgame: typeof game }).zgame = game;
(window as unknown as { zscene: BattleScene }).zscene = scene;
(window as unknown as { ztd: typeof run }).ztd = run;
(window as unknown as { zRoom: typeof Room }).zRoom = Room;
(window as unknown as { zcoop: typeof coop }).zcoop = coop;
(window as unknown as { zsound: () => string }).zsound = currentSoundtrack;
(window as unknown as { __TREE: string[] }).__TREE = TREE.map((n) => n.id);


// Offline support for the installed (Add to Home Screen) app. Fails quietly where service workers aren't allowed.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* not available here */ });
}

// Audio can only start after a tap or key press (required by iOS and other browsers).
document.addEventListener('pointerdown', unlockAudio, { passive: true });
document.addEventListener('touchend', unlockAudio, { passive: true });   // iOS counts touchend as the gesture that may start audio
document.addEventListener('click', unlockAudio);
document.addEventListener('keydown', unlockAudio);
document.addEventListener('visibilitychange', () => pauseAudio(document.hidden));

// ---------- updates ----------
// A tab left open keeps running the version it loaded. When the game comes back on screen (switching back from another
// app, the moment it's least disruptive), it checks for a newer version and, if there is one, saves and reloads.
const myBuild = [...document.scripts].map((s) => s.src.split('/').pop() ?? '').find((s) => /^index-.*\.js$/.test(s));
let lastCheck = Date.now();
async function newerBuild() {
  try {
    const html = await (await fetch(`./index.html?v=${Date.now()}`, { cache: 'no-store' })).text();
    const live = html.match(/index-[\w-]+\.js/)?.[0];
    return !!live && !!myBuild && live !== myBuild;
  } catch { return false; }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !myBuild || Date.now() - lastCheck < 60_000) return;
  lastCheck = Date.now();
  if (await newerBuild() && !document.hidden) { log('info', `new version found (was ${myBuild}); reloading`); game.save(); location.reload(); }
});
