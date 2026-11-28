// Tower defense interface: the HUD (cash, lives, wave), the dock under the battlefield (Start wave, speed, the soldier
// shop, and a selected soldier's three upgrade paths), the difficulty menu and the end-of-run cards.
// Flow: tap an empty rooftop slot, then a soldier card (or a card, then a slot). Tap a soldier to upgrade it.
import type { ClassId } from '../core/model.ts';
import { game } from '../core/state.ts';
import { run, SPEEDS, TARGETING, AUTO_BONUS, type Placed, type Targeting } from '../core/td/run.ts';
import { DIFFS, MAPS, SOLDIERS, diffDef, soldierDef, type DiffId, type MapId } from '../core/td/data.ts';
import { baseStats, canUpgrade, price } from '../core/td/rules.ts';
import { classIcon } from '../game/art.ts';
import { titleUp } from './title.ts';
import * as sfx from '../audio/sfx.ts';
import { log } from '../core/log.ts';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const money = (n: number) => `$${Math.floor(n).toLocaleString('en-US')}`;
type Scene = { tdSel: number; tdPlacing: boolean; tdStartWave(): void; tdInfo(): { phase: string; n: number; left: number } };
const scene = () => (window as unknown as { zscene?: Scene }).zscene;
const TARGET_NAME: Record<Targeting, string> = { first: 'First', last: 'Last', strong: 'Strong', close: 'Close' };

/** The selected rooftop slot (-1: none) and the soldier picked in the shop before a slot (null: none). */
let sel = -1;
let pending: ClassId | null = null;
let dockSig = '';
let menuUp = false;
/** The dock's tab: soldiers to place, street gadgets, or heroes. */
type DockTab = 'soldiers' | 'gadgets' | 'heroes';
let dockTab: DockTab = 'soldiers';

export function initTD() {
  document.body.classList.add('td');
  const hud = $('#hud');
  const h = document.createElement('div');
  h.id = 'tdhud';
  h.innerHTML = `<span class="th-cash" title="Cash"><b id="th-cash">$0</b></span><span class="th-lives" title="Lives"><i>♥</i><b id="th-lives">0</b></span><span class="th-wave" title="Wave"><i>WAVE</i><b id="th-wave">1</b></span>
    <button class="th-menu" data-td="menu" aria-label="Run menu">☰</button><button class="th-set" data-action="settings" aria-label="Settings">⚙</button>`;
  hud.prepend(h);
  const dock = document.createElement('div');
  dock.id = 'tddock';
  $('#app').appendChild(dock);
  const modal = document.createElement('div');
  modal.id = 'tdmodal'; modal.hidden = true;
  document.body.appendChild(modal);
  document.addEventListener('click', onClick);
  game.on((evt, data) => { if (evt === 'td-slot') tapSlot(data as number); });
  run.on((evt) => {
    if (evt === 'lost') window.setTimeout(showLost, 2400);
    if (evt === 'won') window.setTimeout(showWon, 1600);
    if (evt === 'sell' || evt === 'start' || evt === 'quit') { sel = -1; pending = null; }
    dockSig = '';
  });
  window.setInterval(tick, 150);
  // the jukebox: every song is yours from the start in this mode
  game.s.tracks = [...new Set([...(game.s.tracks ?? []), ...sfx.SOUNDTRACKS.map((t) => t.id).filter((id) => id !== 'classic')])];
  sfx.setSoundtrack(sfx.savedSoundtrack(), false);
}

