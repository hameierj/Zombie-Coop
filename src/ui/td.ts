// Tower defense interface: the HUD (cash, lives, wave), the dock under the battlefield (Start wave, speed, the soldier
// shop, and a selected soldier's three upgrade paths), the difficulty menu and the end-of-run cards.
// Flow: tap an empty rooftop slot, then a soldier card (or a card, then a slot). Tap a soldier to upgrade it.
// The main menu leads to solo play or co-op (host a room, join with a code, rejoin after a drop; see coop.ts).
import type { ClassId } from '../core/model.ts';
import { game } from '../core/state.ts';
import { run, SPEEDS, TARGETING, AUTO_BONUS, type Placed, type Targeting } from '../core/td/run.ts';
import { CATEGORIES, DIFFS, DIFF_BOUNTY, MAPS, SOLDIERS, unlockXp, diffDef, modeDef, modesFor, soldierDef, type DiffId, type MapId, type ModeId } from '../core/td/data.ts';
import { baseStats, canUpgrade, price } from '../core/td/rules.ts';
import { classIcon, gunIcon } from '../game/art.ts';
import { titleUp } from './title.ts';
import * as sfx from '../audio/sfx.ts';
import { log } from '../core/log.ts';
import { coop, myName, setMyName } from './coop.ts';
import { winKey, xpForLevel } from '../core/td/run.ts';
import { KNOWLEDGE, KNOW_CATS, RESPEC_BOUNTY, knowOpen, type KnowCat } from '../core/td/knowledge.ts';
import { PLAYER_COLORS } from '../core/td/run.ts';
import { REJOIN_MS } from '../core/td/net.ts';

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
/** Which menu is open (so co-op updates can redraw the lobby or the players list). */
let menuKind = '';
/** A short message in the dock (e.g. tapping someone else's section). */
let flash = { text: '', until: 0 };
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
  const hub = document.createElement('div');
  hub.id = 'tdhub'; hub.hidden = true;
  document.body.appendChild(hub);
  const modal = document.createElement('div');
  modal.id = 'tdmodal'; modal.hidden = true;
  document.body.appendChild(modal);
  document.addEventListener('click', onClick);
  game.on((evt, data) => { if (evt === 'td-slot') tapSlot(data as number); });
  coop.init();
  coop.onChange(() => {
    if (!coop.inRoom && !run.s) { if (menuKind === 'lobby' || menuKind === 'players') closeMenu(); renderHub(); return; }   // left, kicked or turned away: back to the hub (with the reason)
    if (menuUp && menuKind === 'lobby') showLobby(); else if (menuUp && menuKind === 'players') showPlayers(); else if (menuUp && menuKind === 'main') showMain();
  });
  document.addEventListener('change', (e) => { const el = e.target as HTMLInputElement; if (el.id === 'td-name') setMyName(el.value.trim() || 'Player'); });
  run.on((evt) => {
    if (evt === 'start') closeMenu();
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
  else if (!run.canBuildAt(i)) { const o = run.slotOwner(i); flash = { text: o ? `That's ${o.name}'s section of the roof` : 'Nobody can build there', until: performance.now() + 1800 }; sel = -1; sfx.denied(); }
  else if (pending) { const u = run.place(pending, i); if (u || run.mirror) { sfx.buy(); sel = i; pending = null; } else { sfx.denied(); sel = i; } }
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
      if (sel >= 0 && !run.soldierAt(sel)) { if (run.place(cls, sel) || run.mirror) sfx.buy(); else sfx.denied(); }
      else { pending = pending === cls ? null : cls; sel = -1; sfx.click(); }
      break;
    }
    case 'up': if (u && run.upgrade(u.id, Number(arg))) sfx.buy(); else sfx.denied(); break;
    case 'target': if (u) { const i = TARGETING.indexOf(u.target); run.setTarget(u.id, TARGETING[(i + 1) % TARGETING.length]); sfx.click(); } break;
    case 'sell': if (u) { run.sell(u.id); sfx.buy(); } break;
    case 'close': sel = -1; pending = null; sfx.click(); break;
    case 'menu': showRunMenu(); break;
    case 'solo': pick = { for: 'solo', map: pickedMap, diff: 'medium' }; showMapPick(); break;
    case 'pick-map': pick.map = arg as MapId; pickedMap = pick.map; sfx.click(); showDiffPick(); break;
    case 'pick-diff': pick.diff = arg as DiffId; sfx.click(); showModePick(); break;
    case 'pick-back': if (arg === 'map') showMapPick(); else if (arg === 'diff') showDiffPick(); else if (pick.for === 'lobby') showLobby(); else renderHub(), closeMenu(); break;
    case 'pick-mode': {
      const mode = arg as ModeId, diff = modeDef(mode).sandbox ? pick.diff : pick.diff;
      if (pick.for === 'lobby') { coop.setLobby({ map: pick.map, diff, mode }); showLobby(); break; }
      closeMenu(); run.start(diff, pick.map, undefined, undefined, mode); sfx.startSting(); break;
    }
    case 'lobby-pick': pick = { for: 'lobby', map: coop.lobby.map, diff: coop.lobby.diff }; showMapPick(); break;
    case 'main': closeMenu(); renderHub(); break;
    case 'coop-menu': showCoopMenu(); break;
    case 'roster': showRoster(); break;
    case 'heroes': showSoonCard('Heroes', HEROES, 'Coming soon: one hero per player, levelling up during the run.'); break;
    case 'gadgets': showSoonCard('Gadgets', GADGETS, 'Coming soon: gadgets go on the street.'); break;
    case 'records': showRecords(); break;
    case 'jukebox': showJukebox(); break;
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
    case 'info': infoTier = null; showInfo(arg as ClassId); break;
    case 'tier': { const [c, p, k] = arg.split(':'); infoTier = [Number(p), Number(k)]; showInfo(c as ClassId); break; }
    case 'unlock': { const [c, p, k] = arg.split(':'); if (run.unlockTier(c as ClassId, Number(p), Number(k))) sfx.allocate(); else sfx.denied(); showInfo(c as ClassId); break; }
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
  if (!titleUp() && !run.s) { renderHub(); if (!menuUp && coop.inRoom) showLobby(); } else hideHub();
  const sc = scene();
  if (sc) { sc.tdSel = sel; sc.tdPlacing = !!pending || (sel >= 0 && !run.soldierAt(sel)); }
  const s = run.s;
  $('#th-cash').textContent = money(run.myCash);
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
  const dc = s.players.find((p) => p.dcAt && !p.out);
  const note = performance.now() < flash.until ? flash.text : dc ? `⚠ ${dc.name} disconnected · ${clock(REJOIN_MS - (Date.now() - dc.dcAt!))} to rejoin` : '';
  const status = note ? `<b>Wave ${s.wave}</b><span class="warn">${esc(note)}</span>` : over ? '<b class="bad">Overrun</b>' : brk ? `<b>Wave ${s.wave}</b><span>${s.wave % 10 === 0 ? 'Boss wave next' : 'Get ready'}</span>` : `<b>Wave ${s.wave}</b><span>${info?.left ?? 0} left</span>`;
  const go = brk ? `<button class="btn td-go ${s.wave % 10 === 0 ? 'boss' : ''}" data-td="go">▶ ${run.autoWave ? 'Go now' : `Start wave ${s.wave}`}</button>` : '';
  const top = `<div class="td-top"><div class="td-status">${status}</div>
    ${run.coop ? `<button class="td-speed" data-td="players" aria-label="Players">👥 ${run.inGame.length}</button>` : ''}
    ${run.mirror ? `<span class="td-speed ro" title="The host sets the speed">${run.speed}×</span>` : `<button class="td-speed ${run.autoWave ? 'on' : ''}" data-td="auto" aria-pressed="${run.autoWave}" title="Auto waves: each wave starts by itself, and cash is worth ${Math.round(AUTO_BONUS * 100)}% more">AUTO${run.autoWave ? ` +${Math.round(AUTO_BONUS * 100)}%` : ''}</button>
    <button class="td-speed ${run.speed > 1 ? 'on' : ''}" data-td="speed" aria-label="Game speed">${run.speed > 1 ? '⏩' : '▶'} ${run.speed}×</button>`}${go}</div>`;
  const u = sel >= 0 ? run.soldierAt(sel) : undefined;
  if (u) return top + soldierPanel(u);
  const tabs = `<div class="td-tabs" role="tablist">${(['soldiers', 'gadgets', 'heroes'] as DockTab[]).map((t) => `<button class="${dockTab === t ? 'on' : ''}" data-td="tab" data-arg="${t}" role="tab" aria-selected="${dockTab === t}">${{ soldiers: 'Soldiers', gadgets: 'Gadgets', heroes: 'Heroes' }[t]}</button>`).join('')}</div>`;
  return top + tabs + (dockTab === 'gadgets' ? gadgetsHtml() : dockTab === 'heroes' ? heroesHtml() : shopHtml());
}
function shopHtml() {
  const hint = pending ? `Tap an empty rooftop slot to place the ${esc(name(pending))}` : sel >= 0 ? 'Pick a soldier for this slot' : run.s!.soldiers.length ? '' : 'Tap a rooftop slot, then a soldier (or a soldier, then a slot)';
  const cards = SOLDIERS.map((d) => {
    const c = run.placeCost(d.cls), banned = !run.allowed(d.cls), can = !d.soon && !banned && run.canAfford(c);
    if (!run.levelOk(d.cls)) return `<div class="td-cardw"><button class="td-card soon" disabled><img class="px" src="${classIcon(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>🔒 Level ${d.level}</span></button><button class="td-info" data-td="info" data-arg="${d.cls}" aria-label="About">i</button></div>`;
    if (banned) return `<div class="td-cardw"><button class="td-card soon" disabled title="Not in ${esc(run.mode.name)}"><img class="px" src="${classIcon(d.cls)}" alt=""><b>${esc(name(d.cls))}</b><span>🚫 ${esc(run.mode.name)}</span></button></div>`;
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
    ${run.mode.noSell ? '' : `<button class="td-chip sell" data-td="sell">Sell ${money(run.sellValue(u))}</button>`}<button class="td-x" data-td="close" aria-label="Close">✕</button></div>`;
  const rows = d.paths!.map((p, i) => {
    const tier = u.tiers[i], pips = [0, 1, 2, 3, 4].map((k) => `<i class="${k < tier ? 'on' : ''}"></i>`).join('');
    const rule = canUpgrade(u.tiers, i);
    let btn: string;
    if (tier >= 5) btn = `<button class="td-up done" disabled><b>${esc(p.tiers[4].name)}</b><span>✓ Max</span></button>`;
    else if (!rule.ok) btn = `<button class="td-up locked" disabled><b>${esc(p.tiers[tier].name)}</b><span>🔒 ${esc(rule.why ?? '')}</span></button>`;
    else if (!run.tierOpen(u.cls, i, tier)) btn = `<button class="td-up locked" disabled title="Unlock it on the Soldiers page with ${name(u.cls)} XP"><b>${esc(p.tiers[tier].name)}</b><span>🔒 ${unlockXp(u.cls, tier).toLocaleString('en-US')} XP</span></button>`;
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
function closeMenu() { $('#tdmodal').hidden = true; menuUp = false; menuReopen = null; menuKind = ''; }
function jukebox() {
  const cur = sfx.currentSoundtrack();
  return `<h4>Jukebox</h4><div class="td-songs">${sfx.SOUNDTRACKS.map((t) => `<button class="${t.id === cur ? 'on' : ''}" data-td="song" data-arg="${t.id}"><b>${t.id === cur ? '♫ ' : ''}${esc(t.name)}</b><span>${esc(t.by.split(' · ')[0])}</span></button>`).join('')}</div>`;
}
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
    ${coop.notice ? `<p class="hub-notice">${esc(coop.notice)}</p>` : ''}
    <div class="hub-side l">${rb('', '⚙️', 'Settings', 'sm', '', 'settings')}${rb('records', '🏅', 'Records', 'sm')}${rb('jukebox', '🎵', 'Jukebox', 'sm')}${rb('help', '❓', 'How to play', 'sm')}</div>
    <div class="hub-side r">${rejoin ? rb('rejoin', '↩️', `Rejoin ${rejoin}`, 'sm glow', rejoin) : ''}${rb('join-open', '🔑', 'Join code', 'sm')}${rb('maps', '🗺️', 'Maps', 'sm')}${rb('gadgets', '🧰', 'Gadgets', 'sm')}</div>
    <div class="hub-stage"><h1 class="hub-logo">ZOMBIE <span>CO-OP</span></h1>
      <div class="hub-squad">${stage.map((c, i) => `<img class="px" src="${classIcon(c)}" alt="" style="--d:${i * 0.23}s">`).join('')}</div><div class="hub-roof"></div></div>
    <div class="hub-bottom">
      ${rb('roster', `<img class="px" src="${classIcon('pistol')}" alt="">`, 'Soldiers', 'big')}
      ${rb('heroes', '🦸', 'Heroes', 'big new')}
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
let knowCat: KnowCat = 'infantry';
let knowSel = '';
function showKnowledge() {
  menuKind = 'know';
  const own = run.knowOwned;
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Command Knowledge</h2></div>
    <div class="kn-bar"><span class="kn-pts">📘 <b>${run.knowPoints}</b> point${run.knowPoints === 1 ? '' : 's'} to spend</span><span class="sub small">1 per account level · level ${run.level}</span></div>
    <div class="kn-cats">${KNOW_CATS.map((c) => { const have = KNOWLEDGE.filter((k) => k.cat === c.id && own.includes(k.id)).length; return `<button class="kn-cat" data-td="know-cat" data-arg="${c.id}" style="--cc:${c.color}"><span>${c.icon}</span><b>${c.name}</b><em>📘 ${have}/6</em></button>`; }).join('')}</div>
    <div class="kn-foot"><button class="td-chip ${run.knowOn ? 'on-g' : ''}" data-td="know-toggle">${run.knowOn ? '✅ Knowledge on' : '⬜ Knowledge off'}</button><span class="sub small">Applies in solo games.</span>
      <button class="td-chip" data-td="know-respec" ${own.length && run.bounty >= RESPEC_BOUNTY ? '' : 'disabled'}>♻️ Respec · 💰${RESPEC_BOUNTY}</button></div>`);
}
function showKnowCat() {
  menuKind = 'know';
  const c = KNOW_CATS.find((x) => x.id === knowCat)!, own = run.knowOwned;
  const node = (chain: 0 | 1, step: number) => {
    const k = KNOWLEDGE.find((x) => x.cat === knowCat && x.chain === chain && x.step === step)!;
    const has = own.includes(k.id), open = knowOpen(k.id, own), can = open && run.knowPoints > 0;
    return `<button class="kn-node ${has ? 'has' : can ? 'can' : open ? 'open' : 'shut'} ${knowSel === k.id ? 'sel' : ''}" data-td="know-node" data-arg="${k.id}" style="--cc:${c.color}"><span>${k.icon}</span><b>${esc(k.name)}</b></button>`;
  };
  const sel = KNOWLEDGE.find((x) => x.id === knowSel);
  const selHtml = sel ? `<div class="ti-detail"><div><b>${sel.icon} ${esc(sel.name)}</b><span>${esc(sel.desc)}</span></div>${own.includes(sel.id) ? '<span class="good">Learned</span>' : knowOpen(sel.id, own) ? (run.knowPoints ? `<button class="btn" data-td="know-node" data-arg="${sel.id}">Learn · 📘1</button>` : '<span class="sub small">No points left</span>') : '<span class="sub small">Learn the one above first</span>'}</div>` : '<p class="sub small">Tap a perk to read it, tap again to learn it.</p>';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="know" aria-label="Back">↩</button><h2>${c.icon} ${c.name} Knowledge</h2></div>
    <div class="kn-bar"><span class="kn-pts">📘 <b>${run.knowPoints}</b></span></div>
    <div class="kn-tree">${[0, 1].map((ch) => `<div class="kn-chain">${[0, 1, 2].map((st) => node(ch as 0 | 1, st)).join('<i class="kn-arrow">▼</i>')}</div>`).join('')}</div>${selHtml}`);
}
let rosterTab = 'infantry';
function showRoster() {
  menuKind = 'roster';
  const cat = CATEGORIES.find((c) => c.id === rosterTab) ?? CATEGORIES[0];
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="main" aria-label="Back">↩</button><h2>Soldiers</h2></div>
    <div class="td-rgrid">${cat.cls.map((c) => {
      const d = soldierDef(c), open = run.levelOk(c);
      return `<button class="td-rcard ${open ? '' : 'locked'}" data-td="info" data-arg="${c}" style="--cc:${cat.color}"><b>${esc(name(c))}</b><img class="px" src="${classIcon(c)}" alt="">
        <span>${open ? `XP: ${run.soldierXp(c).toLocaleString('en-US')}` : `🔒 Level ${d.level}`}</span></button>`;
    }).join('')}</div>
    <div class="td-cats">${CATEGORIES.map((c) => `<button class="${c.id === cat.id ? 'on' : ''}" data-td="rtab" data-arg="${c.id}" style="--cc:${c.color}"><img class="px" src="${classIcon(c.cls[0])}" alt=""><b>${c.name}</b></button>`).join('')}</div>`);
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
function showJukebox() { menuKind = 'jukebox'; menuReopen = showJukebox; openMenu(`<h2>Jukebox</h2>${jukebox()}<div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`); }
function showName() { menuKind = 'name'; openMenu(`<h2>Commander</h2><p class="sub">Level ${run.level} · ${run.xp.toLocaleString('en-US')} XP. Your name is what your squadmates see in co-op.</p>${nameBox()}<div class="td-mbtns"><button class="btn" data-td="main">Done</button></div>`); }
function showMaps() {
  menuKind = 'maps';
  openMenu(`<h2>Maps</h2><p class="sub">Pick a map when you start a game. City Tour moves to a new battleground after every boss.</p>
    <div class="td-maps col">${MAPS.map((m) => `<div class="td-mapi" style="--mc:${m.color}"><b>${esc(m.name)}</b><span>${esc(m.desc)}</span></div>`).join('')}</div>
    <div class="td-mbtns"><button class="btn ghost" data-td="main">Back</button></div>`);
}
function showHelp() {
  menuKind = 'help';
  openMenu(`<h2>How to play</h2><div class="td-help">
    <p><b>Build.</b> Tap an empty rooftop slot, then a soldier (or a soldier, then a slot). Front-column slots reach a little further.</p>
    <p><b>Upgrade.</b> Tap a soldier: three paths of 5 tiers. Take one path to its ultimate and a second to tier 2.</p>
    <p><b>Survive.</b> Zombies that reach the barricade cost lives. Every 10th wave brings a boss. Reach the final wave for a medal, then keep going.</p>
    <p><b>Go faster.</b> AUTO starts waves by itself (+10% cash) and the speed button goes up to 4×.</p>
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
    <p class="sub">Share the code: up to 4 players. Each gets their own section of the rooftop and their own cash; kill cash is split equally.</p>
    <div class="td-pls">${people || '<p class="sub">Connecting…</p>'}</div>
    <div class="td-lobbypick" style="--mc:${m.color}"><div><b>${esc(m.name)}</b><span>${esc(d.name)} · ${esc(modeDef(l.mode).name)}</span></div>${host ? '<button class="td-chip" data-td="lobby-pick">Change</button>' : ''}</div>
    ${host ? `<div class="td-mbtns"><button class="btn td-big-btn co" data-td="begin">▶ Start with ${Math.min(4, ps.length)} player${ps.length === 1 ? '' : 's'}</button><button class="btn ghost" data-td="leave">Leave room</button></div>`
    : `<p class="td-lobbyinfo"><span class="sub small">Waiting for the host to start…</span></p><div class="td-mbtns"><button class="btn ghost" data-td="leave">Leave room</button></div>`}`);
}
/** Co-op in game: everyone's cash and status, gifts, and votes to remove a player. */
function showPlayers() {
  menuKind = 'players';
  const s = run.s; if (!s) { showMain(); return; }
  const here = new Set(coop.peers.map((p) => p.id)), hostId = coop.room?.hostId;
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
function showMapPick() {
  menuKind = 'pick';
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="pick-back" data-arg="${pick.for === 'lobby' ? 'lobby' : 'hub'}" aria-label="Back">↩</button><h2>Choose a map</h2></div>
    <div class="td-mapgrid">${MAPS.map((m) => {
      const won = new Set(medalsOn(m.id).map((k) => k.split(':')[1]));
      return `<button class="td-mapcard ${pick.map === m.id ? 'on' : ''}" data-td="pick-map" data-arg="${m.id}" style="--mc:${m.color}"><span class="td-mapart"><i></i><i></i><i></i></span>
        <b>${esc(m.name)}</b><span class="td-mapdesc">${esc(m.desc)}</span>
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
    const icon = k >= 2 && p < 2 ? gunIcon(cls, (d.paths![p].tiers.find((x) => x.mods.evo !== undefined)?.mods.evo ?? 0) as 0 | 1) : classIcon(cls);
    const sel = infoTier && infoTier[0] === p && infoTier[1] === k;
    return `<button class="ti-tile ${unlocked ? 'open' : 'shut'} ${k === 4 ? 'ult' : ''} ${sel ? 'sel' : ''}" data-td="tier" data-arg="${cls}:${p}:${k}"><img class="px" src="${icon}" alt=""><b>${esc(t.name)}</b>
      ${unlocked ? `<s>${money(price(t.cost, diff))}</s>` : `<em class="${canBuy ? 'can' : ''}">🔒 ${unlockXp(cls, k).toLocaleString('en-US')} XP</em>`}</button>`;
  };
  const grid = d.paths ? d.paths.map((p, i) => `<div class="ti-row"><span class="ti-pname">${esc(p.name)}</span>${[0, 1, 2, 3, 4].map((k) => tile(i, k)).join('')}</div>`).join('') : '';
  let detail = '';
  if (infoTier && d.paths) {
    const [p, k] = infoTier, t = d.paths[p].tiers[k], unlocked = run.tierOpen(cls, p, k), prevOpen = run.tierOpen(cls, p, k - 1), c = unlockXp(cls, k);
    detail = `<div class="ti-detail"><div><b>${esc(t.name)}${k === 4 ? ' <em>ULTIMATE</em>' : ''}</b><span>${esc(t.desc)}</span><small>Path ${p + 1} · tier ${k + 1} · ${money(price(t.cost, diff))} in game</small></div>
      ${unlocked ? '<span class="good">Unlocked</span>' : `<button class="btn ${xp >= c && prevOpen ? '' : 'ghost'}" data-td="unlock" data-arg="${cls}:${p}:${k}" ${xp >= c && prevOpen ? '' : 'disabled'}>${prevOpen ? `Unlock · ${c.toLocaleString('en-US')} XP` : 'Unlock the tier before'}</button>`}</div>`;
  }
  openMenu(`<div class="td-pickhead"><button class="td-back" data-td="info-close" aria-label="Back">↩</button><h2>${esc(name(cls))} <span class="ti-xp">XP: ${xp.toLocaleString('en-US')}</span></h2></div>
    <div class="ti-top"><img class="px" src="${classIcon(cls)}" alt=""><div><p class="sub">${esc(d.desc)} · ${money(price(d.cost, diff))}</p>
      <p class="ti-unlock">${open ? '✅ Unlocked' : `🔒 Unlocks at account level ${d.level} (you're level ${run.level})`}</p>
      <div class="kills ti-stats">${`<div><b>${st.dmg}</b><span>damage</span></div><div><b>${st.rate.toFixed(1)}</b><span>shots / s</span></div><div><b>${Math.round(st.range * 100)}%</b><span>range</span></div><div><b>${st.targets}</b><span>hits</span></div>`}</div></div></div>
    <p class="sub small">Tiers 1–2 are always open; earn ${esc(name(cls))} XP with kills to unlock tiers 3–5. In a game, take one path to its ultimate and a second to tier 2.</p>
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
