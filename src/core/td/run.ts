// The tower defense run: lives, the wave, the players (each with a wallet and a section of the rooftop) and the soldiers
// on it. No rendering here: the battle scene reads it and reports kills and leaks; the UI calls place / upgrade / sell.
// Solo is a one-player run. In co-op the host's copy is the real one: it applies everyone's actions and the others
// mirror it (see net.ts and ui/coop.ts). Saved between waves so a reload resumes.
import type { ClassId } from '../model.ts';
import { DIFFS, DIFF_BOUNTY, START_CASH, diffDef, modeDef, soldierDef, unlockXp, waveBonus, type DiffId, type MapId, type ModeId , GADGETS, gadgetDef, WIRE_USES, SANDBAG_LEAKS, JUNK_HP, type GadgetId } from './data.ts';
import { baseStats, canUpgrade, price, sellValue, upgradeCost, withAuras, type Stats, type Tiers } from './rules.ts';
import { myId, REJOIN_MS } from './net.ts';
import { MAZE_SLOT, RANGE_UNITS, HIGH_RANGE, DARK_RANGE, isSpot, slotSpot, maze as mazeOf, spotFree, zoneOf, onHigh, flooded, inFlood, inLight, SPOT_R } from './maze.ts';
import { HEROES, heroDef, heroStats, heroLevelOf, heroKillXp, heroWaveXp, abilityOpen, SOULS_PER, HERO_MAX, type HeroId, type HeroPath } from './heroes.ts';
import { KNOWLEDGE, knowEffects, knowOpen, noEffects, RESPEC_BOUNTY, type KnowEffects } from './knowledge.ts';
import { SELL_BACK, AURA_SLOTS, ULT_MODS, PATH_ULTS, PATH_MOVE, PATH_V, ultCost, ultXp, type Mods } from './data.ts';
import { bestBuildRange } from './rules.ts';

/** This copy of the game plays tower defense (docs/td-design.md). */
export const TD = true;
/** Dollars of wave income a soldier pays out for 1 soldier XP. */
export const INCOME_XP = 5;
/** The most passive income one player can make in a wave (owner 2026-12-01): everything soldiers and heroes pay at the
 * end of the wave (income, interest) plus the extra cash from bounties during it. A backstop against stacking, not the
 * main limit (that is what income upgrades cost): $500, +$100 a wave. */
export const incomeCap = (wave: number) => 500 + 100 * wave;
/** Team share (maze maps): the part of a kill's soldier XP that each of your other kinds of soldier on the map also gets. */
export const TEAM_XP = 0.25;
/** The rooftop: 100 slots (5 across, 20 down). In co-op it's split into equal sections in slot order: 2 players 50
 * each, 3 players 33 each (the last slot unused), 4 players 25 each. */
export const COLS = 5, ROWS = 20, SLOTS = COLS * ROWS;
export const sectionSize = (players: number) => Math.floor(SLOTS / Math.max(1, players));
/** Which player's section a slot is in (or -1 for a leftover slot). */
export const sectionOf = (slot: number, players: number) => { const k = Math.floor(slot / sectionSize(players)); return k < players ? k : -1; };
/** Auto waves: each wave starts by itself after this many seconds, and all cash earned is worth AUTO_BONUS more. */
export const AUTO_DELAY = 1.2, AUTO_BONUS = 0.1;
export const SPEEDS = [1, 2, 4, 8, 16];   // 8× and 16× are for testing (owner 2026-12-01): each frame covers more time, so fights are a little less exact
/** The front column of the rooftop reaches a little further up the road. */
export const FRONT_RANGE = 0.04;
/** Extra reach for a soldier up on a Watch Tower. */
export const TOWER_RANGE = 0.05;
/** Zombie health +this per extra player (everyone starts with their own cash, so the roof fills up faster). */
export const COOP_HP = 0.35;
/** Who a soldier shoots first. The 'all-' modes spread a soldier's effect (slow, burn, mark, stun): they pick by the same
 * order, but skip zombies that already have the effect, coming back to one once it wears off. */
export type Targeting = 'first' | 'last' | 'strong' | 'close' | 'all-first' | 'all-last' | 'all-strong' | 'all-close';
export const TARGETING: Targeting[] = ['first', 'last', 'strong', 'close', 'all-first', 'all-last', 'all-strong', 'all-close'];
/** Player colours, by section. */
export const PLAYER_COLORS = ['#4fd27a', '#5ab4ff', '#ffb43c', '#ff6bd5'];

export interface Placed { id: number; cls: ClassId; slot: number; tiers: Tiers; spent: number; target: Targeting; kills: number; owner: string;
  /** Heroes: which one, hero XP, Father Mercy's path and souls, and when each ability is ready again (run clock, s). */
  hero?: HeroId; hxp?: number; path?: HeroPath; souls?: number; ready?: [number, number];
  /** Where its aimed move lands (napalm, traps, mines, …): a road position the player picked. Unset: the road nearest to it. */
  aim?: { path: number; p: number; l: number };
  /** It has taken its Ultimate: all three paths at tier 5 and ULT_MODS on top (one per type per player). */
  ult?: boolean;
  /** The path that was at tier 5 when it took its Ultimate (its look: the 3D Rifleman has one per path). */
  ultP?: number;
  /** Planes: which route it flies (0 round its base, 1 round the map, 2 a figure of eight across, 3 up and down). */
  route?: number;
  /** The wave it was placed in (Knowledge training perks make it stronger for every wave since). */
  w0?: number;
  /** Cash this unit has made for its owner this game: wave income and interest, payouts, and the extra its bounties earned. */
  earned?: number }
/** A gadget on the street at road position p (0 = where zombies come in, 1 = the barricade) and lane l (−1…1). */
export interface Gadget { id: number; kind: GadgetId; p: number; l: number; owner: string; spent: number;
  /** Maze maps with several roads: which road it's on. */
  path?: number;
  /** Barbed wire: zombies left before it breaks. Sandbags: leaks left this wave. */
  uses?: number;
  /** Oil: seconds left burning (> 0) or until it can burn again (< 0). */
  fire?: number }
