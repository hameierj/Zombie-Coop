// Tower defense interface: the HUD (cash, lives, wave), the dock under the battlefield (Start wave, speed, the soldier
// shop, and a selected soldier's three upgrade paths), the difficulty menu and the end-of-run cards.
// Flow: drag a soldier (or hero) card onto the map to place it; that's the only way to place. Tap a soldier to upgrade it.
// The main menu leads to solo play or co-op (host a room, join with a code, rejoin after a drop; see coop.ts).
import type { ClassId } from '../core/model.ts';
import { game } from '../core/state.ts';
import { run, SPEEDS, TARGETING, AUTO_BONUS, type Placed, type Targeting , FRONT_RANGE , TOWER_SLOT, towerSlots , TOWER_RANGE } from '../core/td/run.ts';
import { ZTYPES, CAMO, REGROW, rbe, CATEGORIES, DIFFS, DIFF_BOUNTY, MAPS, SOLDIERS, unlockXp, diffDef, modeDef, modesFor, soldierDef, type DiffId, type MapId, type ModeId } from '../core/td/data.ts';
import { baseStats, canUpgrade, dps, price, type Stats } from '../core/td/rules.ts';
import { armedIcon, iconUrl, zombieIcon } from '../game/art.ts';
import { mapPreview, zonePreview } from '../game/mapart.ts';
import { mazeDef, isSpot, TIERS } from '../core/td/maze.ts';
import type { Mods, GadgetId } from '../core/td/data.ts';
import { GADGETS as GADGET_DEFS, gadgetDef } from '../core/td/data.ts';
import { titleUp } from './title.ts';
import * as sfx from '../audio/sfx.ts';
import { log } from '../core/log.ts';
import { coop, myName, setMyName } from './coop.ts';
import { friends } from '../core/td/friends.ts';
import { HEROES as HERO_DEFS, heroDef, heroXpFor, abilityOpen, abilityName, abilityIcon, HERO_MAX, type HeroId } from '../core/td/heroes.ts';
import { winKey, xpForLevel } from '../core/td/run.ts';
import { KNOWLEDGE, CAMP, UNIT_CHAINS, KNOW_UNITS, RESPEC_BOUNTY, knowOpen, type KnowCat } from '../core/td/knowledge.ts';
import { PLAYER_COLORS } from '../core/td/run.ts';
import { REJOIN_MS } from '../core/td/net.ts';
import { graphics, setGraphics, showFps, setShowFps, type Graphics } from '../core/prefs.ts';
import { fpsMeter } from './ui.ts';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const money = (n: number) => `$${Math.floor(n).toLocaleString('en-US')}`;
type Scene = { tdPend: { cls: ClassId; range: number } | null; tdGhostClient(x: number, y: number, touch: boolean): void; tdGhostDrop(): number; tdGhostClear(): void; tdRallied(owner: string): number; tdSel: number; tdGsel: number; tdPlacing: boolean; tdStartWave(): void; tdInfo(): { phase: string; n: number; left: number }; tdBoss(): { name: string; frac: number; tint: number } | null };
const scene = () => (window as unknown as { zscene?: Scene }).zscene;
const TARGET_NAME: Record<Targeting, string> = { first: 'First', last: 'Last', strong: 'Strong', close: 'Close', 'all-first': 'All · First', 'all-last': 'All · Last', 'all-strong': 'All · Strong', 'all-close': 'All · Close' };
const TARGET_DESC: Record<Targeting, string> = { first: 'The one furthest along the road', last: 'The one furthest back', strong: 'The one with the most health', close: 'The one nearest this soldier',
  'all-first': 'Spreads its effect: the furthest along without it', 'all-last': 'Spreads its effect: the furthest back without it', 'all-strong': 'Spreads its effect: the healthiest without it', 'all-close': 'Spreads its effect: the nearest without it' };
/** What's boosting a soldier, as chips: each aura (source, what it gives; the ones beaten by a stronger aura of the same
 * kind are greyed), Rally, the front column and Knowledge. */
function boostsHtml(u: Placed) {
  const bz = run.boostsOf(u), out: string[] = [];
  const who = (o: Placed) => (o.id === u.id ? `Own aura · ${run.auraName(o)}` : o.hero ? heroDef(o.hero).name : `${name(o.cls)} · ${run.auraName(o)}`);
  for (const a of bz.auras) {
    const parts: string[] = [];
    if (a.rate > 1) parts.push(`<span class="${a.rate >= bz.best.rate ? '' : 'beat'}">+${Math.round((a.rate - 1) * 100)}% fire rate</span>`);
    if (a.range > 0) parts.push(`<span class="${a.range >= bz.best.range ? '' : 'beat'}">+${Math.round(a.range * 100)} range</span>`);
    if (a.dmg > 0) parts.push(`<span class="${a.dmg >= bz.best.dmg ? '' : 'beat'}">+${+a.dmg.toFixed(1)} damage</span>`);
    out.push(`<i class="bz-aura">📣 ${esc(who(a.src))}: ${parts.join(', ')}</i>`);
  }
  const rally = !u.hero ? scene()?.tdRallied(u.owner) ?? 0 : 0;
  if (rally > 0) out.push(`<i class="bz-rally">🎖️ Rally: +50% fire rate (${Math.ceil(rally)}s)</i>`);
  if (bz.front) out.push(`<i>🧱 Front row: +${Math.round(FRONT_RANGE * 100)} range</i>`);
  if (bz.tower) out.push(`<i>🗼 Watch Tower: covers the road around the tower, +${Math.round(TOWER_RANGE * 100)} range</i>`);
  if (bz.know && !run.coop && run.knowOn) out.push(`<i>📘 Knowledge perks</i>`);
  if (!out.length) return '';
  const beaten = out.some((x) => x.includes('class="beat"'));
  return `<div class="bz">${out.join('')}${beaten ? '<i class="bz-note">Crossed out: a stronger aura of the same kind wins (they don\'t stack)</i>' : ''}</div>`;
}
/** The targeting picker is open in the soldier panel. */
let targetPick = false;

/** The selected rooftop slot (-1: none) and the soldier picked in the shop before a slot (null: none). */
let sel = -1;
let pending: ClassId | null = null;
/** A gadget picked in the Gadgets tab, waiting for a tap on the road; and the gadget selected on the road. */
let gPending: GadgetId | null = null;
/** A hero picked in the Heroes tab, waiting for a rooftop slot. */
let hPending: HeroId | null = null;
let gsel = -1;
let dockSig = '';
let abSig = '';
/** A finger is down on the dock (or just lifted, waiting for its click): don't redraw it under the finger. */
let pressing = false, pressUntil = 0, pressAt = 0, fingers = 0, fingerAt = 0;
/** Hold the dock and the ability bar still: a mouse button or a finger is down (see init). */
const held = () => (pressing && performance.now() - pressAt < 2000) || (fingers > 0 && performance.now() - fingerAt < 10000) || performance.now() < pressUntil;
/** The dock's scrolling lists (their scroll position survives a redraw). */
const SCROLLERS = '.td-shop, .td-paths, .hp-body, .tp-menu, .td-soon, .bz';
let menuUp = false;
/** Which menu is open (so co-op updates can redraw the lobby or the players list). */
let menuKind = '';
/** A short message in the dock (e.g. tapping someone else's section). */
let flash = { text: '', until: 0 };
const flashNote = (text: string, ms = 2600) => { flash = { text, until: performance.now() + ms }; };
const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.floor(n)));
/** The dock's tab: soldiers to place, street gadgets, or heroes. */
type DockTab = 'soldiers' | 'gadgets' | 'heroes';
let dockTab: DockTab = 'soldiers';

export function initTD() {
  document.body.classList.add('td');
  const hud = $('#hud');
  const h = document.createElement('div');
  h.id = 'tdhud';
  h.innerHTML = `<span class="th-cash" title="Cash"><b id="th-cash">$0</b></span><span class="th-lives" title="Lives"><i>♥</i><b id="th-lives">0</b></span><span class="th-wave" title="Wave"><i>WAVE</i><b id="th-wave">1</b></span>
    <button class="th-menu" data-td="menu" aria-label="Run menu">☰</button><button class="th-set" data-td="settings" aria-label="Settings">⚙</button>`;
  hud.prepend(h);
  const dock = document.createElement('div');
  dock.id = 'tddock';
  $('#app').appendChild(dock);
  const hub = document.createElement('div');
  hub.id = 'tdhub'; hub.hidden = true;
  document.body.appendChild(hub);
  // the boss's health: a long bar across the top of the battlefield while a boss is on the road
  const bossBar = document.createElement('div');
  bossBar.id = 'tdboss'; bossBar.hidden = true;
  bossBar.innerHTML = '<b class="tb-name"></b><div class="tb-bar"><i></i></div><span class="tb-pct"></span>';
  document.getElementById('field')?.appendChild(bossBar);
  const abil = document.createElement('div');
  abil.id = 'tdabil'; abil.hidden = true;
  document.body.appendChild(abil);
  const modal = document.createElement('div');
  modal.id = 'tdmodal'; modal.hidden = true;
  document.body.appendChild(modal);
  document.addEventListener('click', onClick);
  document.addEventListener('dragstart', (e) => { if ((e.target as Element).closest?.('#tddock')) e.preventDefault(); });
  // drag a soldier (or hero) card out of the dock: it follows the finger over the field and drops where it's let go
  let drag: { td: string; arg: string; x: number; y: number; id: number; out: boolean } | null = null;
  document.addEventListener('pointerdown', (e) => {
    const card = (e.target as Element).closest?.('#tddock [data-td="card"], #tddock [data-td="hcard"]') as HTMLElement | null;
    if (card && !(card as HTMLButtonElement).disabled && run.s) drag = { td: card.dataset.td!, arg: card.dataset.arg!, x: e.clientX, y: e.clientY, id: e.pointerId, out: false };
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dock = $('#tddock').getBoundingClientRect(), inside = e.clientX >= dock.left && e.clientX <= dock.right && e.clientY >= dock.top && e.clientY <= dock.bottom;
    if (!drag.out && !inside && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 12) {
      drag.out = true;
      if (drag.td === 'card') { pending = drag.arg as ClassId; hPending = null; } else { hPending = drag.arg as HeroId; pending = null; }
      sel = -1; gPending = null; tick();
    }
    if (drag.out) scene()?.tdGhostClient(e.clientX, e.clientY, e.pointerType !== 'mouse');
  }, { passive: true });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.out) return;   // a plain tap on the card: the click picks it as before
    swallowClick = performance.now() + 500;
    const sc = scene(); if (!sc) return;
    if (e.type === 'pointercancel') { sc.tdGhostClear(); pending = null; hPending = null; dockSig = ''; tick(); return; }
    sc.tdGhostClient(e.clientX, e.clientY, e.pointerType !== 'mouse');
    const slot = sc.tdGhostDrop();
    if (slot >= 0) tapSlot(slot); else { pending = null; hPending = null; dockSig = ''; tick(); }
  };
  document.addEventListener('pointerup', endDrag, { passive: true });
  document.addEventListener('pointercancel', endDrag, { passive: true });
  // Hold the dock still while a finger is on it: redrawing it mid-tap (cash and zombie counts change many times a second
  // at 2–4× speed) swapped the button out from under the finger, and the browser then dropped the tap.
  // Mouse: the button held down. Touch: any finger on the screen at all (counted from the touch events' own list of
  // fingers, which also covers a finger scrolling a list). Replacing the element under a finger loses that finger's
  // touchend, so nothing is redrawn until every finger is up. Both let go by themselves in case an end never arrives.
  const hold = (e: Event) => { if ((e as PointerEvent).pointerType === 'mouse' && (e.target as Element).closest?.('#tddock, #tdhud, #tdabil')) { pressing = true; pressAt = performance.now(); pressUntil = 0; } };
  // the short wait after the last finger lifts (for its click to arrive) is only for touches that began on the panels
  let onPanel = false;
  const fingersNow = (e: TouchEvent) => {
    if (e.type === 'touchstart') { if (e.touches.length === 1) onPanel = false; if ((e.target as Element).closest?.('#tddock, #tdhud, #tdabil')) onPanel = true; }
    const was = fingers; fingers = e.touches.length; fingerAt = performance.now();
    if (was && !fingers) { if (onPanel) pressUntil = Math.max(pressUntil, performance.now() + 350); onPanel = false; }
  };
  window.addEventListener('touchstart', fingersNow, { capture: true, passive: true });
  window.addEventListener('touchend', fingersNow, { capture: true, passive: true });
  window.addEventListener('touchcancel', fingersNow, { capture: true, passive: true });
  const release = () => { if (pressing) { pressing = false; pressUntil = performance.now() + 350; } };
  document.addEventListener('pointerdown', hold, { passive: true, capture: true });
  document.addEventListener('pointerup', release, { passive: true, capture: true });
  document.addEventListener('pointercancel', release, { passive: true, capture: true });
  // a list that is still scrolling (a flick keeps going after the finger lifts) isn't redrawn until it settles
  document.addEventListener('scroll', (e) => { if ((e.target as Element).closest?.('#tddock')) pressUntil = Math.max(pressUntil, performance.now() + 300); }, { passive: true, capture: true });
  game.on((evt, data) => { if (evt === 'td-slot') { gPending = null; gsel = -1; tapSlot(data as number); } else if (evt === 'td-road') tapRoad(data as { p: number; l: number; path?: number }); });
  coop.init();
  friends.onChange(() => { hubSig = ''; if (menuUp && menuKind === 'friends') showFriends(); });
  window.setTimeout(() => { void friends.sync(myName(), run.level); }, 1500);
  coop.onChange(() => {
    if (!coop.inRoom && !run.s) { if (menuKind === 'lobby' || menuKind === 'players') closeMenu(); renderHub(); return; }   // left, kicked or turned away: back to the hub (with the reason)
    if (menuUp && menuKind === 'lobby') showLobby(); else if (menuUp && menuKind === 'players') showPlayers(); else if (menuUp && menuKind === 'main') showMain();
  });
  document.addEventListener('change', (e) => { const el = e.target as HTMLInputElement; if (el.id === 'td-name') setMyName(el.value.trim() || 'Player'); });
  run.on((evt) => {
    if (evt === 'start') closeMenu();
    if (evt === 'lost') window.setTimeout(showLost, 2400);
    if (evt === 'won') window.setTimeout(showWon, 1600);
    if (evt === 'sell' || evt === 'start' || evt === 'quit') { sel = -1; pending = null; targetPick = false; } if (evt === 'start' || evt === 'quit') { gPending = null; gsel = -1; }
    dockSig = '';
  });
  window.setInterval(tick, 150);
  // the jukebox: every song is yours from the start in this mode
  game.s.tracks = [...new Set([...(game.s.tracks ?? []), ...sfx.SOUNDTRACKS.map((t) => t.id).filter((id) => id !== 'classic')])];
  sfx.setSoundtrack(sfx.savedSoundtrack(), false);
}