// ---------- taps ----------
function tapSlot(i: number) {
  if (!run.active || menuUp) return;
  if (i < 0) { sel = -1; pending = null; }
  else if (run.soldierAt(i)) { sel = sel === i ? -1 : i; pending = null; sfx.click(); }
  else if (pending) { const u = run.place(pending, i); if (u) { sfx.buy(); sel = i; pending = null; } else { sfx.denied(); sel = i; } }
  else { sel = sel === i ? -1 : i; sfx.click(); }
  dockSig = '';
  tick();
}
function onClick(e: Event) {
  const el = (e.target as Element).closest<HTMLElement>('[data-td]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const a = el.dataset.td!, arg = el.dataset.arg ?? '';
  log('tap', `td ${a} ${arg}`);
  const u = sel >= 0 ? run.soldierAt(sel) : undefined;
  switch (a) {
    case 'go': scene()?.tdStartWave(); sfx.click(); break;
    case 'speed': run.speed = SPEEDS[(SPEEDS.indexOf(run.speed) + 1) % SPEEDS.length]; sfx.click(); break;
    case 'auto': run.autoWave = !run.autoWave; sfx.click(); break;
    case 'tab': dockTab = arg as DockTab; sel = -1; pending = null; sfx.click(); break;
    case 'card': {
      const cls = arg as ClassId;
      if (soldierDef(cls).soon) { sfx.denied(); break; }
      if (sel >= 0 && !run.soldierAt(sel)) { if (run.place(cls, sel)) sfx.buy(); else sfx.denied(); }
      else { pending = pending === cls ? null : cls; sel = -1; sfx.click(); }
      break;
    }
    case 'up': if (u && run.upgrade(u.id, Number(arg))) sfx.buy(); else sfx.denied(); break;
    case 'target': if (u) { const i = TARGETING.indexOf(u.target); run.setTarget(u.id, TARGETING[(i + 1) % TARGETING.length]); sfx.click(); } break;
    case 'sell': if (u) { run.sell(u.id); sfx.buy(); } break;
    case 'close': sel = -1; pending = null; sfx.click(); break;
    case 'menu': showRunMenu(); break;
    case 'diff': closeMenu(); run.start(arg as DiffId, pickedMap); sfx.startSting(); break;
    case 'map': pickedMap = arg as MapId; sfx.click(); showPlay(); break;
    case 'song': sfx.setSoundtrack(arg as sfx.SoundtrackId); if (!sfx.soundPrefs().music) sfx.setMusic(true); sfx.click(); if (menuReopen) menuReopen(); break;
    case 'info': showInfo(arg as ClassId); break;
    case 'info-close': if (run.s && !run.s.over) closeMenu(); else showPlay(); break;
    case 'resume': closeMenu(); break;
    case 'restart': { const d = run.s?.diff ?? 'medium'; closeMenu(); run.start(d); break; }
    case 'quit': closeMenu(); run.quit(); showPlay(); break;
    case 'endless': closeMenu(); break;
    case 'to-menu': closeMenu(); run.quit(); showPlay(); break;
  }
  dockSig = '';
  tick();
}

// ---------- HUD and dock, refreshed in place ----------
function tick() {
  if (!titleUp() && !run.s && !menuUp) showPlay();   // (a run that just ended keeps its end card up)
  const sc = scene();
  if (sc) { sc.tdSel = sel; sc.tdPlacing = !!pending || (sel >= 0 && !run.soldierAt(sel)); }
  const s = run.s;
  $('#th-cash').textContent = money(s?.cash ?? 0);
  $('#th-lives').textContent = String(s?.lives ?? 0);
  $('#th-wave').textContent = s ? (s.won ? `${s.wave} ∞` : `${s.wave}/${run.diff.waves}`) : '–';
  $('#tdhud').classList.toggle('low', !!s && s.lives <= run.diff.lives * 0.25);
  const dock = $('#tddock');
  const info = sc?.tdInfo();
  const html = s ? dockHtml(info) : '';
  if (html !== dockSig) { dockSig = html; dock.innerHTML = html; }
}
function dockHtml(info: ReturnType<Scene['tdInfo']> | undefined) {
  const s = run.s!, brk = info?.phase === 'break', over = info?.phase === 'over';
  const status = over ? '<b class="bad">Overrun</b>' : brk ? `<b>Wave ${s.wave}</b><span>${s.wave % 10 === 0 ? 'Boss wave next' : 'Get ready'}</span>` : `<b>Wave ${s.wave}</b><span>${info?.left ?? 0} left</span>`;
  const go = brk ? `<button class="btn td-go ${s.wave % 10 === 0 ? 'boss' : ''}" data-td="go">▶ ${run.autoWave ? 'Go now' : `Start wave ${s.wave}`}</button>` : '';
  const top = `<div class="td-top"><div class="td-status">${status}</div>
    <button class="td-speed ${run.autoWave ? 'on' : ''}" data-td="auto" aria-pressed="${run.autoWave}" title="Auto waves: each wave starts by itself, and cash is worth ${Math.round(AUTO_BONUS * 100)}% more">AUTO${run.autoWave ? ` +${Math.round(AUTO_BONUS * 100)}%` : ''}</button>
    <button class="td-speed ${run.speed > 1 ? 'on' : ''}" data-td="speed" aria-label="Game speed">${run.speed > 1 ? '⏩' : '▶'} ${run.speed}×</button>${go}</div>`;
  const u = sel >= 0 ? run.soldierAt(sel) : undefined;
  if (u) return top + soldierPanel(u);
  const tabs = `<div class="td-tabs" role="tablist">${(['soldiers', 'gadgets', 'heroes'] as DockTab[]).map((t) => `<button class="${dockTab === t ? 'on' : ''}" data-td="tab" data-arg="${t}" role="tab" aria-selected="${dockTab === t}">${{ soldiers: 'Soldiers', gadgets: 'Gadgets', heroes: 'Heroes' }[t]}</button>`).join('')}</div>`;
  return top + tabs + (dockTab === 'gadgets' ? gadgetsHtml() : dockTab === 'heroes' ? heroesHtml() : shopHtml());
}
function shopHtml() {
  const hint = pending ? `Tap an empty rooftop slot to place the ${esc(name(pending))}` : sel >= 0 ? 'Pick a soldier for this slot' : run.s!.soldiers.length ? '' : 'Tap a rooftop slot, then a soldier (or a soldier, then a slot)';
  const cards = SOLDIERS.map((d) => {
    const c = run.placeCost(d.cls), can = !d.soon && run.canAfford(c);
    return `<div class="td-cardw"><button class="td-card ${d.soon ? 'soon' : can ? 'can' : ''} ${pending === d.cls ? 'on' : ''}" data-td="card" data-arg="${d.cls}" title="${esc(d.desc)}">
      <img class="px" src="${classIcon(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>${d.soon ? `🔒 Level ${d.level}` : money(c)}</span></button><button class="td-info" data-td="info" data-arg="${d.cls}" aria-label="About the ${esc(name(d.cls))}">i</button></div>`;
  }).join('');
  return `${hint ? `<p class="td-hint">${hint}</p>` : ''}<div class="td-shop">${cards}</div>`;
}
/** Street gadgets and heroes are coming (docs/td-design.md); their tabs show what's on the way. */
const GADGETS: [string, string, string][] = [
  ['🪢', 'Barbed Wire', 'Slows and cuts zombies; wears out'], ['🛢️', 'Oil Slick', 'Slows; a Pyro sets it on fire'], ['🗑️', 'Junk Pile', 'Blocks a lane to funnel zombies'],
  ['🗼', 'Watch Tower', 'A platform up the road for 2 soldiers'], ['💣', 'Landmine', 'One big blast'], ['🔦', 'Floodlight', 'Reveals fog, +crit nearby'], ['🧱', 'Sandbags', 'Soaks the first leaks of a wave'],
];
const HEROES: [string, string, string][] = [
  ['💼', 'Chad from Finance', 'Never shoots. Interest on your cash, paperwork stuns, Depreciation'], ['✝️', 'Father Mercy', 'Collects souls: Heaven (heal, slow) or Hell (hellfire) path'],
  ['🎖️', 'General Kane', 'RPG blasts, a damage aura, Airstrike'], ['🎯', 'Ghost', 'Sniper hero built to drop bosses'], ['🎧', 'DJ Rot', 'The party zombie switches sides: bass drops stun everything'],
];
const soonList = (items: [string, string, string][], foot: string) => `<div class="td-soon">${items.map(([i, n, d]) => `<div class="td-sitem"><span>${i}</span><div><b>${esc(n)}</b><em>${esc(d)}</em></div></div>`).join('')}</div><p class="td-hint">${foot}</p>`;
function gadgetsHtml() { return soonList(GADGETS, 'Coming in a later update: gadgets go on the street.'); }
function heroesHtml() { return soonList(HEROES, 'Coming in a later update: one hero per player, levelling up during the run.');
}
function name(cls: ClassId) { return ({ pistol: 'Pistoleer', bow: 'Hunter', shotgun: 'Shotgunner', rifle: 'Rifleman', sniper: 'Sniper', flamer: 'Pyro', grenade: 'Grenadier', mg: 'Machine Gunner', drone: 'Drone Op', rail: 'Railgunner', mortar: 'Mortar', tesla: 'Tesla' } as Record<ClassId, string>)[cls]; }
function soldierPanel(u: Placed) {
  const d = soldierDef(u.cls);
  const head = `<div class="td-uhead"><img class="px" src="${classIcon(u.cls)}" alt=""><div class="td-uname"><b>${esc(name(u.cls))} <button class="td-info in" data-td="info" data-arg="${u.cls}" aria-label="Upgrade paths">i</button></b><span>${u.kills.toLocaleString('en-US')} kills</span></div>
    <button class="td-chip" data-td="target" title="Who it shoots first">🎯 ${TARGET_NAME[u.target]}</button>
    <button class="td-chip sell" data-td="sell">Sell ${money(run.sellValue(u))}</button><button class="td-x" data-td="close" aria-label="Close">✕</button></div>`;
  const rows = d.paths!.map((p, i) => {
    const tier = u.tiers[i], pips = [0, 1, 2, 3, 4].map((k) => `<i class="${k < tier ? 'on' : ''}"></i>`).join('');
    const rule = canUpgrade(u.tiers, i);
    let btn: string;
    if (tier >= 5) btn = `<button class="td-up done" disabled><b>${esc(p.tiers[4].name)}</b><span>✓ Max</span></button>`;
    else if (!rule.ok) btn = `<button class="td-up locked" disabled><b>${esc(p.tiers[tier].name)}</b><span>🔒 ${esc(rule.why ?? '')}</span></button>`;
    else { const c = run.upgradeCost(u, i), can = run.canAfford(c); btn = `<button class="td-up ${can ? 'can' : ''} ${tier === 4 ? 'ult' : ''}" data-td="up" data-arg="${i}" ${can ? '' : 'disabled'} title="${esc(p.tiers[tier].desc)}"><b>${esc(p.tiers[tier].name)}</b><span>${money(c)}</span></button>`; }
    const now = tier ? p.tiers[tier - 1].name : 'Not started';
    const next = tier < 5 ? p.tiers[tier].desc : p.tiers[4].desc;
    return `<div class="td-path ${rule.ok || tier ? '' : 'shut'}"><div class="td-pinfo"><span class="td-pname">${esc(p.name)} <em>${esc(now)}</em></span><span class="td-pips">${pips}</span><span class="td-pdesc">${esc(next)}</span></div>${btn}</div>`;
  }).join('');
  return head + `<div class="td-paths">${rows}</div>`;
}

// ---------- menus ----------
let pickedMap: MapId = run.profile.map ?? 'tour';
/** Redraws the open menu after a jukebox pick (so the playing song is marked). */
let menuReopen: (() => void) | null = null;
function openMenu(html: string) { const m = $('#tdmodal'); m.innerHTML = `<div class="td-mcard" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; menuUp = true; }
function closeMenu() { $('#tdmodal').hidden = true; menuUp = false; menuReopen = null; }
function jukebox() {
  const cur = sfx.currentSoundtrack();
  return `<h4>Jukebox</h4><div class="td-songs">${sfx.SOUNDTRACKS.map((t) => `<button class="${t.id === cur ? 'on' : ''}" data-td="song" data-arg="${t.id}"><b>${t.id === cur ? '♫ ' : ''}${esc(t.name)}</b><span>${esc(t.by.split(' · ')[0])}</span></button>`).join('')}</div>`;
}
function showPlay() {
  const p = run.profile;
  menuReopen = showPlay;
  openMenu(`<h2>Hold the street</h2>
    <h4>Map</h4><div class="td-maps">${MAPS.map((m) => `<button class="${pickedMap === m.id ? 'on' : ''}" data-td="map" data-arg="${m.id}" style="--mc:${m.color}"><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></button>`).join('')}</div>
    <h4>Difficulty</h4><p class="sub small">Survive to the final wave for a medal.</p>
    <div class="td-diffs">${DIFFS.map((d) => `<button class="td-diff ${d.ready ? '' : 'soon'}" data-td="diff" data-arg="${d.id}" ${d.ready ? '' : 'disabled'}>
      <b>${d.name}${p.medals.includes(d.id) ? ' 🏅' : ''}</b><span>${d.ready ? `${d.waves} waves · ${d.lives} lives` : 'Coming soon'}</span>${p.best[d.id] ? `<em>Best: wave ${p.best[d.id]}</em>` : ''}</button>`).join('')}</div>
    <h4>Soldiers</h4><div class="td-roster">${SOLDIERS.map((d) => `<button data-td="info" data-arg="${d.cls}" class="${d.soon ? 'soon' : ''}"><img class="px" src="${classIcon(d.cls)}" alt=""><span>${esc(name(d.cls))}</span></button>`).join('')}</div>
    ${jukebox()}`);
}
/** Everything about one soldier type: what it does, its stats, all three paths tier by tier, and how it unlocks. */
function showInfo(cls: ClassId) {
  const d = soldierDef(cls), diff = run.s ? run.diff : diffDef('medium'), st = baseStats(cls, [0, 0, 0]);
  const stat = (k: string, v: string) => `<div><b>${v}</b><span>${k}</span></div>`;
  const unlock = d.level <= 1 ? 'Unlocked from the start' : `Will unlock at account level ${d.level} once XP arrives (open to everyone until then)`;
  const paths = d.paths ? d.paths.map((p, i) => `<div class="ti-path"><h5>Path ${i + 1}: ${esc(p.name)}</h5>${p.tiers.map((t, k) => `<div class="ti-tier ${k === 4 ? 'ult' : ''}"><i>${k + 1}</i><div><b>${esc(t.name)}${k === 4 ? ' <em>ULTIMATE</em>' : ''}</b><span>${esc(t.desc)}</span></div><s>${money(price(t.cost, diff))}</s></div>`).join('')}</div>`).join('')
    : '<p class="sub">Its three upgrade paths arrive in the next update.</p>';
  openMenu(`<div class="ti-head"><img class="px" src="${classIcon(cls)}" alt=""><div><h2>${esc(name(cls))}</h2><p class="sub">${esc(d.desc)} · ${money(price(d.cost, diff))}</p></div></div>
    <p class="ti-unlock">${d.level <= 1 ? '✅' : '⭐'} ${unlock}</p>
    <div class="kills ti-stats">${stat('damage', String(st.dmg))}${stat('shots / s', st.rate.toFixed(1))}${stat('range', `${Math.round(st.range * 100)}%`)}${stat('hits', String(st.targets))}</div>
    <p class="sub small">Upgrade one path all the way to its ultimate (tier 5) and a second path up to tier 2. The third stays closed.${run.s ? ` Prices on ${diff.name}.` : ' Prices on Medium.'}</p>
    ${paths}<div class="td-mbtns"><button class="btn" data-td="info-close">Back</button></div>`);
}
function showRunMenu() {
  if (!run.s) return;
  menuReopen = showRunMenu;
  openMenu(`<h2>${run.diff.name}</h2><p class="sub">${esc(MAPS.find((m) => m.id === (run.s!.map ?? 'tour'))!.name)} · wave ${run.s.wave} · ${run.s.lives} lives · ${money(run.s.cash)}</p>
    <div class="td-mbtns"><button class="btn" data-td="resume">Resume</button><button class="btn ghost" data-td="restart">Restart</button><button class="btn ghost danger" data-td="quit">Quit to menu</button></div>
    ${jukebox()}`);
}
function showLost() {
  const s = run.s; if (!s) return;
  const best = run.profile.best[s.diff] ?? 0;
  openMenu(`<h2 class="bad">Overrun</h2><p class="td-big">Wave <b>${s.wave}</b></p><p class="sub">${run.diff.name} · best ${best} waves cleared · ${s.kills.toLocaleString('en-US')} kills</p>
    <div class="td-mbtns"><button class="btn" data-td="restart">Play again</button><button class="btn ghost" data-td="to-menu">Menu</button></div>`);
}
function showWon() {
  const s = run.s; if (!s) return;
  sfx.hordeWon();
  openMenu(`<h2 class="good">Victory! 🏅</h2><p class="td-big">${run.diff.name} medal</p><p class="sub">You held the street for ${run.diff.waves} waves with ${s.lives} lives left. Keep going for as long as the roof holds, or take the medal home.</p>
    <div class="td-mbtns"><button class="btn" data-td="endless">Keep going</button><button class="btn ghost" data-td="to-menu">Menu</button></div>`);
}