export interface Player {
  id: string; name: string; cash: number; section: number; kills: number;
  /** Co-op: this player's knowledge perks (ids); they apply to this player's own soldiers. */
  know?: string[];
  /** When they dropped out (ms); they have REJOIN_MS to come back. */
  dcAt?: number;
  /** Removed: their cash and soldiers went to the others, and they can't come back. Their section is open to everyone. */
  out?: boolean;
}
export interface RunSave {
  v: 2; /** Path order version (PATH_MOVE). */ pv?: number; diff: DiffId; map?: MapId; mode?: ModeId; wave: number; lives: number; soldiers: Placed[]; players: Player[]; nextId: number; kills: number;
  /** Set once the final wave is cleared; play can go on (Endless). */
  won?: boolean; over?: boolean; startedAt: number;
  /** Set when the final wave is cleared (owner 2026-12-05): AUTO is switched off and the next wave waits for the
   * player to press Start, even in Rush Hour. Cleared when a wave starts. */
  hold?: boolean;
  /** The run as it stood when the current wave's break began (JSON, without this field): Retry puts it back, so every
   * purchase, placement and sale since then is undone and the cash is back (owner 2026-12-01). */
  retry?: string;
  /** Lives at the start (Field Medic heals up to this), and whether Last Breath has been used. */
  maxLives?: number; breath?: boolean;
  /** How many times this game has been retried after a loss. */
  retries?: number;
  /** Co-op: the room code. */
  room?: string;
  gadgets?: Gadget[];
  /** 'maze' (a winding road, soldiers anywhere beside it) or 'roof' (the straight road and rooftop slots; old saves). */
  layout?: 'maze' | 'roof';
  /** Co-op build space on a maze map: a zone each, or anyone anywhere. */
  space?: 'zones' | 'shared';
  /** Seconds of wave time so far (hero cooldowns run on it). */
  clock?: number;
  /** Passive income taken so far in wave `w`, per unit id (see `incomeCap`). */
  passive?: { w: number; by: Record<string, number> };
  /** Map obstacles (indexes into the map's `clear` list) that have been paid to clear. */
  cleared?: number[];
}
interface RunSaveV1 { v: 1; cash: number; kills: number; soldiers: Omit<Placed, 'owner'>[] }
export interface Profile {
  best: Partial<Record<DiffId, number>>; medals: DiffId[]; runs: number; kills: number; autoWave?: boolean; map?: MapId; xp?: number;
  /** Every win, as "map:difficulty:mode" (each is a medal). */
  wins?: string[];
  /** Bounty: paid for wins, spent later (knowledge respecs, cosmetics). */
  bounty?: number;
  /** XP per soldier type (from its kills), and the upgrade tiers bought with it ("path-tier", tiers 2–4 = 3rd–5th). */
  sxp?: Partial<Record<ClassId, number>>;
  unl?: Partial<Record<ClassId, string[]>>;
  /** Ultimates unlocked with XP, as `type:path` (a type alone, from before one Ultimate per path, opens all three). */
  ult?: (ClassId | `${ClassId}:${number}`)[];
  /** Command Knowledge bought, and whether it's switched on. */
  know?: string[]; knowOff?: boolean; tipsOff?: boolean;
  /** Path order version (PATH_MOVE): unlocks and Ultimates from before the rework are moved to their new paths. */
  pv?: number;
}
export const winKey = (map: MapId, d: DiffId, m: ModeId) => `${map}:${d}:${m}`;
/** XP for clearing wave n on a difficulty: harder difficulties pay more. Account levels come from total XP. */
const XP_MULT: Record<DiffId, number> = { easy: 1, medium: 1.25, hard: 1.5, harder: 1.75, hardest: 2, insane: 2.5 };
export const waveXp = (n: number, d: DiffId) => Math.round((10 + n) * XP_MULT[d]);
/** Total XP needed to reach a level (level 1 at 0 XP; each level asks for 250 more than the last). */
export const xpForLevel = (lv: number) => 125 * (lv - 1) * lv;
export function levelOf(xp: number) { let lv = 1; while (xpForLevel(lv + 1) <= xp) lv++; return lv; }

const RUN_KEY = 'zombie-coop-td-run', PROFILE_KEY = 'zombie-coop-td-profile';
type Listener = (evt: string, data?: unknown) => void;
const slotRC = (slot: number) => [Math.floor(slot / COLS), slot % COLS] as const;
/** On a maze map, one slot of distance (auras reach AURA_SLOTS of them) is this many map units. */
export const AURA_UNIT = 110;
/** Watch Tower slots are numbered past the rooftop: TOWER_SLOT + gadget id × 2 + (0 or 1). */
export const TOWER_SLOT = 1000;
export const towerOf = (slot: number) => (slot >= TOWER_SLOT && slot < MAZE_SLOT ? Math.floor((slot - TOWER_SLOT) / 2) : -1);
export const towerSlots = (gadgetId: number) => [TOWER_SLOT + gadgetId * 2, TOWER_SLOT + gadgetId * 2 + 1];
export const slotDist = (a: number, b: number) => {
  if (isSpot(a) || isSpot(b)) { if (!isSpot(a) || !isSpot(b)) return 99; const [x1, y1] = slotSpot(a), [x2, y2] = slotSpot(b); return Math.hypot(x1 - x2, y1 - y2) / AURA_UNIT; }
  if (a >= TOWER_SLOT || b >= TOWER_SLOT) return towerOf(a) === towerOf(b) ? 1 : 99; const [r1, c1] = slotRC(a), [r2, c2] = slotRC(b); return Math.hypot(r1 - r2, c1 - c2); };
/** How far a soldier's boost reaches, in map units: exactly its own range (owner 2026-12-05: no cap, so the boost
 * circle and the range circle are the same). */