// ---------- taps ----------
/** A tap on the street: place the picked gadget there, or select (or let go of) a gadget. */
function tapRoad(r: { p: number; l: number; path?: number }) {
  if (!run.active || menuUp) return;
  targetPick = false;
  // a tap on a Watch Tower: its slots work like rooftop slots (place what's picked, or select who stands there)
  const tower = run.gadgets.find((g) => g.kind === 'tower' && Math.abs(g.p - r.p) < 0.06 && Math.abs(g.l - r.l) < 0.4);
  if (tower && !gPending) {
    const [a, b] = towerSlots(tower.id), slot = r.l < tower.l ? a : b, other = slot === a ? b : a;
    const pick = (pending || hPending || (sel >= 0 && !run.soldierAt(sel))) && run.soldierAt(slot) && !run.soldierAt(other) ? other : slot;
    if (pending || hPending || run.soldierAt(pick) || run.soldierAt(slot)) { gsel = -1; tapSlot(run.soldierAt(pick) || pending || hPending ? pick : slot); return; }
    gsel = gsel === tower.id ? -1 : tower.id; sel = -1; dockTab = 'gadgets'; sfx.click(); dockSig = ''; tick(); return;
  }
  sel = -1; pending = null; targetPick = false;
  if (gPending) {
    const k = gPending;
    if (run.gadgetCount(k) >= gadgetDef(k).max) { flashNote(`You can have ${gadgetDef(k).max} ${gadgetDef(k).name}${gadgetDef(k).max === 1 ? '' : 's'} out at once`); sfx.denied(); }
    else if (!run.canAfford(run.gadgetCost(k))) { flashNote('Not enough cash'); sfx.denied(); }
    else { run.placeGadget(k, r.p, r.l, run.me, r.path ?? 0); sfx.buy(); if (!run.canAfford(run.gadgetCost(k)) || run.gadgetCount(k) + 1 >= gadgetDef(k).max) gPending = null; }
  } else {
    let best = -1, bd = Infinity;
    for (const g of run.gadgets) { const d = gadgetDef(g.kind), v = ((g.p - r.p) / Math.max(0.05, d.rp)) ** 2 + ((g.l - r.l) / Math.max(0.35, d.rl)) ** 2; if (v < bd && v <= 1.6) { bd = v; best = g.id; } }
    gsel = best === gsel ? -1 : best;
    if (gsel >= 0) { dockTab = 'gadgets'; sfx.click(); }
  }
  dockSig = ''; tick();
}
function tapSlot(i: number) {
  if (!run.active || menuUp) return;
  targetPick = false;
  if (i < 0) { sel = -1; pending = null; hPending = null; }
  else if (run.soldierAt(i)) { sel = sel === i ? -1 : i; pending = null; hPending = null; sfx.click(); }
  // a placement that can't happen says why and lets go of the picked soldier: staying in "place" mode turned every
  // later tap on the map into another try, so soldiers on the field couldn't be selected or upgraded
  else if (!pending && !hPending) { sel = -1; }   // a tap on empty ground closes the panel (placing is drag only)
  else if (isSpot(i) && !run.spotOk(i)) { flash = { text: 'Too close to the road or another soldier', until: performance.now() + 1500 }; sel = -1; pending = null; hPending = null; sfx.denied(); }
  else if (!run.canBuildAt(i)) { const o = run.slotOwner(i); flash = { text: o ? `That's ${o.name}'s ${isSpot(i) ? 'zone' : 'section of the roof'}` : 'Nobody can build there', until: performance.now() + 1800 }; sel = -1; pending = null; hPending = null; sfx.denied(); }
  else if (hPending) { const u = run.placeHero(hPending, i); if (u || run.mirror) { sfx.buy(); sel = i; } else { sfx.denied(); sel = -1; } hPending = null; }
  else if (pending) { const u = run.place(pending, i); if (u || run.mirror) { sfx.buy(); sel = i; } else { sfx.denied(); sel = -1; } pending = null; }
  dockSig = '';
  tick();
}
/** After a card was dragged onto the field, the click that follows the release isn't a tap on the card. */
let swallowClick = 0;
function onClick(e: Event) {
  if (performance.now() < swallowClick && (e.target as Element).closest?.('#tddock')) { swallowClick = 0; return; }
  pressUntil = 0;   // the click arrived: the dock can show its result right away
  const el = (e.target as Element).closest<HTMLElement>('[data-td]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const a = el.dataset.td!, arg = el.dataset.arg ?? '';
  log('tap', `td ${a} ${arg}`);
  const u = sel >= 0 ? run.soldierAt(sel) : undefined;
  switch (a) {
    case 'go': scene()?.tdStartWave(); sfx.click(); break;
    case 'speed': run.speed = SPEEDS[(Math.max(0, SPEEDS.indexOf(run.speed)) + 1) % SPEEDS.length]; sfx.click(); break;
    case 'auto': run.autoWave = !run.autoWave; sfx.click(); break;
    case 'tab': dockTab = arg as DockTab; sel = -1; pending = null; gPending = null; hPending = null; gsel = -1; sfx.click(); break;
    case 'gcard': { const k = arg as GadgetId; if (!run.gadgetOk(k)) { sfx.denied(); break; } gPending = gPending === k ? null : k; sel = -1; pending = null; gsel = -1; sfx.click(); break; }
    case 'gsell': if (gsel >= 0) { run.sellGadget(gsel); gsel = -1; sfx.buy(); } break;
    case 'gclose': gsel = -1; gPending = null; sfx.click(); break;
    case 'card': {
      const cls = arg as ClassId;
      if (soldierDef(cls).soon) { sfx.denied(); break; }
      // placing is drag only: a tap on the card just says so
      pending = null; hPending = null; sel = -1; flashNote(`Drag the ${name(cls)} onto the map to place it`); sfx.click();
      break;
    }
    case 'up': if (u && run.upgrade(u.id, Number(arg))) sfx.buy(); else sfx.denied(); break;
    case 'target': targetPick = !targetPick; sfx.click(); break;
    case 'target-set': if (u) { run.setTarget(u.id, arg as Targeting); sfx.click(); } targetPick = false; break;
    case 'sell': if (u) { run.sell(u.id); sfx.buy(); } break;
    case 'close': sel = -1; pending = null; targetPick = false; sfx.click(); break;
    case 'menu': showRunMenu(); break;
    case 'solo': pick = { for: 'solo', map: pickedMap, diff: 'medium' }; showMapPick(); break;
    case 'pick-tier': mapTier = arg; sfx.click(); showMapPick(); break;
    case 'maps-tier': mapTier = arg; sfx.click(); showMaps(); break;
    case 'pick-map': pick.map = arg as MapId; pickedMap = pick.map; sfx.click(); showDiffPick(); break;
    case 'pick-diff': pick.diff = arg as DiffId; sfx.click(); showModePick(); break;
    case 'pick-back': if (arg === 'map') showMapPick(); else if (arg === 'diff') showDiffPick(); else if (pick.for === 'lobby') showLobby(); else renderHub(), closeMenu(); break;
    case 'pick-mode': {
      const mode = arg as ModeId, diff = modeDef(mode).sandbox ? pick.diff : pick.diff;
      if (pick.for === 'lobby') { coop.setLobby({ map: pick.map, diff, mode }); showLobby(); break; }
      closeMenu(); run.start(diff, pick.map, undefined, undefined, mode); sfx.startSting(); break;
    }
    case 'lobby-space': coop.setLobby({ space: arg as 'zones' | 'shared' }); sfx.click(); showLobby(); break;
    case 'lobby-pick': pick = { for: 'lobby', map: coop.lobby.map, diff: coop.lobby.diff }; showMapPick(); break;
    case 'main': closeMenu(); renderHub(); break;
    case 'coop-menu': showCoopMenu(); break;
    case 'roster': showRoster(); break;
    case 'heroes': showHeroes(); break;
    case 'hero-info': showHeroes(arg as HeroId); break;
    case 'zombies': showZombies(); break;
    case 'gadgets': showSoonCard('Gadgets', [...GADGET_DEFS.map((d): [string, string, string] => [d.icon, `${d.name} · ${run.level >= d.level ? '✅' : `🔒 level ${d.level}`}`, d.desc]), ...[] as [string, string, string][]], 'In a game, open the Gadgets tab, pick one and tap the road. Each player can have a few of each out at once.'); break;
    case 'records': showRecords(); break;
    case 'jukebox': jukeFrom = 'main'; showJukebox(); break;
    case 'help': showHelp(); break;
    case 'name': showName(); break;
    case 'maps': showMaps(); break;
    case 'host': menuKind = 'busy'; openMenu('<h2>Opening a room…</h2>'); coop.host().then(showLobby).catch((e: Error) => { coop.notice = e.message; showMain(); }); break;
    case 'join-open': showJoin(); break;
    case 'join': { const code = ($('#td-code') as HTMLInputElement | null)?.value.trim().toUpperCase() ?? ''; if (!/^[A-Z]{4}$/.test(code)) { coop.notice = 'Room codes are 4 letters.'; showJoin(); break; }
      menuKind = 'busy'; openMenu('<h2>Joining…</h2>'); coop.join(code).then(() => { if (coop.inRoom && !run.s) showLobby(); }).catch((e: Error) => { coop.notice = e.message; showMain(); }); break; }
    case 'rejoin': menuKind = 'busy'; openMenu(`<h2>Rejoining ${esc(arg)}…</h2>`); coop.join(arg).then(() => { if (coop.inRoom && !run.s) showLobby(); }).catch((e: Error) => { coop.notice = e.message; showMain(); }); break;
    case 'begin': coop.begin(); sfx.startSting(); break;
    case 'leave': closeMenu(); coop.leave(); showMain(); break;
    case 'players': showPlayers(); break;
    case 'gift': { const [to, amt] = arg.split(':'); const n = amt.endsWith('%') ? run.myCash * Number(amt.slice(0, -1)) / 100 : Number(amt); coop.gift(run.me, to, Math.floor(n)); sfx.buy(); window.setTimeout(showPlayers, 300); break; }
    case 'vote': { const [kind, target] = arg.split(':'); coop.vote(kind as 'kick' | 'split', target); sfx.click(); break; }
    case 'song': sfx.setSoundtrack(arg as sfx.SoundtrackId); if (!sfx.soundPrefs().music) sfx.setMusic(true); sfx.click(); if (menuReopen) menuReopen(); break;
    case 'settings': showSettings(); break;
    case 'hcard': { const h = arg as HeroId; if (!run.heroOk(h)) { sfx.denied(); break; } hPending = null; pending = null; gPending = null; sel = -1; flashNote(`Drag ${heroDef(h).name} onto the map to place them`); sfx.click(); break; }
    case 'hpath': { const [id, path] = arg.split(':'); run.heroPath(Number(id), path as 'heaven' | 'hell'); sfx.allocate(); break; }
    case 'ability': { const [id, k] = arg.split(':'); if (run.useAbility(Number(id), Number(k) as 0 | 1)) sfx.allocate(); else sfx.denied(); break; }
    case 'hsell': if (confirm('Sell your hero? Their level is lost.')) { run.sell(Number(arg)); sel = -1; sfx.buy(); } break;
    case 'friends': friendMsg = ''; showFriends(); void friends.sync(myName(), run.level, true); break;
    case 'f-add': { const v = ($('#f-code') as HTMLInputElement | null)?.value ?? ''; friendMsg = 'Sending…'; showFriends(); void friends.add(v).then((m) => { friendMsg = m; showFriends(); }); break; }
    case 'f-accept': void friends.answer(arg, true); sfx.buy(); break;
    case 'f-decline': void friends.answer(arg, false); sfx.click(); break;
    case 'f-remove': if (confirm('Remove this friend?')) void friends.remove(arg); break;
    case 'f-cancel': void friends.remove(arg); sfx.click(); break;
    case 'f-invite': if (coop.room) { friends.invite(arg, coop.room.code); friendMsg = 'Invite sent.'; sfx.click(); showFriends(); } break;
    case 'f-copy': try { void navigator.clipboard.writeText(friends.code); friendMsg = 'Code copied.'; } catch { friendMsg = friends.code; } showFriends(); break;
    case 'f-dismiss': friends.dismiss(arg); break;
    case 'f-join': { const [code, from] = arg.split(':'); friends.dismiss(from); menuKind = 'busy'; openMenu(`<h2>Joining ${esc(code)}…</h2>`); coop.join(code).then(() => { if (coop.inRoom && !run.s) showLobby(); }).catch((e: Error) => { coop.notice = e.message; showMain(); }); break; }
    case 'set-back': if (run.s) closeMenu(); else { closeMenu(); renderHub(); } break;
    case 'juke-open': jukeFrom = menuKind === 'settings' ? 'settings' : menuKind === 'run' ? 'run' : 'main'; showJukebox(); break;
    case 'juke-back': if (jukeFrom === 'settings') showSettings(); else if (jukeFrom === 'run' && run.s) showRunMenu(); else { closeMenu(); renderHub(); } break;
    case 'next-song': sfx.nextSong(); if (!sfx.soundPrefs().music) sfx.setMusic(true); sfx.click(); window.setTimeout(() => menuReopen?.(), 50); break;
    case 'pl-add': { const pl = sfx.playlist(), id = arg as sfx.SoundtrackId; sfx.setPlaylist(pl.ids.includes(id) ? pl.ids.filter((x) => x !== id) : [...pl.ids, id]); sfx.click(); showJukebox(); break; }
    case 'pl-up': case 'pl-down': { const ids = sfx.playlist().ids, i = ids.indexOf(arg as sfx.SoundtrackId), j = i + (a === 'pl-up' ? -1 : 1);
      if (i >= 0 && j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; sfx.setPlaylist(ids); } sfx.click(); showJukebox(); break; }
    case 'pl-all': sfx.setPlaylist(sfx.SOUNDTRACKS.map((t) => t.id)); sfx.click(); showJukebox(); break;
    case 'pl-clear': sfx.setPlaylist([]); sfx.click(); showJukebox(); break;
    case 'pl-shuffle': { const pl = sfx.playlist(); sfx.setPlaylist(pl.ids, !pl.shuffle); sfx.click(); showJukebox(); break; }
    case 'gfx': setGraphics(arg as Graphics); sfx.click(); showSettings(); break;
    case 'fps': setShowFps(!showFps()); fpsMeter(); sfx.click(); showSettings(); break;
    case 'set-name': { const v = ($('#td-name') as HTMLInputElement | null)?.value.trim(); if (v) { setMyName(v); sfx.buy(); } showSettings(); break; }
    case 'erase': if (confirm('Erase all your Zombie Co-op progress (level, XP, soldier unlocks, knowledge, medals, records)? This can\'t be undone.')) {
      try { localStorage.removeItem('zombie-coop-td-run'); localStorage.removeItem('zombie-coop-td-profile'); } catch { /* storage blocked */ }
      if (coop.inRoom) coop.leave(); location.reload(); } break;
    case 'info': infoTier = null; showInfo(arg as ClassId); break;
    case 'tier': { const [c, p, k] = arg.split(':'); infoTier = [Number(p), Number(k)]; showInfo(c as ClassId); break; }
    case 'unlock': { const [c, p, k] = arg.split(':'); if (run.unlockTier(c as ClassId, Number(p), Number(k))) sfx.allocate(); else sfx.denied(); showInfo(c as ClassId); break; }
    case 'unlock-here': { const [c, p, k] = arg.split(':'); if (run.unlockTier(c as ClassId, Number(p), Number(k))) { sfx.allocate(); flashNote(`⭐ ${name(c as ClassId)}: ${soldierDef(c as ClassId).paths![Number(p)].tiers[Number(k)].name} unlocked`); } else sfx.denied(); break; }
    case 'rtab': rosterTab = arg; showRoster(); break;
    case 'know': showKnowledge(); break;
    case 'know-cat': knowCat = arg as KnowCat; knowSel = ''; showKnowCat(); break;
    case 'know-node': { if (knowSel === arg && run.buyKnow(arg)) sfx.allocate(); knowSel = arg; showKnowCat(); break; }
    case 'know-toggle': run.knowOn = !run.knowOn; sfx.click(); showKnowledge(); break;
    case 'know-respec': if (confirm(`Take back all your knowledge points for 💰${RESPEC_BOUNTY} Bounty?`) && run.respecKnow()) sfx.buy(); showKnowledge(); break;
    case 'info-close': if (run.s && !run.s.over) closeMenu(); else showRoster(); break;
    case 'resume': closeMenu(); break;
    case 'restart': { const d = run.s?.diff ?? 'medium'; closeMenu(); if (run.coop) coop.begin(); else run.start(d); break; }
    case 'quit': case 'to-menu': closeMenu(); if (run.coop || coop.inRoom) coop.leave(); else run.quit(); showMain(); break;
    case 'endless': closeMenu(); break;
  }
  dockSig = '';
  tick();
}

// ---------- HUD and dock, refreshed in place ----------
function tick() {
  // between games the hub shows (with the lobby on top while in a co-op room); a run that just ended keeps its end card up
  if (!titleUp()) friends.presence(myName(), coop.inRoom && !run.s ? coop.room?.code : undefined);
  if (!titleUp() && !run.s) { renderHub(); if (!menuUp && coop.inRoom) showLobby(); } else hideHub();
  const sc = scene();
  if (gsel >= 0 && !run.gadgets.some((g) => g.id === gsel)) gsel = -1;
  if (sc) {
    sc.tdSel = sel; sc.tdGsel = gsel; sc.tdPlacing = !!pending || !!hPending || (sel >= 0 && !run.soldierAt(sel));
    const pc = pending ?? (hPending ? heroDef(hPending).look : null);
    sc.tdPend = run.s && pc ? { cls: pc, range: pending ? run.ownStats({ cls: pending, tiers: [0, 0, 0], slot: 0 } as Placed).range : run.ownStats({ cls: pc, tiers: [0, 0, 0], slot: 0, hero: hPending! } as Placed).range } : null;
  }
  const s = run.s;
  $('#th-cash').textContent = money(run.myCash);
  $('#th-lives').textContent = String(s?.lives ?? 0);
  $('#th-wave').textContent = s ? (s.won ? `${s.wave} ∞` : `${s.wave}/${run.diff.waves}`) : '–';
  $('#tdhud').classList.toggle('low', !!s && s.lives <= run.diff.lives * 0.25);
  bossBarTick(sc);
  if (s && !run.mode.sandbox) unlockReady();
  const dock = $('#tddock');
  const info = sc?.tdInfo();
  const html = s ? dockHtml(info) : '';
  if (html !== dockSig && !held()) {
    // keep each list where it was scrolled to: the redraw replaces the elements, which would jump them back to the top
    const keep = [...dock.querySelectorAll<HTMLElement>(SCROLLERS)].map((el) => [el.scrollLeft, el.scrollTop]), dockTop = dock.scrollTop;
    dockSig = html; dock.innerHTML = html;
    dock.querySelectorAll<HTMLElement>(SCROLLERS).forEach((el, i) => { const k = keep[i]; if (k) { el.scrollLeft = k[0]; el.scrollTop = k[1]; } });
    dock.scrollTop = dockTop;
  }
  const ab = abilityBar(), bar = $('#tdabil');
  if (bar && ab !== abSig && !held()) { abSig = ab; bar.innerHTML = ab; bar.hidden = !ab; }
}
/** The boss health bar: name, a long bar and the % left (whole numbers, 1% while a sliver is left). */
let bossSig = '';
function bossBarTick(sc: Scene | null | undefined) {
  const el = document.getElementById('tdboss'); if (!el) return;
  const b = run.s && sc ? sc.tdBoss() : null;
  if (!b) { if (!el.hidden) { el.hidden = true; bossSig = ''; } return; }
  const pct = b.frac <= 0 ? 0 : Math.max(1, Math.round(b.frac * 100));
  const sig = `${b.name}|${pct}|${b.frac.toFixed(3)}`;
  if (sig === bossSig) return;
  bossSig = sig;
  el.hidden = false;
  el.querySelector('.tb-name')!.textContent = b.name;
  (el.querySelector('.tb-bar i') as HTMLElement).style.width = `${(b.frac * 100).toFixed(1)}%`;
  el.querySelector('.tb-pct')!.textContent = `${pct}%`;
  el.classList.toggle('low', b.frac < 0.25);
}
function dockHtml(info: ReturnType<Scene['tdInfo']> | undefined) {
  const s = run.s!, brk = info?.phase === 'break', over = info?.phase === 'over';
  const dc = s.players.find((p) => p.dcAt && !p.out);
  const note = performance.now() < flash.until ? flash.text : dc ? `⚠ ${dc.name} disconnected · ${clock(REJOIN_MS - (Date.now() - dc.dcAt!))} to rejoin` : '';
  const status = note ? `<b>Wave ${s.wave}</b><span class="warn">${esc(note)}</span>` : over ? '<b class="bad">Overrun</b>' : brk ? `<b>Wave ${s.wave}</b><span>${s.wave % 10 === 0 ? 'Boss wave next' : 'Get ready'}</span>` : `<b>Wave ${s.wave}</b><span>${info?.left ?? 0} left</span>`;
  const go = brk ? `<button class="btn td-go ${s.wave % 10 === 0 ? 'boss' : ''}" data-td="go">▶ ${run.autoWave ? 'Go now' : `Start wave ${s.wave}`}</button>` : '';
  const top = `<div class="td-top"><div class="td-status">${status}</div>
    ${run.coop ? `<button class="td-speed" data-td="players" aria-label="Players">👥 ${run.inGame.length}</button>` : ''}
    ${run.mirror ? `<span class="td-speed ro" title="The host sets the speed">${run.speed}×</span>` : `<button class="td-speed ${run.autoWave ? 'on' : ''}" data-td="auto" aria-pressed="${run.autoWave}" title="Auto waves: each wave starts by itself, and cash is worth ${Math.round(AUTO_BONUS * 100)}% more">AUTO${run.autoWave ? ` +${Math.round(AUTO_BONUS * 100)}%` : ''}</button>
    <button class="td-speed ${run.speed > 1 ? 'on' : ''}" data-td="speed" aria-label="Game speed">${run.speed > 1 ? '⏩' : '▶'} ${run.speed}×</button>`}${go}</div>`;
  const u = sel >= 0 ? run.soldierAt(sel) : undefined;
  if (u) return top + (u.hero ? heroPanel(u) : soldierPanel(u));
  const tabs = `<div class="td-tabs" role="tablist">${(['soldiers', 'gadgets', 'heroes'] as DockTab[]).map((t) => `<button class="${dockTab === t ? 'on' : ''}" data-td="tab" data-arg="${t}" role="tab" aria-selected="${dockTab === t}">${{ soldiers: 'Soldiers', gadgets: 'Gadgets', heroes: 'Heroes' }[t]}</button>`).join('')}</div>`;
  return top + tabs + (dockTab === 'gadgets' ? gadgetsHtml() : dockTab === 'heroes' ? heroesHtml() : shopHtml());
}
/** Tell the player (once) when a soldier on the roof has earned enough XP to unlock its next tier, mid-game. */
const readyTold = new Set<string>();
let readyAt = 0;
function unlockReady() {
  const now = performance.now();
  if (now - readyAt < 1000) return;
  readyAt = now;
  for (const u of run.s!.soldiers) {
    if (u.owner !== run.me) continue;
    const d = soldierDef(u.cls);
    d.paths?.forEach((p, i) => {
      const k = u.tiers[i];
      if (k >= 5 || run.tierOpen(u.cls, i, k) || !run.tierOpen(u.cls, i, k - 1) || run.soldierXp(u.cls) < unlockXp(u.cls, k)) return;
      const key = `${u.cls}:${i}:${k}`;
      if (readyTold.has(key)) return;
      readyTold.add(key);
      flashNote(`⭐ ${name(u.cls)} can unlock ${p.tiers[k].name}: tap it`, 3500);
      sfx.tierUp();
    });
  }
}
function shopHtml() {
  const maze = !!run.maze;
  const hint = pending ? `Let go where the ${esc(name(pending))} should stand` : run.s!.soldiers.length ? '' : maze ? 'Drag a soldier onto open ground beside the road' : 'Drag a soldier onto a rooftop slot';
  const cards = SOLDIERS.map((d) => {
    const c = run.placeCost(d.cls), banned = !run.allowed(d.cls), can = !d.soon && !banned && run.canAfford(c);
    if (!run.levelOk(d.cls)) return `<div class="td-cardw"><button class="td-card soon" disabled><img class="px" src="${unitPic(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>🔒 Level ${d.level}</span></button><button class="td-info" data-td="info" data-arg="${d.cls}" aria-label="About">i</button></div>`;
    if (banned) return `<div class="td-cardw"><button class="td-card soon" disabled title="Not in ${esc(run.mode.name)}"><img class="px" src="${unitPic(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>🚫 ${esc(run.mode.name)}</span></button></div>`;
    return `<div class="td-cardw"><button class="td-card ${d.soon ? 'soon' : can ? 'can' : ''} ${pending === d.cls ? 'on' : ''}" data-td="card" data-arg="${d.cls}" title="${esc(d.desc)}">
      <img class="px" src="${unitPic(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>${d.soon ? `🔒 Level ${d.level}` : money(c)}</span>${d.soon || run.mode.sandbox ? '' : `<em class="td-cxp" title="${esc(name(d.cls))} XP">⭐${short(run.soldierXp(d.cls))}</em>`}</button><button class="td-info" data-td="info" data-arg="${d.cls}" aria-label="About the ${esc(name(d.cls))}">i</button></div>`;
  }).join('');
  return `${hint ? `<p class="td-hint">${hint}</p>` : ''}<div class="td-shop">${cards}</div>`;
}
/** Street gadgets and heroes are coming (docs/td-design.md); their tabs show what's on the way. */
const GADGETS: [string, string, string][] = [
  ['🪢', 'Barbed Wire', 'Slows and cuts zombies; wears out'], ['🛢️', 'Oil Slick', 'Slows; a Pyro sets it on fire'], ['🗑️', 'Junk Pile', 'Blocks a lane to funnel zombies'],
  ['🗼', 'Watch Tower', 'A platform up the road for 2 soldiers'], ['💣', 'Landmine', 'One big blast'], ['🔦', 'Floodlight', 'Reveals fog, +crit nearby'], ['🧱', 'Sandbags', 'Soaks the first leaks of a wave'],
];
const soonList = (items: [string, string, string][], foot: string) => `<div class="td-soon">${items.map(([i, n, d]) => `<div class="td-sitem"><span>${i}</span><div><b>${esc(n)}</b><em>${esc(d)}</em></div></div>`).join('')}</div><p class="td-hint">${foot}</p>`;
function gadgetsHtml() {
  const g = gsel >= 0 ? run.gadgets.find((x) => x.id === gsel) : undefined;
  if (g) {
    const d = gadgetDef(g.kind), mine = g.owner === run.me, who = run.coop && !mine ? run.player(g.owner)?.name : '';
    const state = g.kind === 'tower' ? `${towerSlots(g.id).filter((x) => run.soldierAt(x)).length}/2 soldiers · pick a soldier, then tap the tower` : g.kind === 'junk' ? `${Math.ceil(g.uses ?? 0)} hits left` : g.kind === 'wire' ? `${g.uses} zombies left` : g.kind === 'sandbag' ? `${g.uses}/5 leaks left this wave` : g.kind === 'oil' ? ((g.fire ?? 0) > 0 ? '🔥 Burning' : (g.fire ?? 0) < 0 ? 'Cooling down' : 'Ready to burn') : '';
    return `<div class="td-uhead"><span class="gd-big">${d.icon}</span><div class="td-uname"><b>${esc(d.name)}</b><span>${esc(state || (who ? `${who}'s` : 'On the street'))}</span></div>
      ${mine && !run.mode.noSell ? `<button class="td-chip sell" data-td="gsell">Sell ${money(run.gadgetSellValue(g) + (g.kind === 'tower' ? towerSlots(g.id).reduce((a, x) => { const u = run.soldierAt(x); return a + (u ? run.sellValue(u) : 0); }, 0) : 0))}</button>` : ''}<button class="td-x" data-td="gclose" aria-label="Close">✕</button></div><p class="td-hint gd-desc">${esc(d.desc)}</p>`;
  }
  if (run.mode.noGadgets) return `<p class="td-hint">No gadgets in ${esc(run.mode.name)}.</p>`;
  const hint = gPending ? `Tap the road to place the ${esc(gadgetDef(gPending).name)}${gPending === 'sandbag' ? ' (it goes at the barricade)' : ''}` : 'Pick a gadget, then tap the road. Tap a gadget on the road to sell it.';
  const cards = GADGET_DEFS.filter((d) => !(d.id === 'tower' && run.maze)).map((d) => {
    const ok = run.gadgetOk(d.id), c = run.gadgetCost(d.id), have = run.gadgetCount(d.id), full = have >= d.max, can = ok && !full && run.canAfford(c);
    if (!ok) return `<div class="td-cardw"><button class="td-card soon gd" disabled title="${esc(d.desc)}"><span class="gd-ic">${d.icon}</span><b>${esc(d.name)}</b><span>🔒 Level ${d.level}</span></button></div>`;
    return `<div class="td-cardw"><button class="td-card gd ${can ? 'can' : ''} ${gPending === d.id ? 'on' : ''}" data-td="gcard" data-arg="${d.id}" title="${esc(d.desc)}"><span class="gd-ic">${d.icon}</span><b>${esc(d.name)}</b><span>${full ? `${have}/${d.max} out` : money(c)}</span>${have ? `<em class="td-cxp">${have}/${d.max}</em>` : ''}</button></div>`;
  }).join('');
  return `<p class="td-hint">${hint}</p><div class="td-shop">${cards}</div>`;
}
function heroesHtml() {
  const mine = run.myHero();
  if (mine) return heroPanel(mine, true);
  const hint = hPending ? `Let go where ${esc(heroDef(hPending).name)} should stand` : 'Drag a hero onto the map to place them. One hero per player. Heroes level up 1 → 20 during the game and unlock two abilities.';
  const cards = HERO_DEFS.map((h) => {
    if (!run.heroOk(h.id)) return `<div class="td-cardw"><button class="td-card soon hc" disabled><img class="px" src="${heroPic(h.id)}" alt=""><b>${esc(h.name)}</b><span>🔒 Level ${h.level}</span></button><button class="td-info" data-td="hero-info" data-arg="${h.id}" aria-label="About">i</button></div>`;
    const c = run.heroCost(h.id), can = run.canAfford(c);
    return `<div class="td-cardw"><button class="td-card hc ${can ? 'can' : ''} ${hPending === h.id ? 'on' : ''}" data-td="hcard" data-arg="${h.id}" title="${esc(h.desc)}"><em class="hc-ic">${h.icon}</em><img class="px" src="${heroPic(h.id)}" alt=""><b>${esc(h.name)}</b><span>${money(c)}</span></button><button class="td-info" data-td="hero-info" data-arg="${h.id}" aria-label="About ${esc(h.name)}">i</button></div>`;
  }).join('');
  return `<p class="td-hint">${hint}</p><div class="td-shop">${cards}</div>`;
}
const heroPic = (id: HeroId) => armedIcon(heroDef(id).look, undefined, id === 'chad');
/** The hero panel: level and XP, abilities with cooldowns, Father Mercy's path choice. */
function heroPanel(u: Placed, inTab = false) {
  const d = heroDef(u.hero!), lv = run.heroLevel(u), xp = u.hxp ?? 0, lo = heroXpFor(lv), hi = heroXpFor(Math.min(HERO_MAX, lv + 1)), mine = u.owner === run.me;
  const st = run.stats(u);
  const head = `<div class="td-uhead"><img class="px" src="${heroPic(u.hero!)}" alt=""><div class="td-uname"><b>${d.icon} ${esc(d.name)} <em class="hp-lv">Lv ${lv}</em></b>
    <span class="hp-bar"><i style="width:${lv >= HERO_MAX ? 100 : Math.min(100, ((xp - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}%"></i></span>
    <span>${st.rate ? `<em class="td-dps">⚔ ${fmtDps(dpsOf(st))} DPS</em> · ` : ''}${u.kills} kills${u.hero === 'mercy' ? ` · 👻 ${u.souls ?? 0} souls` : ''}</span></div>
    ${st.rate ? `<button class="td-chip ${targetPick ? 'on' : ''}" data-td="target" title="Who it shoots first">🎯 ${TARGET_NAME[u.target]} ▾</button>` : ''}
    ${mine && !run.mode.noSell ? `<button class="td-chip sell" data-td="hsell" data-arg="${u.id}">Sell ${money(run.sellValue(u))}</button>` : ''}${inTab ? '' : '<button class="td-x" data-td="close" aria-label="Close">✕</button>'}</div>`;
  if (targetPick && !inTab) return head + targetPicker(u);
  const path = u.hero === 'mercy' && !u.path ? (lv >= 3 && mine ? `<div class="hp-path"><b>Choose a path</b><button class="btn sm" data-td="hpath" data-arg="${u.id}:heaven">😇 Heaven</button><button class="btn sm danger" data-td="hpath" data-arg="${u.id}:hell">😈 Hell</button></div>` : `<p class="td-hint">At level 3, choose Heaven or Hell.</p>`) : '';
  const abil = ([0, 1] as const).map((k) => {
    const a = d.abilities[k], open = abilityOpen(u.hero!, lv, k, u.path), wait = run.abilityWait(u, k);
    const nm = abilityName(u.hero!, k, lv, u.path), ic = abilityIcon(u.hero!, k, u.path);
    const btn = !open ? `<button class="hp-ab locked" disabled>${ic}<span>🔒 Lv ${a.at}</span></button>`
      : `<button class="hp-ab ${wait ? 'cd' : 'ready'}" data-td="ability" data-arg="${u.id}:${k}" ${wait || !mine ? 'disabled' : ''} style="--cd:${wait ? Math.round((wait / a.cd) * 100) : 0}%">${ic}<span>${wait ? `${Math.ceil(wait)}s` : 'Ready'}</span></button>`;
    return `<div class="hp-row">${btn}<div><b>${esc(nm)}</b><span>${esc(a.desc)}</span></div></div>`;
  }).join('');
  return head + `<div class="hp-body">${boostsHtml(u)}${path}${abil}<p class="hp-pass">⭐ ${esc(d.passive)}${lv >= HERO_MAX ? '' : ` <em>Level 20: ${esc(d.lv20)}</em>`}</p></div>`;
}
/** The quick ability buttons over the battlefield (your hero only). */
function abilityBar() {
  const u = run.s && !menuUp ? run.myHero() : undefined;
  if (!u) return '';
  const lv = run.heroLevel(u);
  return ([0, 1] as const).filter((k) => abilityOpen(u.hero!, lv, k, u.path)).map((k) => {
    const wait = run.abilityWait(u, k), a = heroDef(u.hero!).abilities[k];
    return `<button class="ab-btn ${wait ? 'cd' : 'ready'}" data-td="ability" data-arg="${u.id}:${k}" ${wait ? 'disabled' : ''} style="--cd:${wait ? Math.round((wait / a.cd) * 100) : 0}%" title="${esc(abilityName(u.hero!, k, lv, u.path))}">${abilityIcon(u.hero!, k, u.path)}${wait ? `<i>${Math.ceil(wait)}</i>` : ''}</button>`;
  }).join('');
}

// ---------- upgrade pictures: what a tier does, at a glance ----------
type Fx = { icon: string; img?: boolean; txt: string; col: string };
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** The effects of a tier as little icon chips (damage, fire rate, range, pierce, blast, burn, slow, stun, …). */
function tierFx(m: Mods): Fx[] {
  const f: Fx[] = [], px = (k: string) => iconUrl(`icon-${k}`, 2);
  if (m.execute) f.push({ icon: '💀', txt: pct(m.execute), col: '#e8e8e8' });
  if (m.bossDmg) f.push({ icon: '👹', txt: `×${m.bossDmg}`, col: '#ff7a7a' });
  if (m.dmg) f.push({ icon: px('dmg'), img: true, txt: `+${m.dmg}`, col: '#ff8a6a' });
  if (m.dmgMul) f.push({ icon: px('dmg'), img: true, txt: `×${m.dmgMul}`, col: '#ff8a6a' });
  if (m.rate) f.push({ icon: px('spd'), img: true, txt: m.rate >= 1 ? `+${pct(m.rate - 1)}` : `−${pct(1 - m.rate)}`, col: m.rate >= 1 ? '#ffd23f' : '#9aa4b2' });
  if (m.range) f.push({ icon: px('range'), img: true, txt: `+${Math.round(m.range * 100)}`, col: '#7fe8ff' });
  if (m.targets) f.push({ icon: '📌', txt: `+${m.targets} pierce`, col: '#c9d4e2' });
  if (m.detect || m.aura?.detect) f.push({ icon: '👁️', txt: 'Stealth', col: '#d9b8ff' });
  if (m.blast) f.push({ icon: '💥', txt: 'Blast', col: '#ffb070' });
  if (m.crit) f.push({ icon: px('crit'), img: true, txt: `+${pct(m.crit)}`, col: '#7ddc5a' });
  if (m.critx) f.push({ icon: px('critdmg'), img: true, txt: `+${m.critx}×`, col: '#ff9a3c' });
  if (m.splash) f.push({ icon: '💣', txt: `+${Math.round(m.splash * 100)}`, col: '#ffb070' });
  if (m.burn) f.push({ icon: '🔥', txt: `${m.burn}/s`, col: '#ff8a3c' });
  if (m.slow) f.push({ icon: '🧊', txt: pct(m.slow), col: '#8fd8ff' });
  if (m.stun) f.push({ icon: '💫', txt: pct(m.stun), col: '#ffe680' });
  if (m.knock) f.push({ icon: '💨', txt: 'Push', col: '#c9d4e2' });
  if (m.mark) f.push({ icon: '🎯', txt: 'Mark', col: '#ff6a6a' });
  if (m.ap) f.push({ icon: '🛡️', txt: 'Armour', col: '#c9d4e2' });
  if (m.aura) f.push({ icon: '📣', txt: 'Aura', col: '#b9a8ff' });
  return f;
}
const fxChips = (m: Mods, max = 4) => `<span class="fx-chips">${tierFx(m).slice(0, max).map((x) => `<i style="--fc:${x.col}">${x.img ? `<img class="px" src="${x.icon}" alt="">` : x.icon}${x.txt}</i>`).join('')}</span>`;
/** The tier's picture: the new gun when it changes the soldier's weapon, otherwise its main effect. */
function tierPic(cls: ClassId, m: Mods) {
  if (m.evo !== undefined) return `<img class="px tp-gun" src="${armedIcon(cls, m.evo)}" alt="">`;
  const f = tierFx(m)[0];
  return f ? (f.img ? `<img class="px tp-ic" src="${f.icon}" alt="">` : `<span class="tp-em">${f.icon}</span>`) : '';
}
/** A soldier's picture with the gun of its furthest path. */
const unitPic = (cls: ClassId, tiers?: [number, number, number]) => armedIcon(cls, tiers ? baseStats(cls, tiers).evo : undefined);
function name(cls: ClassId) { return ({ pistol: 'Pistoleer', bow: 'Hunter', shotgun: 'Shotgunner', rifle: 'Rifleman', sniper: 'Sniper', flamer: 'Pyro', grenade: 'Grenadier', mg: 'Machine Gunner', drone: 'Drone Op', rail: 'Railgunner', mortar: 'Mortar', tesla: 'Tesla' } as Record<ClassId, string>)[cls]; }
/** Damage per second against one zombie: shots (crits averaged in) plus burn. */
const dpsOf = (st: Stats) => dps(st) + st.burn;
const fmtDps = (v: number) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v >= 100 ? String(Math.round(v)) : v.toFixed(1));
/** How the next tier of path `p` changes this soldier's DPS (same neighbours and knowledge), as a chip. */
function dpsDelta(u: Placed, p: number) {
  const next = [...u.tiers] as [number, number, number]; next[p]++;
  const a = dpsOf(baseStats(u.cls, u.tiers)), b = dpsOf(baseStats(u.cls, next));
  if (!a) return '';
  const r = b / a - 1;
  if (Math.abs(r) < 0.005) return '<i class="dd same">DPS =</i>';
  return `<i class="dd ${r > 0 ? 'up' : 'down'}">DPS ${r > 0 ? '+' : '−'}${Math.round(Math.abs(r) * 100)}%</i>`;
}
/** On the soldier page: DPS after tier k of path p (that path alone), and the change from the tier before. */
function pathDps(cls: ClassId, p: number, k: number) {
  const at = (n: number) => { const t: [number, number, number] = [0, 0, 0]; t[p] = n; return dpsOf(baseStats(cls, t)); };
  const a = at(k), b = at(k + 1), r = a ? b / a - 1 : 0;
  return `<i class="dd ${r > 0.005 ? 'up' : r < -0.005 ? 'down' : 'same'}">⚔ ${fmtDps(b)} DPS${Math.abs(r) >= 0.005 ? ` (${r > 0 ? '+' : '−'}${Math.round(Math.abs(r) * 100)}%)` : ''}</i>`;
}
function targetPicker(u: Placed) {
  const util = (['slow', 'burn', 'mark', 'stun'] as const).filter((k) => run.stats(u)[k] > 0);
  const opt = (t: Targeting) => `<button class="tp-opt ${u.target === t ? 'on' : ''}" data-td="target-set" data-arg="${t}"><b>${TARGET_NAME[t]}</b><span>${TARGET_DESC[t]}</span></button>`;
  return `<div class="tp-menu"><div class="tp-col"><h5>Focus</h5>${(['first', 'last', 'strong', 'close'] as Targeting[]).map(opt).join('')}</div>
    <div class="tp-col"><h5>All <small>${util.length ? `spreads its ${util.join(' + ')}` : 'no effect to spread yet: works like Focus'}</small></h5>${(['all-first', 'all-last', 'all-strong', 'all-close'] as Targeting[]).map(opt).join('')}</div></div>`;
}
function soldierPanel(u: Placed) {
  const d = soldierDef(u.cls), xp = run.soldierXp(u.cls), mine = u.owner === run.me;
  const head = `<div class="td-uhead"><img class="px" src="${unitPic(u.cls, u.tiers)}" alt=""><div class="td-uname"><b>${esc(name(u.cls))} <button class="td-info in" data-td="info" data-arg="${u.cls}" aria-label="Upgrade paths">i</button></b><span><em class="td-dps">⚔ ${fmtDps(dpsOf(run.stats(u)))} DPS</em> · ${u.kills.toLocaleString('en-US')} kills${mine && !run.mode.sandbox ? ` · <em class="td-uxp">⭐ ${xp.toLocaleString('en-US')} XP</em>` : ''}</span></div>
    <button class="td-chip ${targetPick ? 'on' : ''}" data-td="target" title="Who it shoots first" aria-expanded="${targetPick}">🎯 ${TARGET_NAME[u.target]} ▾</button>
    ${run.mode.noSell ? '' : `<button class="td-chip sell" data-td="sell">Sell ${money(run.sellValue(u))}</button>`}<button class="td-x" data-td="close" aria-label="Close">✕</button></div>`;
  const rows = d.paths!.map((p, i) => {
    const tier = u.tiers[i], pips = [0, 1, 2, 3, 4].map((k) => `<i class="${k < tier ? 'on' : ''}"></i>`).join('');
    const rule = canUpgrade(u.tiers, i), nt = p.tiers[Math.min(tier, 4)];
    let btn: string;
    if (tier >= 5) btn = `<button class="td-up done" disabled>${tierPic(u.cls, nt.mods)}<b>${esc(nt.name)}</b><span>✓ Max</span></button>`;
    else if (!rule.ok) btn = `<button class="td-up locked" disabled>${tierPic(u.cls, nt.mods)}<b>${esc(nt.name)}</b><span>🔒 ${esc(rule.why ?? '')}</span></button>`;
    else if (!run.tierOpen(u.cls, i, tier)) {
      const c = unlockXp(u.cls, tier), ready = mine && xp >= c && run.tierOpen(u.cls, i, tier - 1);
      btn = ready ? `<button class="td-up unlock" data-td="unlock-here" data-arg="${u.cls}:${i}:${tier}">${tierPic(u.cls, nt.mods)}<b>${esc(nt.name)}</b><span>⭐ Unlock · ${c.toLocaleString('en-US')} XP</span></button>`
        : `<button class="td-up locked xp" disabled style="--p:${Math.min(100, Math.round(xp / c * 100))}%" title="${run.maze ? `${name(u.cls)}s earn XP for their own kills` : 'Every kill earns XP, shared equally between the kinds of soldier you have placed'}">${tierPic(u.cls, nt.mods)}<b>${esc(nt.name)}</b><span>🔒 ${short(xp)}/${short(c)} XP</span></button>`;
    } else { const c = run.upgradeCost(u, i), can = run.canAfford(c); btn = `<button class="td-up ${can ? 'can' : ''} ${tier === 4 ? 'ult' : ''}" data-td="up" data-arg="${i}" ${can ? '' : 'disabled'} title="${esc(nt.desc)}">${tierPic(u.cls, nt.mods)}<b>${esc(nt.name)}</b><span>${money(c)}</span></button>`; }
    const now = tier ? p.tiers[tier - 1].name : 'Not started';
    return `<div class="td-path ${rule.ok || tier ? '' : 'shut'}"><div class="td-pinfo"><span class="td-pname">${esc(p.name)} <em>${esc(now)}</em></span><span class="td-pips">${pips}</span>${tier < 5 ? fxChips(nt.mods).replace('<span class="fx-chips">', `<span class="fx-chips">${dpsDelta(u, i)}`) : ''}<span class="td-pdesc">${esc(nt.desc)}</span></div>${btn}</div>`;
  }).join('');
  return head + (targetPick ? targetPicker(u) : `${boostsHtml(u)}<div class="td-paths">${rows}</div>`);
}

// ---------- menus ----------
let pickedMap: MapId = run.profile.map ?? 'tour';
/** Redraws the open menu after a jukebox pick (so the playing song is marked). */
let menuReopen: (() => void) | null = null;
function openMenu(html: string) { const m = $('#tdmodal'); m.innerHTML = `<div class="td-mcard" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; menuUp = true; }
function closeMenu() { $('#tdmodal').hidden = true; menuUp = false; menuReopen = null; menuKind = ''; }
/** The small jukebox in the run menu: what's playing, Next, and the way to the full jukebox. */
function jukebox() {
  const cur = sfx.SOUNDTRACKS.find((t) => t.id === sfx.currentSoundtrack())!, pl = sfx.playlist();
  return `<div class="jk-now sm"><div class="jk-disc">♫</div><div><b>${esc(cur.name)}</b><span>${pl.ids.length > 1 ? `Playlist · ${pl.ids.length} songs${pl.shuffle ? ' · shuffled' : ''}` : 'On repeat'}</span></div>
    <button class="jk-ic" data-td="next-song" aria-label="Next song">⏭</button><button class="jk-ic" data-td="juke-open" aria-label="Open the jukebox">🎵</button></div>`;
}
let jukeFrom: 'main' | 'settings' | 'run' = 'main';
const clock = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const nameBox = () => `<label class="td-namebox">Your name <input id="td-name" maxlength="16" value="${esc(myName())}" autocomplete="off"></label>`;
/** The main menu: solo, host or join co-op (or rejoin the last room), the roster and the jukebox. */
/** The hub: the screen between games. Profile and level up top, round buttons down the sides, PLAY in the middle of
 * the bottom row; the live street shows through behind it. Menus (solo setup, co-op, lobby, info…) open as cards on top. */
function showMain() {
  closeMenu();
  menuKind = 'main'; menuReopen = null;
  renderHub();
}
let hubSig = '';
function renderHub() {
  const el = $('#tdhub');
  if (!el) return;
  const p = run.profile, lv = run.level, xp = run.xp, lo = xpForLevel(lv), hi = xpForLevel(lv + 1);
  const best = Math.max(0, ...Object.values(p.best).map((x) => x ?? 0));
  const nm = myName(), rejoin = coop.rejoinCode();
  const initials = nm.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'P';
  const rb = (td: string, icon: string, label: string, cls = '', arg = '', action = '') => `<button class="hub-rb ${cls}" ${action ? `data-action="${action}"` : `data-td="${td}"`} ${arg ? `data-arg="${arg}"` : ''}><span class="hub-ic">${icon}</span><b>${label}</b></button>`;
  const stage = ['rifle', 'pistol', 'sniper', 'shotgun', 'flamer'] as ClassId[];
  const html = `<div class="hub-sky"></div>
    <div class="hub-top">
      <button class="hub-prof" data-td="name" aria-label="Your profile"><span class="hub-av">${esc(initials)}</span>
        <span class="hub-lv"><span class="hub-star"><b>${lv}</b></span><span class="hub-xp"><i style="width:${Math.min(100, ((xp - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}%"></i><em>${(xp - lo).toLocaleString('en-US')}/${(hi - lo).toLocaleString('en-US')}</em></span></span>
        <b class="hub-name">${esc(nm)}</b></button>
      <div class="hub-cur"><span title="Bounty">💰 <b>${run.bounty.toLocaleString('en-US')}</b></span><span title="Medals">🏅 <b>${run.wins.length}</b></span><span title="Best wave">🌊 <b>${best}</b></span></div>
    </div>
    <div class="hub-side l">${rb('settings', '⚙️', 'Settings', 'sm')}${rb('records', '🏅', 'Records', 'sm')}${rb('jukebox', '🎵', 'Jukebox', 'sm')}${rb('help', '❓', 'How to play', 'sm')}</div>
    ${coop.notice || friends.invites.length ? `<div class="hub-notes">${coop.notice ? `<p class="hub-notice">${esc(coop.notice)}</p>` : ''}${friends.invites.slice(-2).map((i) => `<p class="hub-notice hub-invite">📨 <b>${esc(i.name)}</b> invited you to room <b>${esc(i.code)}</b> <button class="btn sm" data-td="f-join" data-arg="${esc(i.code)}:${esc(i.from)}">Join</button><button class="td-x sm" data-td="f-dismiss" data-arg="${esc(i.from)}" aria-label="Dismiss">✕</button></p>`).join('')}</div>` : ''}
    <div class="hub-side r">${rb('friends', `🤝${friends.requests.length ? `<i class="hub-badge">${friends.requests.length}</i>` : friends.onlineFriends.length ? `<i class="hub-badge on">${friends.onlineFriends.length}</i>` : ''}`, 'Friends', `sm ${friends.requests.length ? 'glow' : ''}`)}${rejoin ? rb('rejoin', '↩️', `Rejoin ${rejoin}`, 'sm glow', rejoin) : ''}${rb('join-open', '🔑', 'Join code', 'sm')}${rb('maps', '🗺️', 'Maps', 'sm')}${rb('gadgets', '🧰', 'Gadgets', 'sm')}${rb('zombies', '🧟', 'Zombies', 'sm')}</div>
    <div class="hub-stage"><h1 class="hub-logo">ZOMBIE <span>CO-OP</span></h1>
      <div class="hub-squad">${stage.map((c, i) => `<img class="px" src="${unitPic(c)}" alt="" style="--d:${i * 0.23}s">`).join('')}</div><div class="hub-roof"></div></div>
    <div class="hub-bottom">
      ${rb('roster', `<img class="px" src="${unitPic('pistol')}" alt="">`, 'Soldiers', 'big')}
      ${rb('heroes', '🦸', 'Heroes', 'big')}
      <button class="hub-play" data-td="solo"><span>▶</span><b>PLAY</b></button>
      ${rb('coop-menu', '👥', 'Co-op', 'big co')}
      ${rb('know', '📘', 'Knowledge', `big ${run.knowPoints ? 'glow' : ''}`)}
    </div>`;
  el.hidden = false;
  if (html !== hubSig) { hubSig = html; el.innerHTML = html; }
}
function hideHub() { const el = $('#tdhub'); if (el && !el.hidden) { el.hidden = true; hubSig = ''; } }
/** Hub cards. */
function showCoopMenu() {
  menuKind = 'coop';
  const rejoin = coop.rejoinCode();
  openMenu(`<h2>Co-op</h2><p class="sub">Up to 4 players. Each gets a section of the rooftop and their own cash; kill cash is split equally.</p>
    ${coop.notice ? `<p class="td-notice">${esc(coop.notice)}</p>` : ''}
    <div class="td-mbtns"><button class="btn td-big-btn co" data-td="host">👥 Host a game</button><button class="btn ghost td-big-btn" data-td="join-open">🔑 Join with a code</button>
    ${rejoin ? `<button class="btn ghost td-big-btn re" data-td="rejoin" data-arg="${rejoin}">↩ Rejoin room ${rejoin}</button>` : ''}</div>
    ${nameBox()}<div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
/** Command Knowledge: points from account levels, spent on permanent perks (solo games). */
let knowCat: KnowCat = 'camp';
let knowSel = '';
function showKnowledge() {
  menuKind = 'know';
  const own = run.knowOwned, count = (cat: KnowCat) => KNOWLEDGE.filter((k) => k.cat === cat && own.includes(k.id)).length;
  const catColor = (c: ClassId) => CATEGORIES.find((x) => x.cls.includes(c))?.color ?? '#8ef0a6';
  const campN = KNOWLEDGE.filter((k) => k.cat === 'camp').length;
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Command Knowledge</h2></div>
    <div class="kn-bar"><span class="kn-pts">📘 <b>${run.knowPoints}</b> point${run.knowPoints === 1 ? '' : 's'} to spend</span><span class="sub small">1 per account level · level ${run.level}</span></div>
    <button class="kn-camp" data-td="know-cat" data-arg="camp" style="--cc:${CAMP.color}"><span>${CAMP.icon}</span><div><b>Camp</b><small>General: starting cash, kill pay, selling, lives and bosses</small></div><em>📘 ${count('camp')}/${campN}</em></button>
    <h4 class="kn-h">Soldiers <small>Each soldier's own tree: Firepower and Supply</small></h4>
    <div class="kn-units">${KNOW_UNITS.map((c) => `<button class="kn-unit ${count(c) ? 'some' : ''}" data-td="know-cat" data-arg="${c}" style="--cc:${catColor(c)}"><img class="px" src="${unitPic(c)}" alt=""><b>${esc(name(c))}</b><em>📘 ${count(c)}/6</em></button>`).join('')}</div>
    <div class="kn-foot"><button class="td-chip ${run.knowOn ? 'on-g' : ''}" data-td="know-toggle">${run.knowOn ? '✅ Knowledge on' : '⬜ Knowledge off'}</button><span class="sub small">Applies in solo games.</span>
      <button class="td-chip" data-td="know-respec" ${own.length && run.bounty >= RESPEC_BOUNTY ? '' : 'disabled'}>♻️ Respec · 💰${RESPEC_BOUNTY}</button></div>`);
}
function showKnowCat() {
  menuKind = 'know';
  const camp = knowCat === 'camp', own = run.knowOwned;
  const color = camp ? CAMP.color : CATEGORIES.find((x) => x.cls.includes(knowCat as ClassId))?.color ?? '#8ef0a6';
  const chains = camp ? CAMP.chains : UNIT_CHAINS;
  const node = (chain: number, step: number) => {
    const k = KNOWLEDGE.find((x) => x.cat === knowCat && x.chain === chain && x.step === step)!;
    const has = own.includes(k.id), open = knowOpen(k.id, own), can = open && run.knowPoints > 0;
    return `<button class="kn-node ${has ? 'has' : can ? 'can' : open ? 'open' : 'shut'} ${knowSel === k.id ? 'sel' : ''}" data-td="know-node" data-arg="${k.id}" style="--cc:${color}"><span>${k.icon}</span><b>${esc(k.name)}</b></button>`;
  };
  const sel = KNOWLEDGE.find((x) => x.id === knowSel && x.cat === knowCat);
  const selHtml = sel ? `<div class="ti-detail"><div><b>${sel.icon} ${esc(sel.name)}</b><span>${esc(sel.desc)}</span></div>${own.includes(sel.id) ? '<span class="good">Learned</span>' : knowOpen(sel.id, own) ? (run.knowPoints ? `<button class="btn" data-td="know-node" data-arg="${sel.id}">Learn · 📘1</button>` : '<span class="sub small">No points left</span>') : '<span class="sub small">Learn the one above first</span>'}</div>`
    : '<p class="sub small kn-tip">Tap a perk to see what it does, then tap again (or Learn) to spend a point.</p>';
  const title = camp ? `${CAMP.icon} Camp` : `<img class="px kn-ti" src="${unitPic(knowCat as ClassId)}" alt=""> ${esc(name(knowCat as ClassId))}`;
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="know" aria-label="Back">↩</button><h2>${title} Knowledge</h2></div>
    <div class="kn-bar"><span class="kn-pts">📘 <b>${run.knowPoints}</b></span></div>
    <div class="kn-tree ${camp ? 'four' : ''}">${chains.map((label, ch) => `<div class="kn-chain"><span class="kn-clabel">${label}</span>${[0, 1, 2].map((st) => node(ch, st)).join('<i class="kn-arrow">▼</i>')}</div>`).join('')}</div>${selHtml}`);
}
let rosterTab = 'infantry';
function showRoster() {
  menuKind = 'roster';
  const cat = CATEGORIES.find((c) => c.id === rosterTab) ?? CATEGORIES[0];
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Soldiers</h2></div>
    <div class="td-rgrid">${cat.cls.map((c) => {
      const d = soldierDef(c), open = run.levelOk(c);
      return `<button class="td-rcard ${open ? '' : 'locked'}" data-td="info" data-arg="${c}" style="--cc:${cat.color}"><b>${esc(name(c))}</b><img class="px" src="${unitPic(c)}" alt="">
        <span>${open ? `XP: ${run.soldierXp(c).toLocaleString('en-US')}` : `🔒 Level ${d.level}`}</span></button>`;
    }).join('')}</div>
    <div class="td-cats">${CATEGORIES.map((c) => `<button class="${c.id === cat.id ? 'on' : ''}" data-td="rtab" data-arg="${c.id}" style="--cc:${c.color}"><img class="px" src="${unitPic(c.cls[0])}" alt=""><b>${c.name}</b></button>`).join('')}</div>`);
}
/** The zombie guide: every type, what it breaks into, and the stealth / regrowing extras. */
function showZombies() {
  menuKind = 'soon';
  const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  const pic = (look: string, tint: number) => `<i class="zg-pic" style="--zc:${hex(tint)}"><img class="px" src="${zombieIcon(look as Parameters<typeof zombieIcon>[0])}" alt=""></i>`;
  const items: [string, string, string][] = ZTYPES.map((z) => [pic(z.look, z.tint), `${z.name} · wave ${z.from}+ · ${z.id === 'green' ? '1–5' : rbe(z.id)} hits`, z.desc]);
  items.push(['👻', `Stealth · wave ${CAMO.from}+`, "Any zombie can be a stealth one (see-through). Only soldiers that can see stealth will aim at it, but explosions still hit it. A Floodlight shows it to everyone."]);
  items.push(['🌸', `Regrowing · wave ${REGROW.from}+`, 'Pulses pink. A green that goes 2.5 seconds without being hit grows back a level, up to level 5. Finish them off quickly.']);
  openMenu(`<h2>Zombies</h2><p class="sub">Every hit knocks levels off; each level knocked off pays $1. A zombie that gets through costs a life for every hit it had left, including everything it would have broken into.</p>
    <div class="zg-list">${items.map(([i, n, d]) => `<div class="zg-row">${i.startsWith('<') ? i : `<i class="zg-pic em">${i}</i>`}<div><b>${esc(n)}</b><em>${esc(d)}</em></div></div>`).join('')}</div>
    <div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
function showSoonCard(title: string, items: [string, string, string][], foot: string) {
  menuKind = 'soon';
  openMenu(`<h2>${title}</h2>${soonList(items, foot)}<div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
function showRecords() {
  menuKind = 'records';
  const p = run.profile;
  openMenu(`<h2>Records</h2><p class="sub">Level ${run.level} · ${run.xp.toLocaleString('en-US')} XP · ${p.runs} games · ${p.kills.toLocaleString('en-US')} kills</p>
    <div class="td-diffs">${DIFFS.map((d) => `<div class="td-diff"><b>${d.name}${p.medals.includes(d.id) ? ' 🏅' : ''}</b><span>${p.best[d.id] ? `Best: ${p.best[d.id]} of ${d.waves} waves` : 'Not played yet'}</span></div>`).join('')}</div>
    <div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
/** The jukebox: what's playing, every song (tap to play, ＋ to add to the playlist) and the playlist (order, shuffle). */
function showJukebox() {
  menuKind = 'jukebox'; menuReopen = showJukebox;
  const curId = sfx.currentSoundtrack(), cur = sfx.SOUNDTRACKS.find((t) => t.id === curId)!, pl = sfx.playlist(), name = (id: string) => sfx.SOUNDTRACKS.find((t) => t.id === id)?.name ?? id;
  const songs = sfx.SOUNDTRACKS.map((t) => { const inPl = pl.ids.includes(t.id), on = t.id === curId;
    return `<div class="jk-song ${on ? 'on' : ''}"><button class="jk-play" data-td="song" data-arg="${t.id}"><i>${on ? '♫' : '▶'}</i><div><b>${esc(t.name)}</b><span>${esc(t.by.split(' · ')[0])}</span></div></button>
      <button class="jk-add ${inPl ? 'in' : ''}" data-td="pl-add" data-arg="${t.id}" aria-label="${inPl ? 'Remove from' : 'Add to'} playlist">${inPl ? '✓' : '＋'}</button></div>`; }).join('');
  const list = pl.ids.length ? pl.ids.map((id, i) => `<div class="jk-pl ${id === curId ? 'on' : ''}"><span class="jk-n">${id === curId ? '♫' : i + 1}</span><b>${esc(name(id))}</b>
      <button class="jk-ic sm" data-td="pl-up" data-arg="${id}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button><button class="jk-ic sm" data-td="pl-down" data-arg="${id}" ${i === pl.ids.length - 1 ? 'disabled' : ''} aria-label="Move down">▼</button><button class="jk-ic sm" data-td="pl-add" data-arg="${id}" aria-label="Remove">✕</button></div>`).join('')
    : '<p class="sub small">Empty: the song you pick plays on repeat. Add 2 or more songs and they play one after another.</p>';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="juke-back" aria-label="Back">↩</button><h2>Jukebox</h2></div>
    <div class="jk-now"><div class="jk-disc spin">♫</div><div><small>Now playing</small><b>${esc(cur.name)}</b><span>${esc(cur.by.split(' · ')[0])}</span></div>
      <button class="jk-ic ${pl.shuffle ? 'on' : ''}" data-td="pl-shuffle" aria-label="Shuffle" aria-pressed="${pl.shuffle}">🔀</button><button class="jk-ic" data-td="next-song" aria-label="Next song">⏭</button></div>
    <div class="jk-cols"><section><h4>Songs</h4><div class="jk-songs">${songs}</div></section>
    <section><h4>Playlist <small>${pl.ids.length ? `${pl.ids.length} song${pl.ids.length === 1 ? '' : 's'}${pl.shuffle ? ' · shuffled' : ''}` : ''}</small></h4><div class="jk-list">${list}</div>
      <div class="jk-plbtns"><button class="btn ghost sm" data-td="pl-all">Add all</button>${pl.ids.length ? '<button class="btn ghost sm" data-td="pl-clear">Clear</button>' : ''}</div></section></div>`);
}
/** Heroes (from the hub, or a card's i): every hero, what they do, their abilities and unlock level. */
function showHeroes(focus?: HeroId) {
  menuKind = 'heroes';
  const back = run.s ? 'resume' : 'main';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="${back}" aria-label="Back">↩</button><h2>Heroes</h2></div>
    <p class="sub">One hero per player, placed on a rooftop slot from the Heroes tab in a game. Heroes level 1 → 20 from every kill and wave cleared.</p>
    <div class="hr-list">${HERO_DEFS.map((h) => `<div class="hr-card ${focus === h.id ? 'focus' : ''} ${run.heroOk(h.id) ? '' : 'locked'}"><div class="hr-top"><img class="px" src="${heroPic(h.id)}" alt=""><div><b>${h.icon} ${esc(h.name)}</b><small>${esc(h.title)}</small>
      <span class="hr-tag">${run.heroOk(h.id) ? `✅ Unlocked · $${h.cost}` : `🔒 Account level ${h.level}`}</span></div></div><p>${esc(h.desc)}</p>
      <ul>${h.abilities.map((a) => `<li><em>${a.icon}</em><div><b>${esc(a.name)} <small>Lv ${a.at} · ${a.cd}s</small></b><span>${esc(a.desc)}</span></div></li>`).join('')}
      <li><em>⭐</em><div><b>Passive</b><span>${esc(h.passive)}</span></div></li><li><em>👑</em><div><b>Level 20</b><span>${esc(h.lv20)}</span></div></li></ul></div>`).join('')}</div>`);
  if (focus) window.setTimeout(() => document.querySelector('.hr-card.focus')?.scrollIntoView({ block: 'center' }), 30);
}
/** Friends: your code, adding by code, requests, and the friend list (online, in a lobby: Join; you in a lobby: Invite). */
let friendMsg = '';
function showFriends() {
  menuKind = 'friends'; menuReopen = showFriends;
  const head = `<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Friends</h2></div>`;
  if (friends.state === 'setup') { openMenu(`${head}<p class="sub">Friends needs a one-time database setup: run <b>supabase/coop_friends.sql</b> in the Supabase SQL editor. After that, friend codes, requests, online status and invites all work.</p>`); return; }
  if (friends.state === 'offline' && !friends.code) { openMenu(`${head}<p class="sub">Can't reach the friends server right now. Check your connection and try again.</p>`); return; }
  if (!friends.code) { openMenu(`${head}<p class="sub">Loading…</p>`); return; }
  const lobby = coop.inRoom && !run.s ? coop.room?.code : undefined;
  const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const row = (f: (typeof friends.list)[number]) => {
    const on = friends.online.get(f.id);
    const acts = f.status === 'pending' ? (f.incoming ? `<button class="btn sm" data-td="f-accept" data-arg="${esc(f.id)}">Accept</button><button class="btn ghost sm" data-td="f-decline" data-arg="${esc(f.id)}">Decline</button>` : `<button class="btn ghost sm" data-td="f-cancel" data-arg="${esc(f.id)}">Cancel</button>`)
      : `${on?.room && on.room !== lobby ? `<button class="btn sm" data-td="f-join" data-arg="${esc(on.room)}:${esc(f.id)}">Join ${esc(on.room)}</button>` : ''}${lobby && on ? `<button class="btn sm" data-td="f-invite" data-arg="${esc(f.id)}">Invite</button>` : ''}<button class="td-x sm" data-td="f-remove" data-arg="${esc(f.id)}" aria-label="Remove">✕</button>`;
    const sub = f.status === 'pending' ? (f.incoming ? 'Wants to be friends' : 'Request sent') : on ? (on.room ? `🟢 In lobby ${esc(on.room)}` : '🟢 Online') : `Last seen ${ago(f.lastSeen)}`;
    return `<div class="fr-row ${on ? 'on' : ''}"><span class="fr-av">${esc((f.name[0] ?? '?').toUpperCase())}<i></i></span><div><b>${esc(f.name)} <em>Lv ${f.level}</em></b><span>${sub}</span></div><div class="fr-acts">${acts}</div></div>`;
  };
  const list = [...friends.friends].sort((a, b) => Number(friends.online.has(b.id)) - Number(friends.online.has(a.id)) || b.lastSeen - a.lastSeen);
  openMenu(`${head}
    <div class="fr-me"><div><small>Your friend code</small><b>${esc(friends.code)}</b></div><button class="btn sm" data-td="f-copy">Copy</button></div>
    <div class="fr-add"><input id="f-code" maxlength="6" placeholder="Friend's code" autocomplete="off" autocapitalize="characters"><button class="btn" data-td="f-add">Add</button></div>
    ${friendMsg ? `<p class="sub small fr-msg">${esc(friendMsg)}</p>` : ''}
    ${friends.requests.length ? `<h4 class="fr-h">Requests</h4>${friends.requests.map(row).join('')}` : ''}
    <h4 class="fr-h">Friends <small>${friends.onlineFriends.length} online</small></h4>
    ${list.length ? list.map(row).join('') : '<p class="sub small">No friends yet. Share your code, or add theirs.</p>'}
    ${friends.sent.length ? `<h4 class="fr-h">Sent</h4>${friends.sent.map(row).join('')}` : ''}
    ${lobby ? '' : '<p class="sub small">Host or join a co-op lobby to invite friends.</p>'}`);
}
/** Settings: sound (volume sliders and the jukebox), display, your name, help and erasing progress. */
function showSettings() {
  menuKind = 'settings'; menuReopen = showSettings;
  const snd = sfx.soundPrefs(), g = graphics(), cur = sfx.SOUNDTRACKS.find((t) => t.id === sfx.currentSoundtrack())!;
  const vol = (which: 'music' | 'sfx', icon: string, label: string, v: number) => `<label class="vol st-vol"><span>${icon} ${label}</span><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${which}" style="--v:${v}%" aria-label="${label} volume"><output>${v ? `${v}%` : 'Off'}</output></label>`;
  const gfx: [Graphics, string][] = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="set-back" aria-label="Back">↩</button><h2>Settings</h2></div>
    <section class="st-sec"><h4>Sound</h4>
      ${vol('music', '🎵', 'Music', snd.music ? snd.musicVol : 0)}${vol('sfx', '🔊', 'Effects', snd.sfx ? snd.sfxVol : 0)}
      <button class="st-row" data-td="juke-open"><span>🎶</span><div><b>Jukebox</b><small>Playing: ${esc(cur.name)}</small></div><i>›</i></button></section>
    <section class="st-sec"><h4>Display</h4>
      <div class="st-seg">${gfx.map(([k, l]) => `<button class="${k === g ? 'on' : ''}" data-td="gfx" data-arg="${k}" aria-pressed="${k === g}">${l}</button>`).join('')}</div>
      <p class="sub small">Graphics: Auto trims effects when your phone starts to slow down. Looks only, never gameplay.</p>
      <button class="st-row" data-td="fps" role="switch" aria-checked="${showFps()}"><span>⏱️</span><div><b>FPS counter</b><small>Frames per second over the battlefield</small></div><i class="sw ${showFps() ? 'on' : ''}"></i></button></section>
    <section class="st-sec"><h4>Commander</h4>${nameBox()}<button class="btn sm" data-td="set-name">Save name</button></section>
    <section class="st-sec"><h4>Help</h4>
      <button class="st-row" data-td="help"><span>❓</span><div><b>How to play</b></div><i>›</i></button>
      <button class="st-row" data-action="report"><span>🐞</span><div><b>Report a problem</b><small>Sends a log of what the game was doing</small></div><i>›</i></button></section>
    <section class="st-sec danger"><h4>Danger zone</h4><button class="st-row" data-td="erase"><span>🗑️</span><div><b>Erase progress</b><small>Level, XP, unlocks, knowledge and records. Can't be undone.</small></div><i>›</i></button></section>`);
}
function showName() { menuKind = 'name'; openMenu(`<h2>Commander</h2><p class="sub">Level ${run.level} · ${run.xp.toLocaleString('en-US')} XP. Your name is what your squadmates see in co-op.</p>${nameBox()}<div class="td-mbtns"><button class="btn" data-td="main">Done</button></div>`); }
function showMaps() {
  menuKind = 'maps';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Maps</h2></div>
    <p class="sub">Pick a map when you start a game. Each one is its own battleground; City Tour moves to a new one after every boss.</p>
    ${tierTabs('maps-tier')}
    <div class="td-maplist">${MAPS.filter((m) => tierOf(m.id) === mapTier).map((m) => { const won = new Set(medalsOn(m.id).map((k) => k.split(':')[1]));
      return `<div class="td-mapi" style="--mc:${m.color}"><img class="td-mapimg" src="${mapPreview(m.id)}" alt=""><div><b>${esc(m.name)}</b><span class="td-maptags">${(m.mazeTags ?? m.tags).map((t) => `<i>${esc(t)}</i>`).join('')}</span><p>${esc(m.blurb)}</p>
        <span class="td-medals">${DIFFS.map((d) => `<i class="${won.has(d.id) ? `on m-${d.id}` : ''}" title="${d.name}">${MEDAL_TAG[d.id]}</i>`).join('')}</span></div></div>`; }).join('')}</div>`);
}
function showHelp() {
  menuKind = 'help';
  openMenu(`<h2>How to play</h2><div class="td-help">
    <p><b>Build.</b> Drag a soldier card onto open ground beside the road: it drops where you let go, and its range circle shows while you move it. Dragging is the only way to place. On Rooftop Classic, drag onto a rooftop slot (or a Watch Tower); front-column slots reach a little further.</p>
    <p><b>Upgrade.</b> Tap a soldier: three paths of 5 tiers. Take one path to its ultimate and a second to tier 2.</p>
    <p><b>Zombies.</b> Every hit knocks levels off (a soldier's damage is how many levels one hit removes, its pierce how many zombies one shot passes through), and each level pays $1. Bigger zombies break into smaller ones. Red ones are armoured, Black ones ignore explosions, White ones can't be slowed, Purple ones ignore burns and effects, and stealth ones need a soldier that can see them. See 🧟 Zombies on the main screen.</p>
    <p><b>Survive.</b> Zombies that reach the barricade cost a life for every hit they had left. Every 10th wave brings a boss. Reach the final wave for a medal, then keep going.</p>
    <p><b>Go faster.</b> AUTO starts waves by itself (+10% cash) and the speed button switches between 1× and 2×.</p>
    <p><b>Co-op.</b> Host a room and share the code. Everyone builds in their own section; cash from kills is split equally. If you drop, you have 5 minutes to rejoin.</p>
  </div><div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
function showJoin() {
  menuKind = 'join';
  openMenu(`<h2>Join a game</h2>${coop.notice ? `<p class="td-notice">${esc(coop.notice)}</p>` : ''}
    <p class="sub">Ask the host for the 4-letter room code.</p>
    <input id="td-code" class="td-code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD">
    ${nameBox()}
    <div class="td-mbtns"><button class="btn" data-td="join">Join</button><button class="btn ghost" data-td="main">Back</button></div>`);
  ($('#td-code') as HTMLInputElement | null)?.focus();
}
/** The lobby: the room code to share, who's in, and (for the host) map, difficulty and Start. */
function showLobby() {
  menuKind = 'lobby';
  const r = coop.room;
  if (!r) { showMain(); return; }
  const host = coop.isHost, l = coop.lobby, ps = coop.peers;
  const people = ps.map((p, i) => `<div class="td-pl" style="--pc:${PLAYER_COLORS[i] ?? '#888'}"><i></i><b>${esc(p.name)}${p.id === r.me.id ? ' (you)' : ''}</b>${i === 0 ? '<span>👑 host</span>' : ''}${i >= 4 ? '<span class="bad">room full</span>' : ''}</div>`).join('');
  const d = DIFFS.find((x) => x.id === l.diff)!, m = MAPS.find((x) => x.id === l.map)!;
  openMenu(`<h2>Room <span class="td-roomcode">${r.code}</span></h2>
    <p class="sub">Share the code: up to 4 players. Everyone has their own cash; kill cash is split equally.</p>
    <div class="td-pls">${people || '<p class="sub">Connecting…</p>'}</div>
    <div class="td-lobbypick" style="--mc:${m.color}"><div><b>${esc(m.name)}</b><span>${esc(d.name)} · ${esc(modeDef(l.mode).name)}</span></div>${host ? '<button class="td-chip" data-td="lobby-pick">Change</button>' : ''}</div>
    ${mazeDef(l.map) ? `<div class="lb-space"><div class="lb-seg">${(['zones', 'shared'] as const).map((sp) => `<button class="${(l.space ?? 'zones') === sp ? 'on' : ''}" ${host ? `data-td="lobby-space" data-arg="${sp}"` : 'disabled'}>${sp === 'zones' ? '🗺️ A zone each' : '🤝 Shared map'}</button>`).join('')}</div>
      <img class="lb-zones" src="${zonePreview(l.map, ps.slice(0, 4).map((p) => p.name), PLAYER_COLORS, (l.space ?? 'zones') === 'shared')}" alt="Where everyone builds">
      <p class="sub small">${(l.space ?? 'zones') === 'shared' ? 'Everyone can build anywhere on the map.' : 'Each player builds only in their own coloured zone.'}</p></div>`
    : '<p class="sub small">Rooftop Classic: each player gets their own section of the roof.</p>'}
    ${host ? `<div class="td-mbtns"><button class="btn td-big-btn co" data-td="begin">▶ Start with ${Math.min(4, ps.length)} player${ps.length === 1 ? '' : 's'}</button><button class="btn ghost" data-td="leave">Leave room</button></div>`
    : `<p class="td-lobbyinfo"><span class="sub small">Waiting for the host to start…</span></p><div class="td-mbtns"><button class="btn ghost" data-td="leave">Leave room</button></div>`}`);
}
/** Co-op in game: everyone's cash and status, gifts, and votes to remove a player. */
function showPlayers() {
  menuKind = 'players';
  const s = run.s; if (!s) { showMain(); return; }
  const here = new Set(coop.peers.map((p) => p.id)), hostId = coop.hostId;
  const rows = s.players.map((p) => {
    const me = p.id === run.me, gone = !!p.out, dc = !gone && !here.has(p.id);
    const status = gone ? 'Left the game' : dc ? `Disconnected · ${p.dcAt ? clock(REJOIN_MS - (Date.now() - p.dcAt)) : ''} to rejoin` : p.id === hostId ? '👑 Host' : 'Connected';
    const v = coop.votes[`${dc ? 'split' : 'kick'}:${p.id}`];
    const tally = v ? ` (${v.yes.length}/${v.need})` : '';
    const iVoted = !!v?.yes.includes(run.me);
    const acts = me || gone ? '' : `<div class="td-pacts">
      ${dc ? '' : `<button class="td-chip" data-td="gift" data-arg="${p.id}:100">Gift $100</button><button class="td-chip" data-td="gift" data-arg="${p.id}:500">$500</button><button class="td-chip" data-td="gift" data-arg="${p.id}:25%">25%</button>`}
      <button class="td-chip ${iVoted ? 'on' : ''} danger" data-td="vote" data-arg="${dc ? 'split' : 'kick'}:${p.id}" ${iVoted ? 'disabled' : ''}>${dc ? 'Vote: split their squad now' : 'Vote: kick & claim'}${tally}</button></div>`;
    return `<div class="td-prow ${gone ? 'out' : ''}" style="--pc:${PLAYER_COLORS[p.section] ?? '#888'}"><div class="td-pmain"><i></i><b>${esc(p.name)}${me ? ' (you)' : ''}</b><span>${money(p.cash)} · ${p.kills.toLocaleString('en-US')} kills</span></div><p class="sub small">${status}</p>${acts}</div>`;
  }).join('');
  openMenu(`<h2>Players</h2><p class="sub">Room <b>${esc(s.room ?? '')}</b>. A player who drops out has 5 minutes to rejoin; after that their cash and soldiers are shared out at random. A majority vote can share them out sooner (no coming back), or kick a player and claim theirs.</p>
    <div class="td-prows">${rows}</div><div class="td-mbtns"><button class="btn" data-td="resume">Back to the fight</button></div>`);
}
/** The play flow: map → difficulty → mode. For solo it starts a game; in a co-op lobby it sets the host's choice. */
let pick: { for: 'solo' | 'lobby'; map: MapId; diff: DiffId } = { for: 'solo', map: 'tour', diff: 'medium' };
const MEDAL_TAG: Record<DiffId, string> = { easy: 'E', medium: 'M', hard: 'H', harder: 'H+', hardest: 'H³', insane: '!' };
const medalsOn = (map: MapId, d?: DiffId) => run.wins.filter((k) => { const [m, dd] = k.split(':'); return m === map && (!d || dd === d); });
const partySide = () => pick.for === 'lobby' && coop.peers.length ? `<div class="td-party">${coop.peers.map((p, i) => `<div style="--pc:${PLAYER_COLORS[i] ?? '#888'}"><i></i><b>${esc(p.name)}</b></div>`).join('')}</div>` : '';
/** The map lists show one level at a time: Beginner, Intermediate, Advanced, Expert, or Classic (the rooftop). */
let mapTier = 'Beginner';
const tierOf = (id: string) => mazeDef(id)?.tier ?? 'Classic';
const TIER_TABS = [...TIERS, 'Classic'];
const tierTabs = (act: string) => `<div class="mp-tiers">${TIER_TABS.map((t) => `<button class="${mapTier === t ? 'on' : ''} t-${t.toLowerCase()}" data-td="${act}" data-arg="${t}">${t}<em>${MAPS.filter((m) => tierOf(m.id) === t).length}</em></button>`).join('')}</div>`;
function showMapPick() {
  menuKind = 'pick';
  if (!TIER_TABS.includes(mapTier)) mapTier = 'Beginner';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="pick-back" data-arg="${pick.for === 'lobby' ? 'lobby' : 'hub'}" aria-label="Back">↩</button><h2>Choose a map</h2></div>
    ${tierTabs('pick-tier')}
    <div class="td-mapgrid">${MAPS.filter((m) => tierOf(m.id) === mapTier).map((m) => {
      const won = new Set(medalsOn(m.id).map((k) => k.split(':')[1]));
      return `<button class="td-mapcard ${pick.map === m.id ? 'on' : ''}" data-td="pick-map" data-arg="${m.id}" style="--mc:${m.color}"><img class="td-mapimg" src="${mapPreview(m.id)}" alt="">
        <b>${esc(m.name)}</b><span class="td-mapdesc">${esc(m.desc)}</span><span class="td-maptags">${(m.mazeTags ?? m.tags).map((t) => `<i>${esc(t)}</i>`).join('')}</span>
        <span class="td-medals">${DIFFS.map((d) => `<i class="${won.has(d.id) ? `on m-${d.id}` : ''}" title="${d.name}">${MEDAL_TAG[d.id]}</i>`).join('')}</span></button>`;
    }).join('')}</div>${partySide()}`);
}
function showDiffPick() {
  menuKind = 'pick';
  const m = MAPS.find((x) => x.id === pick.map)!;
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="pick-back" data-arg="map" aria-label="Back">↩</button><h2>${esc(m.name)}</h2></div>
    <div class="td-diffcards">${DIFFS.map((d) => {
      const won = medalsOn(pick.map, d.id).length, std = run.wins.includes(winKey(pick.map, d.id, 'standard'));
      return `<button class="td-diffcard d-${d.id}" data-td="pick-diff" data-arg="${d.id}"><span class="td-dmedal ${std ? 'on' : ''}">🏅</span><b>${d.name}</b><span>${d.waves} waves · ${d.lives} lives</span>
        <em>Reward 💰${DIFF_BOUNTY[d.id]}</em>${won ? `<small>${won}/${modesFor(d.id).length} medals</small>` : ''}</button>`;
    }).join('')}</div>${partySide()}`);
}
function showModePick() {
  menuKind = 'pick';
  const d = diffDef(pick.diff), ladder = modesFor(pick.diff), sand = modeDef('sandbox');
  const card = (md: ReturnType<typeof modeDef>) => {
    const won = run.wins.includes(winKey(pick.map, pick.diff, md.id));
    const reward = md.sandbox ? 'No rewards' : `Reward 💰${md.id === 'standard' ? DIFF_BOUNTY[pick.diff] : md.bounty}`;
    return `<button class="td-modecard ${md.sandbox ? 'sand' : ''}" data-td="pick-mode" data-arg="${md.id}"><span class="td-mic">${md.icon}${won ? '<i>🏅</i>' : ''}</span><b>${esc(md.name)}</b><span>${esc(md.desc)}</span><em>${reward}</em></button>`;
  };
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="pick-back" data-arg="diff" aria-label="Back">↩</button><h2>${d.name}</h2></div>
    <p class="sub">${d.waves} waves, ${d.lives} lives${d.price !== 1 ? `, prices ×${d.price}` : ''}. Beat the final wave for a medal on ${esc(MAPS.find((x) => x.id === pick.map)!.name)}.</p>
    <div class="td-ladder">${ladder.map(card).join('<span class="td-arrow">›</span>')}</div>
    <div class="td-ladder sandrow">${card(sand)}</div>${partySide()}`);
}
/** A soldier's page: its XP, stats, and the 3×5 upgrade grid. Tiers 1–2 are always open; tiers 3–5 are unlocked here
 * with that soldier's XP (earned from its kills). Tap a tier to read it. */
let infoTier: [number, number] | null = null;
function showInfo(cls: ClassId) {
  menuKind = 'info';
  const d = soldierDef(cls), diff = run.s ? run.diff : diffDef('medium'), st = baseStats(cls, [0, 0, 0]);
  const xp = run.soldierXp(cls), open = run.levelOk(cls);
  const tile = (p: number, k: number) => {
    const t = d.paths![p].tiers[k], unlocked = run.tierOpen(cls, p, k), canBuy = !unlocked && run.tierOpen(cls, p, k - 1) && xp >= unlockXp(cls, k);
    const sel = infoTier && infoTier[0] === p && infoTier[1] === k;
    return `<button class="ti-tile ${unlocked ? 'open' : 'shut'} ${k === 4 ? 'ult' : ''} ${sel ? 'sel' : ''}" data-td="tier" data-arg="${cls}:${p}:${k}"><span class="ti-pic">${tierPic(cls, t.mods)}</span><b>${esc(t.name)}</b>${fxChips(t.mods, 2)}
      ${unlocked ? `<s>${money(price(t.cost, diff))}</s>` : `<em class="${canBuy ? 'can' : ''}">🔒 ${unlockXp(cls, k).toLocaleString('en-US')} XP</em>`}</button>`;
  };
  const grid = d.paths ? d.paths.map((p, i) => `<div class="ti-row"><span class="ti-pname">${esc(p.name)}</span>${[0, 1, 2, 3, 4].map((k) => tile(i, k)).join('')}</div>`).join('') : '';
  let detail = '';
  if (infoTier && d.paths) {
    const [p, k] = infoTier, t = d.paths[p].tiers[k], unlocked = run.tierOpen(cls, p, k), prevOpen = run.tierOpen(cls, p, k - 1), c = unlockXp(cls, k);
    detail = `<div class="ti-detail"><span class="ti-pic big">${tierPic(cls, t.mods)}</span><div><b>${esc(t.name)}${k === 4 ? ' <em>ULTIMATE</em>' : ''}</b>${fxChips(t.mods, 8).replace('<span class="fx-chips">', `<span class="fx-chips">${pathDps(cls, p, k)}`)}<span>${esc(t.desc)}</span><small>Path ${p + 1} · tier ${k + 1} · ${money(price(t.cost, diff))} in game</small></div>
      ${unlocked ? '<span class="good">Unlocked</span>' : `<button class="btn ${xp >= c && prevOpen ? '' : 'ghost'}" data-td="unlock" data-arg="${cls}:${p}:${k}" ${xp >= c && prevOpen ? '' : 'disabled'}>${prevOpen ? `Unlock · ${c.toLocaleString('en-US')} XP` : 'Unlock the tier before'}</button>`}</div>`;
  }
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="info-close" aria-label="Back">↩</button><h2>${esc(name(cls))} <span class="ti-xp">XP: ${xp.toLocaleString('en-US')}</span></h2></div>
    <div class="ti-top"><img class="px" src="${unitPic(cls)}" alt=""><div><p class="sub">${esc(d.desc)} · ${money(price(d.cost, diff))}</p>
      <p class="ti-unlock">${open ? '✅ Unlocked' : `🔒 Unlocks at account level ${d.level} (you're level ${run.level})`}</p>
      <div class="kills ti-stats">${`<div><b>${fmtDps(dpsOf(st))}</b><span>DPS</span></div><div><b>${st.dmg}</b><span>damage</span></div><div><b>${st.rate.toFixed(1)}</b><span>shots / s</span></div><div><b>${Math.round(st.range * 100)}%</b><span>range</span></div><div><b>${st.targets}</b><span>pierce</span></div>`}</div>
      <p class="ti-tags">${[st.detect ? '👁️ Sees stealth' : '🙈 Can\'t see stealth', st.blast ? '💥 Explosive (breaks armour, not Black)' : st.ap ? '🛡️ Breaks armour' : '⛔ Can\'t break armour'].join(' · ')}</p></div></div>
    <p class="sub small">Tiers 1–2 are always open; ${esc(name(cls))} XP unlocks tiers 3–5. On maze maps each soldier earns XP for its own kills; on Rooftop Classic every zombie killed earns XP, shared equally between the kinds of soldier you have on the roof (4 Riflemen and 1 Shotgunner split it 50/50). In a game, take one path to its ultimate and a second to tier 2.</p>
    <div class="ti-grid">${grid}</div>${detail}`);
}
function showRunMenu() {
  if (!run.s) return;
  menuKind = 'run'; menuReopen = showRunMenu;
  openMenu(`<h2>${run.diff.name}${run.mode.id !== "standard" ? ` · ${esc(run.mode.name)}` : ""}</h2><p class="sub">${esc(MAPS.find((m) => m.id === (run.s!.map ?? "tour"))!.name)} · wave ${run.s.wave} · ${run.s.lives} lives · ${money(run.myCash)}</p>
    <div class="td-mbtns"><button class="btn" data-td="resume">Resume</button>${run.coop ? `<button class="btn ghost" data-td="players">👥 Players</button>` : ''}${run.mirror ? '' : `<button class="btn ghost" data-td="restart">Restart</button>`}<button class="btn ghost danger" data-td="quit">${run.coop ? 'Leave game' : 'Quit to menu'}</button></div>
    ${jukebox()}`);
}
function showLost() {
  const s = run.s; if (!s) return;
  menuKind = 'end';
  const best = run.profile.best[s.diff] ?? 0;
  openMenu(`<h2 class="bad">Overrun</h2><p class="td-big">Wave <b>${s.wave}</b></p><p class="sub">${run.diff.name} · best ${best} waves cleared · ${s.kills.toLocaleString('en-US')} kills</p>
    <div class="td-mbtns">${run.mirror ? '<p class="sub small">Waiting for the host…</p>' : '<button class="btn" data-td="restart">Play again</button>'}<button class="btn ghost" data-td="to-menu">${run.coop ? 'Leave' : 'Menu'}</button></div>`);
}
function showWon() {
  const s = run.s; if (!s) return;
  menuKind = 'end';
  sfx.hordeWon();
  openMenu(`<h2 class="good">Victory! 🏅</h2><p class="td-big">${run.diff.name} medal</p><p class="sub">You held the street for ${run.diff.waves} waves with ${s.lives} lives left. Keep going for as long as the roof holds, or take the medal home.</p>
    <div class="td-mbtns"><button class="btn" data-td="endless">Keep going</button><button class="btn ghost" data-td="to-menu">Menu</button></div>`);
}