export const auraUnits = (st: Stats) => st.range * RANGE_UNITS;
/** The same in slotDist units, from where it stands (rooftop slots keep the old fixed reach). */
export const auraReach = (st: Stats, slot: number) => (isSpot(slot) ? auraUnits(st) / AURA_UNIT : AURA_SLOTS);
const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Run {
  s: RunSave | null = null;
  profile: Profile = { best: {}, medals: [], runs: 0, kills: 0, pv: PATH_V };
  /** This device's player. */
  readonly me = myId();
  /** Game speed (1–4×), not saved. */
  speed = 1;
  /** Co-op guest: this copy mirrors the host's and doesn't simulate; actions go to the host instead. */
  mirror = false;
  /** Set by co-op: sends an action to the host (while this copy is a mirror). */
  forward: ((kind: string, data: Record<string, unknown>) => void) | null = null;
  private listeners: Listener[] = [];
  // Per-soldier caches (performance, owner 2026-12-01: late waves at 16× lagged): a soldier's own stats and its boosts
  // are worked out once and kept until anything that could change them happens (a purchase, a sale, a new wave, a hero
  // level...), which is whenever the stats cache is cleared.
  private ownCache = new Map<number, Stats>();
  private boostCache = new Map<number, ReturnType<Run['boostsCalc']>>();
  private statsCache = (() => { const m = new Map<number, Stats>(), clear = m.clear.bind(m); m.clear = () => { clear(); this.ownCache.clear(); this.boostCache.clear(); }; return m; })();
  on(fn: Listener) { this.listeners.push(fn); }
  emit(evt: string, data?: unknown) { for (const l of this.listeners) l(evt, data); }

  /** Auto waves (remembered): the next wave starts by itself, and cash earned is worth 10% more. */
  get autoWave() { return !!this.profile.autoWave; }
  set autoWave(on: boolean) { this.profile.autoWave = on; this.save(); this.emit('change'); }
  /** Cash multiplier right now. */
  get cashMult() { return (this.autoWave ? 1 + AUTO_BONUS : 1) * (this.mode.cash ?? 1); }
  get diff() { return diffDef(this.s?.diff ?? 'medium'); }
  get mode() { return modeDef(this.s?.mode); }
  get wins() { return this.profile.wins ?? []; }
  get bounty() { return this.profile.bounty ?? 0; }
  // ---------- Command Knowledge ----------
  get knowOwned() { return (this.profile.know ?? []).filter((id) => KNOWLEDGE.some((k) => k.id === id)); }
  get knowPoints() { return Math.max(0, this.level - 1 - this.knowOwned.length); }
  get knowOn() { return !this.profile.knowOff; }
  /** Helpful tips between waves (what's coming): on unless switched off. */
  get tipsOn() { return !this.profile.tipsOff; }
  set tipsOn(v: boolean) { this.profile.tipsOff = !v; this.saveProfile(); this.emit('change'); }
  set knowOn(v: boolean) { this.profile.knowOff = !v; this.knowCache = null; this.statsCache.clear(); this.saveProfile(); this.emit('change'); }
  private knowCache: KnowEffects | null = null;
  /** Knowledge in effect for this game: solo games only (co-op stays even), and only while switched on. */
  get know(): KnowEffects {
    // in co-op this is the host's own perks: they run the shared things (lives, boss leaks, Last Breath); every player's
    // perks for soldiers and prices come from knowOf(owner)
    if (this.s?.room) return this.knowOf(this.me);
    if (!this.knowOn) return noEffects();
    return (this.knowCache ??= knowEffects(this.knowOwned));
  }
  private knowByOwner = new Map<string, KnowEffects>();
  /** Knowledge perks for things a player owns (owner 2026-12-01: knowledge applies in co-op too): your own, or in
   * co-op that player's, as they joined the game with. */
  knowOf(owner: string): KnowEffects {
    const s = this.s;
    if (!s?.room) return this.know;
    let k = this.knowByOwner.get(owner);
    if (!k) { k = knowEffects((this.player(owner)?.know ?? []).filter((id) => KNOWLEDGE.some((n) => n.id === id))); this.knowByOwner.set(owner, k); }
    return k;
  }
  /** Has this player learned a knowledge perk (and is it in effect)? For looks, e.g. the Rifleman's Night Vision Goggles. */
  hasPerk(owner: string, id: string): boolean {
    if (this.s?.room) return (this.player(owner)?.know ?? []).includes(id);
    return this.knowOn && (this.profile.know ?? []).includes(id);   // (called every frame: no filtering)
  }
  buyKnow(id: string) {
    if (this.knowPoints < 1 || !knowOpen(id, this.knowOwned)) return false;
    this.profile.know = [...this.knowOwned, id];
    this.knowCache = null; this.statsCache.clear(); this.saveProfile(); this.emit('change');
    return true;
  }
  /** Take back every knowledge point, for Bounty. */
  respecKnow() {
    if (!this.knowOwned.length || this.bounty < RESPEC_BOUNTY) return false;
    this.profile.bounty = this.bounty - RESPEC_BOUNTY; this.profile.know = [];
    this.knowCache = null; this.statsCache.clear(); this.saveProfile(); this.emit('change');
    return true;
  }
  /** Can this soldier be placed in the current mode? */
  allowed(cls: ClassId) { const o = this.mode.only; return !o || o.includes(cls); }
  // ---------- progression: soldiers by account level, upgrade tiers by soldier XP ----------
  /** In a Sandbox game everything is open (owner 2026-11-29): every soldier, hero, gadget and upgrade tier. */
  private get open() { return !!this.s && this.mode.sandbox === true; }
  levelOk(cls: ClassId) { return this.open || soldierDef(cls).level <= this.level; }
  soldierXp(cls: ClassId) { return Math.floor(this.profile.sxp?.[cls] ?? 0); }
  tierOpen(cls: ClassId, p: number, tier: number) { return this.open || tier < 2 || !!this.profile.unl?.[cls]?.includes(`${p}-${tier}`); }
  /** Unlock tier `tier` (0-based) of path `p` with soldier XP; the tier before it must be open. */
  unlockTier(cls: ClassId, p: number, tier: number) {
    const c = unlockXp(cls, tier);
    if (this.tierOpen(cls, p, tier) || !this.tierOpen(cls, p, tier - 1) || this.soldierXp(cls) < c) return false;
    const sxp = (this.profile.sxp ??= {}), unl = (this.profile.unl ??= {});
    sxp[cls] = this.soldierXp(cls) - c;
    unl[cls] = [...(unl[cls] ?? []), `${p}-${tier}`];
    this.saveProfile(); this.emit('change');
    return true;
  }
  /** Soldier XP for a kill by one of your own soldiers (maze maps): 1 + wave/10 to that kind of soldier. */
  private ownXp(cls: ClassId, kills = 1) {
    if (this.mode.sandbox || !this.s || kills <= 0) return;
    const sxp = (this.profile.sxp ??= {}); sxp[cls] = (sxp[cls] ?? 0) + kills * (1 + Math.floor(this.s.wave / 10));
  }
  /** Soldier XP (Rooftop Classic): every zombie killed (by anyone or anything) is worth 1 + wave/10 XP, shared equally between the kinds of
   * soldier you have on the roof (4 Riflemen and 1 Shotgunner: half each), so short-range soldiers level up too. */
  private shareXp(kills = 1) {
    if (this.mode.sandbox || !this.s || kills <= 0) return;
    const kinds = [...new Set(this.s.soldiers.filter((u) => u.owner === this.me && !u.hero).map((u) => u.cls))];
    if (!kinds.length) return;
    const sxp = (this.profile.sxp ??= {}), each = (kills * (1 + Math.floor(this.s.wave / 10))) / kinds.length;
    for (const c of kinds) sxp[c] = (sxp[c] ?? 0) + each;
  }
  get active() { return !!this.s && !this.s.over; }
  get coop() { return !!this.s?.room; }
  /** Players still in the game (connected, or within their rejoin time). */
  get inGame() { return this.s?.players.filter((p) => !p.out) ?? []; }
  player(id = this.me) { return this.s?.players.find((p) => p.id === id); }
  get myCash() { return this.player()?.cash ?? 0; }
  /** Zombie health multiplier for the party size. */
  get hpMult() { return (1 + COOP_HP * Math.max(0, (this.s?.players.length ?? 1) - 1)) * (this.mode.hp ?? 1); }

  start(diff: DiffId, map: MapId = this.profile.map ?? 'tour', players: { id: string; name: string; know?: string[] }[] = [{ id: this.me, name: 'You' }], room?: string, mode: ModeId = 'standard', space: 'zones' | 'shared' = 'zones') {
    const d = diffDef(diff), md = modeDef(mode);
    this.profile.map = map;
    this.mirror = false;
    this.knowCache = null; this.knowByOwner.clear();
    const mine = this.knowOn ? this.knowOwned : [];
    const kOf = (p: { id: string; know?: string[] }) => knowEffects(room ? (p.id === this.me ? mine : p.know ?? []) : mine);
    const k = kOf({ id: this.me });
    // Insane is one life, whatever the knowledge tree says (owner 2026-12-01)
    const lives = md.lives ?? (diff === 'insane' ? 1 : d.lives + k.startLives);
    this.profile.autoWave = false;   // every new game starts with AUTO off
    this.s = { v: 2, pv: PATH_V, diff, map, mode, wave: 1, lives, maxLives: lives, soldiers: [], nextId: 1, kills: 0, startedAt: Date.now(), room, layout: map === 'rooftop' ? 'roof' : 'maze', space,
      players: players.map((p, i) => ({ id: p.id, name: p.name, cash: (md.startCash ?? START_CASH) + (md.startCash ? 0 : kOf(p).startCash), section: i, kills: 0, ...(room ? { know: p.id === this.me ? mine : p.know ?? [] } : {}) })) };
    this.profile.runs++;
    this.statsCache.clear();
    this.markRetry();
    this.save();
    this.emit('start'); this.emit('change');
  }
  /** Remember the run as it is now, for Retry. */
  private markRetry() { const s = this.s; if (!s) return; const { retry: _r, ...rest } = s; s.retry = JSON.stringify(rest); }
  /** After a loss: the wave that was lost again, from the start of its break, with everything bought, placed or sold
   * since then undone. Kills and XP earned in the lost attempt stay earned. */
  canRetry() { return !!this.s?.over && !!this.s.retry && !this.mirror; }
  retryWave() {
    const s = this.s; if (!s || !s.over || !s.retry || this.mirror) return false;
    const back = JSON.parse(s.retry) as RunSave;
    back.retry = s.retry; back.retries = (s.retries ?? 0) + 1;
    this.s = back;
    this.profile.autoWave = false;
    this.statsCache.clear(); this.knowCache = null;
    this.save();
    this.emit('start'); this.emit('change');
    return true;
  }
  quit() { this.s = null; this.mirror = false; this.save(); this.emit('quit'); this.emit('change'); }

  // ---------- cash and lives ----------
  canAfford(c: number, by = this.me) { return (this.player(by)?.cash ?? 0) >= c; }
  private pay(c: number, by: string) { const p = this.player(by); if (!p || p.cash < c) return false; p.cash -= c; return true; }
  /** Earn cash (kills, wave bonus): split equally among everyone still in the game; auto waves add 10%. Cash keeps
   * its fractions and is shown rounded down. */
  gain(c: number, kind: 'kill' | 'bonus' = 'kill') {
    const ps = this.inGame;
    if (!ps.length || this.mode.noIncome) return;
    // each player's share gets their own Bounty Hunters / Better Bonus perks
    for (const p of ps) { const k = this.knowOf(p.id); p.cash += (c * this.cashMult * (1 + (kind === 'kill' ? k.killCash : k.waveBonus))) / ps.length; }
    this.emit('cash');
  }
  /** A zombie reached the barricade. Returns true if that ended the run. */
  loseLives(n: number, boss = false) {
    const s = this.s;
    if (!s || s.over) return false;
    const k = this.know;
    if (boss && k.bossLives) n = Math.max(1, Math.round(n * (1 - k.bossLives)));
    if (!boss) { const bag = s.gadgets?.find((g) => g.kind === 'sandbag' && (g.uses ?? 0) > 0); if (bag) { bag.uses!--; this.emit('sandbag', bag); this.emit('change'); return false; } }
    s.lives = Math.max(0, s.lives - n);
    if (s.lives <= 0 && k.lastBreath && !s.breath && s.diff !== 'insane') { s.breath = true; s.lives = 1; this.emit('lives', n); this.emit('last-breath'); return false; }
    this.emit('lives', n);
    if (s.lives > 0) return false;
    s.over = true;
    this.record();
    this.save();
    this.emit('lost');
    return true;
  }
  killed(soldierId?: number, at?: [number, number]) {
    if (!this.s) return;
    this.s.kills++; this.profile.kills++;
    const u = this.s.soldiers.find((x) => x.id === soldierId);
    if (u) { u.kills++; const p = this.player(u.owner); if (p) p.kills++; }
    // soldier XP: on a maze map each soldier earns it for its own kills; on Rooftop Classic every kill is shared
    if (this.s.layout === 'maze') {
      if (u && u.owner === this.me) this.ownXp(u.cls);
      // team share: every kill, by anyone or anything, also gives a quarter of its XP to each of your other kinds of soldier on the map
      const mine = new Set<ClassId>();
      for (const o of this.s.soldiers) if (!o.hero && o.owner === this.me && !(u && u.owner === this.me && o.cls === u.cls)) mine.add(o.cls);
      for (const c of mine) this.ownXp(c, TEAM_XP);
      // support units never get a kill of their own: they earn XP (and count an assist) for every zombie that dies in
      // their range (`at`, whatever killed it), and for every kill by a soldier standing in their range
      const ks = u && isSpot(u.slot) ? slotSpot(u.slot) : null;
      if (ks || at) {
        const paid = new Set<ClassId>();
        for (const o of this.s.soldiers) {
          if (o.hero || o.id === u?.id || !isSpot(o.slot) || !soldierDef(o.cls).passive) continue;
          const [ox, oy] = slotSpot(o.slot), r = this.ownStats(o).range * RANGE_UNITS;
          if (!(ks && Math.hypot(ox - ks[0], oy - ks[1]) <= r) && !(at && Math.hypot(ox - at[0], oy - at[1]) <= r)) continue;
          o.kills++;
          if (o.owner === this.me && !paid.has(o.cls)) { paid.add(o.cls); this.ownXp(o.cls); }
        }
      }
    } else this.shareXp();
    for (const h of this.s.soldiers) if (h.hero) this.heroXp(h, heroKillXp(this.s.wave));
  }
  /** Passive income is capped per unit per wave (`incomeCap`; owner 2026-12-07: each unit has its own cap, not the
   * player): how much of `amt` unit `id` can still take in wave `wave`, counted as taken. */
  takePassive(id: number | undefined, amt: number, wave = this.s?.wave ?? 0) {
    const s = this.s; if (!s || amt <= 0) return 0;
    if (!s.passive || s.passive.w !== wave) s.passive = { w: wave, by: {} };
    const k = String(id ?? -1), used = s.passive.by[k] ?? 0, ok = Math.max(0, Math.min(amt, incomeCap(wave) - used));
    s.passive.by[k] = used + ok;
    return ok;
  }
  /** A bounty's extra cash for a hit, after the cap of the unit that set the bounty. */
  bountyPay(id: number | undefined, amt: number) { return this.takePassive(id, amt); }
  /** This wave's passive income so far and its cap, for one unit. */
  passiveInfo(id: number) { const s = this.s, w = s?.wave ?? 0; return { used: Math.floor(s?.passive && s.passive.w === w ? s.passive.by[String(id)] ?? 0 : 0), cap: incomeCap(w) }; }
  /** Wave n is over (everything in it dead or through): the clear bonus, then the next wave is up. */
  waveCleared(n: number) {
    const s = this.s;
    if (!s || s.over || n !== s.wave) return;
    this.gain(waveBonus(n), 'bonus');
    this.earnXp(n);
    const regen = this.know.liveRegen;
    if (regen && s.lives < (s.maxLives ?? s.lives)) s.lives = Math.min(s.maxLives ?? s.lives, s.lives + regen);
    s.wave = n + 1;
    this.statsCache.clear();   // (soldiers with training perks just got a wave more experienced)
    for (const g of s.gadgets ?? []) if (g.kind === 'sandbag') g.uses = SANDBAG_LEAKS;
    // Bankers (and anything else with an income) pay their owner at the end of the wave
    if (!this.mode.noIncome) for (const u of s.soldiers) {
      const st = this.ownStats(u), p = this.player(u.owner);
      if (!p || (!st.income && !st.interest)) continue;
      const pay = this.takePassive(u.id, Math.floor((st.income ?? 0) + (st.interest ? Math.min(st.interest.cap, p.cash * st.interest.pct) : 0)), n);
      if (pay > 0) {
        p.cash += pay; u.earned = (u.earned ?? 0) + pay; this.emit('interest', { id: u.id, pay });
        // earning is this soldier's job, so it levels up by it: 1 XP for every $5 it pays out (INCOME_XP)
        if (!u.hero && u.owner === this.me && !this.mode.sandbox) { const sxp = (this.profile.sxp ??= {}); sxp[u.cls] = (sxp[u.cls] ?? 0) + Math.ceil(pay / INCOME_XP); }
      }
    }
    for (const h of s.soldiers) if (h.hero) {
      this.heroXp(h, heroWaveXp(n));
      if (h.hero === 'chad') { const p = this.player(h.owner), lv = this.heroLevel(h); if (p && !this.mode.noIncome) { const pay = this.takePassive(h.id, Math.floor(Math.min(150 + 60 * lv, p.cash * (0.03 + 0.002 * lv))), n); if (pay > 0) { p.cash += pay; h.earned = (h.earned ?? 0) + pay; this.emit('interest', { id: h.id, pay }); } } }
    }
    this.record();
    const final = n === this.diff.waves && !s.won;
    if (final) {
      s.won = true;
      s.hold = true;
      this.profile.autoWave = false;
      const md = this.mode;
      if (!md.sandbox) {
        if (!this.profile.medals.includes(s.diff)) this.profile.medals.push(s.diff);
        const k = winKey(s.map ?? 'tour', s.diff, md.id);
        if (!this.wins.includes(k)) this.profile.wins = [...this.wins, k];
        this.profile.bounty = this.bounty + (md.id === 'standard' ? DIFF_BOUNTY[s.diff] : md.bounty);
      }
    }
    this.markRetry();
    this.save();
    this.emit('wave-cleared', n);
    if (final) this.emit('won');
    this.emit('change');
  }
  /** XP and the profile's level. */
  get xp() { return this.profile.xp ?? 0; }
  get level() { return levelOf(this.xp); }
  private earnXp(n: number) { if (this.s && !this.mode.sandbox) { this.profile.xp = this.xp + waveXp(n, this.s.diff); this.emit('xp'); } }
  private record() { const s = this.s!; if (this.mode.sandbox) return; const done = s.wave - 1; if (done > (this.profile.best[s.diff] ?? 0)) this.profile.best[s.diff] = done; }

  // ---------- the rooftop ----------
  /** Whose section a slot is in (undefined for a leftover slot). */
  /** A maze map's road (undefined on the rooftop map). */
  get maze() { return this.s?.layout === 'maze' ? mazeOf(this.s.map ?? 'tour') : undefined; }
  slotOwner(slot: number) { const s = this.s; if (!s) return undefined; if (isSpot(slot)) { if (s.space === 'shared' || s.players.length < 2) return undefined; const [x, y] = slotSpot(slot), k = zoneOf(x, y, s.players.length); return s.players.find((p) => p.section === k); } const k = sectionOf(slot, s.players.length); return k < 0 ? undefined : s.players.find((p) => p.section === k); }
  /** Can this player build in this slot: their own section, or one whose player has left for good. */
  canBuildAt(slot: number, by = this.me) {
    if (isSpot(slot)) { if (!this.maze) return false; const o = this.slotOwner(slot); return !o ? this.s?.space === 'shared' || (this.s?.players.length ?? 1) < 2 : o.id === by || !!o.out; }
    if (slot >= TOWER_SLOT) { const g = this.gadgets.find((x) => x.kind === 'tower' && x.id === towerOf(slot)); const o = g && this.player(g.owner); return !!g && (g.owner === by || !!o?.out); }
    const o = this.slotOwner(slot); return !!o && (o.id === by || !!o.out);
  }
  /** A real place for a soldier: a rooftop slot, or a slot on a Watch Tower that stands. */
  /** Open ground for a soldier on a maze map: off the road and clear of the others (`ignore` = a soldier being moved). */
  /** Is this spot on a map's high ground (hills, rooftops: more range)? */
  /** The painting on screen changed (high ground differs between them): work every soldier's stats out again. */
  viewChanged() { this.statsCache.clear(); }
  high(slot: number) { const m = this.maze; if (!m || !isSpot(slot)) return false; const [x, y] = slotSpot(slot); return onHigh(m, x, y); }
  spotOk(slot: number, ignore?: number) {
    const r = this.maze; if (!r || !isSpot(slot)) return false; const [x, y] = slotSpot(slot);
    if (this.s && flooded(r, this.s.wave) && inFlood(r, x, y, SPOT_R * 0.5)) return false;   // under water this wave
    return spotFree(r, x, y, (this.s?.soldiers ?? []).filter((u) => u.id !== ignore).map((u) => u.slot), this.s?.cleared);
  }
  /** A soldier standing in a flood meadow on a flood wave: it can't fire. */
  soaked(u: Placed) { const m = this.maze; if (!m?.def.flood || !this.s || !isSpot(u.slot) || !flooded(m, this.s.wave)) return false; const [x, y] = slotSpot(u.slot); return inFlood(m, x, y); }
  /** On a dark map, is this soldier outside the lamplight? */
  inDark(slot: number) { const m = this.maze; if (!m?.def.dark || !isSpot(slot)) return false; const [x, y] = slotSpot(slot); return !inLight(m, x, y); }
  /** The price to clear a map obstacle (0 if there is none or it's gone). */
  clearCost(i: number) { const c = this.maze?.def.clear; return c && c.at[i] && !this.s?.cleared?.includes(i) ? price(c.cost, this.diff) : 0; }
  /** Pay to clear a wreck or a rubble pile out of the way, so soldiers can stand there. */
  clearObstacle(i: number, by = this.me) {
    if (this.mirror) { this.forward?.('clear', { i }); return true; }
    const s = this.s, c = this.clearCost(i);
    if (!s || s.over || !c || !this.pay(c, by)) return false;
    (s.cleared ??= []).push(i);
    this.save(); this.emit('cleared', i); this.emit('change');
    return true;
  }
  slotOk(slot: number) { if (isSpot(slot)) return this.spotOk(slot); if (this.maze) return false; return (slot >= 0 && slot < SLOTS) || (slot >= TOWER_SLOT && this.gadgets.some((g) => g.kind === 'tower' && towerSlots(g.id).includes(slot))); }
  soldierAt(slot: number) { return this.s?.soldiers.find((u) => u.slot === slot); }
  soldier(id: number) { return this.s?.soldiers.find((u) => u.id === id); }
  placeCost(cls: ClassId, by = this.me) { return price(soldierDef(cls).cost * (this.knowOf(by).price[cls] ?? 1), this.diff); }
  /** Actions. On a co-op guest they go to the host; on the host (and in solo) they're applied for player `by`. */
  place(cls: ClassId, slot: number, by = this.me) {
    if (this.mirror) { this.forward?.('place', { cls, slot }); return null; }
    const s = this.s;
    if (!s || s.over || soldierDef(cls).soon || !this.allowed(cls) || (by === this.me && !this.levelOk(cls)) || !this.slotOk(slot) || this.soldierAt(slot) || !this.canBuildAt(slot, by)) return null;
    const c = this.placeCost(cls, by);
    if (!this.pay(c, by)) return null;
    const u: Placed = { id: s.nextId++, cls, slot, tiers: [0, 0, 0], spent: c, target: 'first', kills: 0, owner: by, w0: s.wave };
    s.soldiers.push(u);
    this.statsCache.clear();
    this.save();
    this.emit('place', u); this.emit('change');
    return u;
  }
  upgradeCost(u: Placed, p: number) { const c = upgradeCost(u.cls, p, u.tiers[p], this.diff), kk = this.knowOf(u.owner), m = (u.tiers[p] === 0 ? kk.tier1[u.cls] ?? 1 : 1) * (kk.upgrade[u.cls] ?? 1) * (kk.pathCost[u.cls]?.[p] ?? 1); return m === 1 ? c : Math.max(5, Math.round((c * m) / 5) * 5); }
  canUpgrade(u: Placed, p: number) {
    const r = canUpgrade(u.tiers, p);
    if (!r.ok) return { ok: false, why: r.why ?? '' };
    if (u.tiers[p] < 5 && !this.tierOpen(u.cls, p, u.tiers[p])) return { ok: false, why: 'Unlock with soldier XP' };
    return { ok: this.canAfford(this.upgradeCost(u, p)), why: '' };
  }
  upgrade(id: number, p: number, by = this.me) {
    if (this.mirror) { this.forward?.('upgrade', { id, p }); return true; }
    const u = this.soldier(id);
    if (!u || u.hero || !this.s || this.s.over || u.owner !== by || !canUpgrade(u.tiers, p).ok || (by === this.me && !this.tierOpen(u.cls, p, u.tiers[p]))) return false;
    const c = this.upgradeCost(u, p);
    if (!this.pay(c, by)) return false;
    u.tiers = [...u.tiers] as Tiers; u.tiers[p]++; u.spent += c;
    this.statsCache.clear();
    this.save();
    this.emit('upgrade', { id, p }); this.emit('change');
    return true;
  }
  // ---------- ultimates ----------
  /** Has this soldier type's Ultimate for path `p` been unlocked (with XP; always in a Sandbox game)? One Ultimate per
   * path since 2026-12-05: an unlock from before then (just the type) opens all three. */
  ultOpen(cls: ClassId, p: number) { return this.open || !!this.profile.ult?.some((x) => x === cls || x === `${cls}:${p}`); }
  /** Unlock a soldier type's Ultimate for path `p` for good with that soldier's XP. */
  unlockUlt(cls: ClassId, p: number) {
    const c = ultXp(cls);
    if (this.ultOpen(cls, p) || this.soldierXp(cls) < c) return false;
    (this.profile.sxp ??= {})[cls] = this.soldierXp(cls) - c;
    this.profile.ult = [...(this.profile.ult ?? []), `${cls}:${p}`];
    this.saveProfile(); this.emit('change');
    return true;
  }
  /** Fully upgraded under the usual rule: one path at tier 5 and a second at tier 2. */
  ultReady(u: Placed) { const t = [...u.tiers].sort((a, b) => b - a); return !u.hero && !u.ult && t[0] === 5 && t[1] === 2; }
  ultPrice(cls: ClassId) { return price(ultCost(cls), this.diff); }
  /** Which path an Ultimate belongs to (the path a soldier took to 5). */
  ultPath(u: Placed) { return u.ult ? u.ultP ?? 0 : Math.max(0, u.tiers.indexOf(5)); }
  /** The soldier of this type that already has its owner's Ultimate for path `p` (any path when `p` is left out). */
  ultOwned(cls: ClassId, by = this.me, p?: number) { return this.s?.soldiers.find((x) => x.ult && x.cls === cls && x.owner === by && (p === undefined || (x.ultP ?? 0) === p)); }
  /** How many Ultimates of this type its owner has on the map (up to one per path). */
  ultCount(cls: ClassId, by = this.me) { return this.s?.soldiers.filter((x) => x.ult && x.cls === cls && x.owner === by).length ?? 0; }
  /** Take a fully upgraded soldier to the Ultimate of the path it took to 5. */
  ultimate(id: number, by = this.me) {
    if (this.mirror) { this.forward?.('ult', { id }); return true; }
    const u = this.soldier(id);
    if (!u || !this.s || this.s.over || u.owner !== by || !this.ultReady(u)) return false;
    const p = u.tiers.indexOf(5);
    if (this.ultOwned(u.cls, by, p) || (by === this.me && !this.ultOpen(u.cls, p))) return false;
    const c = this.ultPrice(u.cls);
    if (!this.pay(c, by)) return false;
    u.ultP = p; u.ult = true; u.spent += c;
    if (!PATH_ULTS[u.cls]) u.tiers = [5, 5, 5];   // a unit not reworked yet: every path at 5, as before
    this.statsCache.clear();
    this.save();
    this.emit('upgrade', { id, p: 0 }); this.emit('change');
    return true;
  }
  // ---------- street gadgets ----------
  get gadgets() { return this.s?.gadgets ?? []; }
  gadgetCost(kind: GadgetId) { return price(gadgetDef(kind).cost, this.diff); }
  gadgetOk(kind: GadgetId) { return (this.open || gadgetDef(kind).level <= this.level) && !this.mode.noGadgets && !(kind === 'tower' && this.s?.layout === 'maze'); }
  gadgetCount(kind: GadgetId, by = this.me) { return this.gadgets.filter((g) => g.kind === kind && g.owner === by).length; }
  placeGadget(kind: GadgetId, p: number, l: number, by = this.me, path = 0) {
    if (this.mirror) { this.forward?.('gadget', { kind, p, l, path }); return null; }
    const s = this.s, d = GADGETS.find((x) => x.id === kind);
    if (!s || s.over || !d || (by === this.me && !this.gadgetOk(kind)) || this.mode.noGadgets || this.gadgetCount(kind, by) >= d.max) return null;
    // maze maps: zombies walk single file down the middle, so everything on the road sits there too
    p = Math.max(0.06, Math.min(0.94, p)); l = s.layout === 'maze' && kind !== 'tower' ? 0 : Math.max(-1, Math.min(1, l));
    if (kind === 'sandbag') { p = 0.97; l = 0; }
    if (kind === 'tower') p = Math.max(0.2, Math.min(0.8, p));
    const c = this.gadgetCost(kind);
    if (!this.pay(c, by)) return null;
    path = Math.max(0, Math.min((this.maze?.roads.length ?? 1) - 1, path | 0));
    const g: Gadget = { id: s.nextId++, kind, p, l, path, owner: by, spent: c, uses: kind === 'wire' ? WIRE_USES : kind === 'sandbag' ? SANDBAG_LEAKS : kind === 'junk' ? JUNK_HP : undefined };
    (s.gadgets ??= []).push(g);
    this.save();
    this.emit('gadget', g); this.emit('change');
    return g;
  }
  gadgetSellValue(g: Gadget) { return Math.floor(g.spent * (SELL_BACK + this.knowOf(g.owner).sellBack)); }
  sellGadget(id: number, by = this.me) {
    if (this.mirror) { this.forward?.('gsell', { id }); return; }
    const s = this.s, g = s?.gadgets?.find((x) => x.id === id), pl = this.player(by);
    if (!s || !g || !pl || g.owner !== by || this.mode.noSell) return;
    pl.cash += this.gadgetSellValue(g);
    if (g.kind === 'tower') for (const u of s.soldiers.filter((x) => towerSlots(g.id).includes(x.slot))) { const o = this.player(u.owner); if (o) o.cash += this.sellValue(u); }
    this.removeGadget(id);
  }
  /** A gadget used up (a mine that went off, wire that broke) or sold. */
  removeGadget(id: number) {
    const s = this.s; if (!s?.gadgets) return;
    s.gadgets = s.gadgets.filter((x) => x.id !== id);
    s.soldiers = s.soldiers.filter((u) => towerOf(u.slot) !== id);   // a tower takes its soldiers with it
    this.statsCache.clear();
    this.save(); this.emit('gadget-gone', id); this.emit('change');
  }
  sellValue(u: Placed) { return Math.floor(u.spent * (SELL_BACK + this.knowOf(u.owner).sellBack)); }
  sell(id: number, by = this.me) {
    if (this.mirror) { this.forward?.('sell', { id }); return; }
    const s = this.s, u = this.soldier(id), p = this.player(by);
    if (!s || !u || !p || u.owner !== by || this.mode.noSell) return;
    p.cash += this.sellValue(u);
    s.soldiers = s.soldiers.filter((x) => x.id !== id);
    this.statsCache.clear();
    this.save();
    this.emit('sell', u); this.emit('change');
  }
  /** Point a soldier's aimed move at a spot on the road (the scene checks it's within reach before asking). */
  setAim(id: number, aim: { path: number; p: number; l: number }, by = this.me) {
    if (this.mirror) { this.forward?.('aim', { id, aim }); return; }
    const u = this.soldier(id);
    if (!u || u.owner !== by || !(aim.p >= 0 && aim.p <= 1)) return;
    u.aim = { path: Math.max(0, Math.round(aim.path) || 0), p: aim.p, l: Math.max(-1, Math.min(1, aim.l || 0)) }; this.save(); this.emit('change');
  }
  /** Change the route a plane flies. */
  setRoute(id: number, route: number, by = this.me) {
    if (this.mirror) { this.forward?.('route', { id, route }); return; }
    const u = this.soldier(id); if (u && u.owner === by && route >= 0 && route <= 3) { u.route = Math.floor(route); this.save(); this.emit('change'); }
  }
  /** Note cash a unit made (the cash itself has already been paid). */
  credit(id: number | undefined, amt: number) { const u = id === undefined ? undefined : this.soldier(id); if (u && amt > 0) u.earned = (u.earned ?? 0) + amt; }
  setTarget(id: number, t: Targeting, by = this.me) {
    if (this.mirror) { this.forward?.('target', { id, t }); return; }
    const u = this.soldier(id); if (u && u.owner === by && TARGETING.includes(t)) { u.target = t; this.save(); this.emit('change'); }
  }
  /** A soldier's or hero's own stats (before neighbours' auras). */
  ownStats(u: Placed): Stats {
    if (u.id === undefined) return this.ownCalc(u);   // a soldier being dragged in, not placed yet: no id to keep it under
    let c = this.ownCache.get(u.id);
    if (!c) { c = this.ownCalc(u); this.ownCache.set(u.id, c); }
    return c;
  }
  private ownCalc(u: Placed): Stats {
    if (u.hero) return heroStats(u.hero, this.heroLevel(u), u.path);
    const extra = this.knowMods(u.cls, u.tiers, Math.max(0, (this.s?.wave ?? 0) - (u.w0 ?? this.s?.wave ?? 0)), u.owner);
    if (!u.ult) return baseStats(u.cls, u.tiers, extra);
    const own = PATH_ULTS[u.cls]?.[u.ultP ?? 0];
    if (own) return baseStats(u.cls, u.tiers, [...extra, own.mods]);   // a reworked unit's Ultimate: its own build plus its path's power
    // an Ultimate: every path at 5, but only the best build's range (plus perks and ULT_MODS), not all three paths' added up
    const s = baseStats(u.cls, u.tiers, [...extra, ULT_MODS]), plain = baseStats(u.cls, u.tiers);
    s.range = Math.min(s.range, s.range - plain.range + bestBuildRange(u.cls));
    return s;
  }
  /** A soldier's growing perk (Basic Training and the like): how many waves it has grown so far, its cap and the share
   * it gains a wave; null when it has none. */
  vetOf(u: Placed): { n: number; cap: number; dmg: number; rate: number } | null {
    if (u.hero) return null;
    const l = this.knowOf(u.owner).mods[u.cls]?.find((x) => x.mod.vet && u.tiers.every((t, i) => t >= x.need[i]));
    const v = l?.mod.vet; if (!v) return null;
    return { n: Math.min(v.cap, Math.max(0, (this.s?.wave ?? 0) - (u.w0 ?? this.s?.wave ?? 0))), cap: v.cap, dmg: v.dmg ?? 0, rate: v.rate ?? 0 };
  }
  /** Knowledge perks this soldier qualifies for with the tiers it has. */
  knowMods(cls: ClassId, tiers: Tiers, waves = 0, owner = this.me): Mods[] {
    const l = this.knowOf(owner).mods[cls]; if (!l) return [];
    return l.filter((x) => tiers[0] >= x.need[0] && tiers[1] >= x.need[1] && tiers[2] >= x.need[2]).map((x) => {
      const v = x.mod.vet; if (!v) return x.mod;
      const n = Math.min(v.cap, waves);   // training that grows with every wave on the field
      return { ...x.mod, dmgMul: 1 + (v.dmg ?? 0) * n, rate: 1 + (v.rate ?? 0) * n, range: (v.range ?? 0) * n, income: Math.round((v.income ?? 0) * n) };
    });
  }

  // ---------- heroes ----------
  heroLevel(u: Placed) { return heroLevelOf(u.hxp ?? 0); }
  /** This player's hero on the roof, if any. */
  myHero(by = this.me) { return this.s?.soldiers.find((u) => u.hero && u.owner === by); }
  heroOk(id: HeroId) { return this.open || heroDef(id).level <= this.level; }
  heroCost(id: HeroId) { return price(heroDef(id).cost, this.diff); }
  placeHero(id: HeroId, slot: number, by = this.me) {
    if (this.mirror) { this.forward?.('hero', { id, slot }); return null; }
    const s = this.s, d = HEROES.find((h) => h.id === id);
    if (!s || s.over || !d || (by === this.me && !this.heroOk(id)) || this.myHero(by) || !this.slotOk(slot) || this.soldierAt(slot) || !this.canBuildAt(slot, by)) return null;
    const c = this.heroCost(id);
    if (!this.pay(c, by)) return null;
    const u: Placed = { id: s.nextId++, cls: d.look, slot, tiers: [0, 0, 0], spent: c, target: 'first', kills: 0, owner: by, hero: id, hxp: 0, souls: 0, ready: [0, 0] };
    s.soldiers.push(u);
    this.statsCache.clear();
    this.save();
    this.emit('place', u); this.emit('change');
    return u;
  }
  private heroXp(u: Placed, n: number) {
    const was = this.heroLevel(u);
    u.hxp = (u.hxp ?? 0) + n;
    const now = this.heroLevel(u);
    if (now > was) { this.statsCache.clear(); this.emit('hero-level', { id: u.id, lv: now }); this.emit('change'); }
  }
  /** Father Mercy picks Heaven or Hell (once, from level 3). */
  heroPath(id: number, path: HeroPath, by = this.me) {
    if (this.mirror) { this.forward?.('hpath', { id, path }); return; }
    const u = this.soldier(id);
    if (!u || u.hero !== 'mercy' || u.owner !== by || u.path || this.heroLevel(u) < 3) return;
    u.path = path; this.statsCache.clear(); this.save(); this.emit('change');
  }
  /** Seconds until ability k is ready (0 = ready). */
  abilityWait(u: Placed, k: 0 | 1) { return Math.max(0, (u.ready?.[k] ?? 0) - (this.s?.clock ?? 0)); }
  /** Use ability k: checks the level and cooldown, then the scene carries it out (on 'ability'). */
  useAbility(id: number, k: 0 | 1, by = this.me) {
    if (this.mirror) { this.forward?.('ability', { id, k }); return true; }
    const u = this.soldier(id), s = this.s;
    if (!s || s.over || !u?.hero || u.owner !== by || !abilityOpen(u.hero, this.heroLevel(u), k, u.path) || this.abilityWait(u, k) > 0) return false;
    (u.ready ??= [0, 0])[k] = (s.clock ?? 0) + heroDef(u.hero).abilities[k].cd;
    this.emit('ability', { u, k }); this.emit('change');
    return true;
  }
  /** A zombie died near Father Mercy: a soul. Heaven turns every SOULS_PER into a life. */
  heroSoul(u: Placed) {
    const s = this.s; if (!s) return;
    u.souls = (u.souls ?? 0) + 1;
    if (u.souls % SOULS_PER === 0) {
      if (u.path === 'heaven' && s.lives < (s.maxLives ?? s.lives)) { s.lives++; this.emit('lives', -1); }
      if (u.path === 'hell') this.statsCache.clear();
      this.emit('change');
    }
  }
  /** Lives back (Father Mercy's Sanctuary), up to the starting lives. */
  heal(n: number) { const s = this.s; if (!s) return; s.lives = Math.min(s.maxLives ?? s.lives, s.lives + n); this.emit('lives', -n); this.emit('change'); }
  get heroMax() { return HERO_MAX; }
  /** Everything boosting a soldier: each aura in reach (its source and what it gives; only the strongest of each kind
   * counts), the front column's reach and Knowledge perks. For the panel and the rooftop markers. */
  boostsOf(u: Placed) {
    if (u.id === undefined) return this.boostsCalc(u);
    let b = this.boostCache.get(u.id);
    if (!b) { b = this.boostsCalc(u); this.boostCache.set(u.id, b); }
    return b;
  }
  boostsCalc(u: Placed) {
    const auras: { src: Placed; rate: number; range: number; dmg: number; dmgx: number; dist: number }[] = [];
    for (const o of this.s?.soldiers ?? []) {
      const os = this.ownStats(o), a = os.aura, dist = o.id === u.id ? 0 : slotDist(o.slot, u.slot);
      if (a && dist <= auraReach(os, o.slot) && (a.rate > 1 || a.range > 0 || a.dmg > 0 || (a.dmgx ?? 1) > 1)) auras.push({ src: o, rate: a.rate, range: a.range, dmg: a.dmg, dmgx: a.dmgx ?? 1, dist });
    }
    const best = { rate: Math.max(1, ...auras.map((a) => a.rate)), range: Math.max(0, ...auras.map((a) => a.range)), dmg: Math.max(0, ...auras.map((a) => a.dmg)), dmgx: Math.max(1, ...auras.map((a) => a.dmgx)) };
    const k = this.knowOf(u.owner), c = u.cls;
    const know = !u.hero && !!(k.dmg[c] || k.dmgMul[c] || k.rate[c] || k.range[c] || k.crit[c] || k.targets[c] || k.splash[c] || k.burn[c] || k.bossDmg[c] || this.knowMods(c, u.tiers, 0, u.owner).length);
    return { auras, best, front: u.slot < SLOTS && u.slot % COLS === COLS - 1, tower: towerOf(u.slot) >= 0, know };
  }
  /** The upgrade (or hero) that gives a soldier its aura, for naming it. */
  auraName(u: Placed) {
    if (u.hero) return 'Command aura';
    const d = soldierDef(u.cls);
    let nm = 'Aura';
    d.paths?.forEach((p, i) => { for (let t = 0; t < u.tiers[i]; t++) if (p.tiers[t].mods.aura) nm = p.tiers[t].name; });
    return nm;
  }
  /** A soldier's stats with its neighbours' auras and the front column's reach. */
  stats(u: Placed): Stats {
    let st = this.statsCache.get(u.id);
    if (st) return st;
    const near = (this.s?.soldiers ?? []).filter((o) => o.id !== u.id).map((o) => { const os = this.ownStats(o); return { stats: os, dist: slotDist(o.slot, u.slot), reach: auraReach(os, o.slot) }; });
    const own = this.ownStats(u);
    st = withAuras(own.aura ? { ...own } : own, own.aura ? [...near, { stats: own, dist: 0 }] : near, u.cls);
    if (u.slot < SLOTS && u.slot % COLS === COLS - 1) st = { ...st, range: Math.min(u.cls === 'sniper' ? 1 : 0.95, st.range + FRONT_RANGE) };
    if (towerOf(u.slot) >= 0) st = { ...st, range: st.range + TOWER_RANGE };
    const k = this.knowOf(u.owner), c = u.cls;
    if (!u.hero && (k.dmg[c] || k.dmgMul[c] || k.rate[c] || k.range[c] || k.crit[c] || k.targets[c] || k.splash[c] || k.burn[c] || k.bossDmg[c])) {
      st = { ...st, dmg: (st.dmg + (k.dmg[c] ?? 0)) * (k.dmgMul[c] ?? 1), rate: st.rate * (k.rate[c] ?? 1), range: Math.min(c === 'sniper' ? 1 : 0.95, st.range + (k.range[c] ?? 0)), crit: Math.min(0.9, st.crit + (k.crit[c] ?? 0)),
        targets: st.targets + (k.targets[c] ?? 0), splash: st.splash * (k.splash[c] ?? 1), burn: st.burn * (k.burn[c] ?? 1), bossDmg: st.bossDmg * (k.bossDmg[c] ?? 1) };
    }
    if (u.hero === 'mercy' && u.path === 'hell' && u.souls) st = { ...st, dmg: st.dmg * (1 + Math.min(0.4, Math.floor(u.souls / SOULS_PER) * 0.02)) };
    if (this.high(u.slot)) st = { ...st, range: st.range * HIGH_RANGE };   // high ground sees further
    else if (this.inDark(u.slot) && st.range < 0.999) st = { ...st, range: st.range * DARK_RANGE };   // out of the lamplight
    this.statsCache.set(u.id, st);
    return st;
  }

  // ---------- co-op: players leaving and coming back ----------
  /** A player's connection dropped: their rejoin clock starts. */
  disconnected(id: string) { const p = this.player(id); if (p && !p.out && !p.dcAt) { p.dcAt = Date.now(); this.emit('players'); this.emit('change'); } }
  /** They're back in time. Returns false if they were already removed. */
  reconnected(id: string) { const p = this.player(id); if (!p || p.out) return false; if (p.dcAt) { delete p.dcAt; this.emit('players'); this.emit('change'); } return true; }
  /** Remove a player for good: their cash is split equally among the others, and their soldiers are dealt out at
   * random (as evenly as possible). Their section opens to everyone. */
  removePlayer(id: string, reason: 'timeout' | 'vote-split' | 'vote-kick') {
    const s = this.s, p = this.player(id);
    if (!s || !p || p.out) return;
    const heirs = s.players.filter((x) => !x.out && x.id !== id);
    p.out = true; delete p.dcAt;
    if (heirs.length) {
      const each = p.cash / heirs.length;
      for (const h of heirs) h.cash += each;
      const theirs = shuffle(s.soldiers.filter((u) => u.owner === id));
      const order = shuffle([...heirs]);
      theirs.forEach((u, i) => { u.owner = order[i % order.length].id; });
      for (const g of s.gadgets ?? []) if (g.owner === id) g.owner = order[Math.floor(Math.random() * order.length)].id;
    }
    p.cash = 0;
    this.statsCache.clear();
    this.save();
    this.emit('removed', { id, reason }); this.emit('players'); this.emit('change');
  }
  /** Host: anyone whose rejoin time ran out is removed. */
  checkTimeouts(now = Date.now()) { for (const p of this.s?.players ?? []) if (p.dcAt && !p.out && now - p.dcAt >= REJOIN_MS) this.removePlayer(p.id, 'timeout'); }

  // ---------- saving ----------
  /** Co-op guest: take the host's state as ours. */
  adopt(state: RunSave) {
    const prev = this.s && this.s.room === state.room ? this.s.wave : state.wave;
    const same = !!this.s && this.s.room === state.room, old = this.s;
    const newKills = same ? state.kills - old!.kills : 0;
    if (!same) this.knowByOwner.clear();
    this.s = state;
    // guests: soldier XP like the host's rules: own soldiers' kills on a maze map, the team's kills shared on the rooftop
    if (state.layout === 'maze') { if (same) for (const u of state.soldiers) if (u.owner === this.me && !u.hero) this.ownXp(u.cls, u.kills - (old!.soldiers.find((x) => x.id === u.id)?.kills ?? u.kills)); }
    else this.shareXp(newKills);
    for (let n = prev; n < state.wave; n++) this.earnXp(n);   // guests earn XP for the waves the team clears
    if (state.wave > prev) { this.record(); this.saveProfile(); }
    this.statsCache.clear(); this.emit('change');
  }
  private saveProfile() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile)); } catch { /* storage blocked */ } }
  save() {
    if (this.mirror) return;
    try {
      if (this.s) localStorage.setItem(RUN_KEY, JSON.stringify(this.s)); else localStorage.removeItem(RUN_KEY);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
    } catch { /* storage blocked */ }
  }
  load() {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null;
      if (p) this.profile = { best: p.best ?? {}, medals: p.medals ?? [], runs: p.runs ?? 0, kills: p.kills ?? 0, autoWave: false, map: p.map,   // a reload turns AUTO off: the game waits between waves until Start is pressed
        xp: p.xp ?? 0, bounty: p.bounty ?? 0,
        wins: p.wins ?? (p.medals ?? []).map((d) => winKey('tour', d, 'standard')), sxp: p.sxp ?? {}, unl: p.unl ?? {}, ult: p.ult ?? [], know: (p.know ?? []).filter((id) => KNOWLEDGE.some((k) => k.id === id)), knowOff: p.knowOff, tipsOff: p.tipsOff, pv: PATH_V };
      if (p && (p.pv ?? 1) < PATH_V) {   // unlocks and Ultimates follow their paths to the new order
        const pr = this.profile, at = (c: ClassId, old: number) => PATH_MOVE[c]?.indexOf(old) ?? old;
        for (const c of Object.keys(pr.unl ?? {}) as ClassId[]) if (PATH_MOVE[c]) pr.unl![c] = pr.unl![c]!.map((x) => { const [pp, t] = x.split('-').map(Number); return `${at(c, pp)}-${t}`; });
        pr.ult = (pr.ult ?? []).map((x) => { const [c, pp] = x.split(':') as [ClassId, string?]; return pp === undefined || !PATH_MOVE[c] ? x : `${c}:${at(c, Number(pp))}` as `${ClassId}:${number}`; });
        this.saveProfile();
      }
      const r = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as (RunSave | RunSaveV1) & { over?: boolean } | null;
      if (!r || r.over) return;
      let s = r as RunSave;
      if (r.v === 1) {   // solo runs from before co-op: one player owns everything
        const o = r as RunSaveV1;
        s = { ...(r as unknown as RunSave), v: 2, players: [{ id: this.me, name: 'You', cash: o.cash, section: 0, kills: o.kills ?? 0 }], soldiers: o.soldiers.map((u) => ({ ...u, owner: this.me })) };
      }
      if ((s.pv ?? 1) < PATH_V) {   // soldiers' tiers follow their paths to the new order; an undo copy from before is dropped
        for (const u of s.soldiers) { const m = PATH_MOVE[u.cls]; if (!m || u.hero) continue; u.tiers = m.map((o) => u.tiers[o]) as Tiers; if (u.ultP !== undefined) u.ultP = m.indexOf(u.ultP); }
        s.pv = PATH_V; s.retry = undefined;
      }
      // a co-op run isn't resumed from this device's copy (the room's host has the real one); solo runs are
      if (!s.room && DIFFS.some((d) => d.id === s.diff)) { s.soldiers = s.soldiers.filter((u) => u.slot < SLOTS || isSpot(u.slot) || towerOf(u.slot) >= 0); this.s = s; }   // maze spots are numbered from MAZE_SLOT
    } catch { /* a damaged save starts fresh */ }
  }
}
export const run = new Run();
