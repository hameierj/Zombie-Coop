// The tower defense run: cash, lives, the wave, and the soldiers on the rooftop. No rendering here: the battle scene
// reads it and reports kills and leaks; the UI calls place / upgrade / sell. Saved between waves so a reload resumes.
import type { ClassId } from '../model.ts';
import { DIFFS, START_CASH, diffDef, soldierDef, waveBonus, type DiffId, type MapId } from './data.ts';
import { baseStats, canUpgrade, price, sellValue, upgradeCost, withAuras, type Stats, type Tiers } from './rules.ts';

/** This copy of the game plays tower defense (docs/td-design.md). */
export const TD = true;
/** The rooftop: 100 slots (5 across, 20 down). In co-op it's split into equal sections in slot order: 2 players 50
 * each, 3 players 33 each (the last slot unused), 4 players 25 each. */
export const COLS = 5, ROWS = 20, SLOTS = COLS * ROWS;
export const sectionSize = (players: number) => Math.floor(SLOTS / Math.max(1, players));
/** Which player's section a slot is in (or -1 for a leftover slot). */
export const sectionOf = (slot: number, players: number) => { const k = Math.floor(slot / sectionSize(players)); return k < players ? k : -1; };
/** Auto waves: each wave starts by itself after this many seconds, and all cash earned is worth AUTO_BONUS more. */
export const AUTO_DELAY = 1.2, AUTO_BONUS = 0.1;
export const SPEEDS = [1, 2, 3, 4];
/** The front column of the rooftop reaches a little further up the road. */
export const FRONT_RANGE = 0.04;
export type Targeting = 'first' | 'last' | 'strong' | 'close';
export const TARGETING: Targeting[] = ['first', 'last', 'strong', 'close'];

export interface Placed { id: number; cls: ClassId; slot: number; tiers: Tiers; spent: number; target: Targeting; kills: number }
export interface RunSave {
  v: 1; diff: DiffId; map?: MapId; wave: number; cash: number; lives: number; soldiers: Placed[]; nextId: number; kills: number;
  /** Set once the final wave is cleared; play can go on (Endless). */
  won?: boolean; over?: boolean; startedAt: number;
}
export interface Profile { best: Partial<Record<DiffId, number>>; medals: DiffId[]; runs: number; kills: number; autoWave?: boolean; map?: MapId }

const RUN_KEY = 'zombie-coop-td-run', PROFILE_KEY = 'zombie-coop-td-profile';
type Listener = (evt: string, data?: unknown) => void;
const slotRC = (slot: number) => [Math.floor(slot / COLS), slot % COLS] as const;
export const slotDist = (a: number, b: number) => { const [r1, c1] = slotRC(a), [r2, c2] = slotRC(b); return Math.hypot(r1 - r2, c1 - c2); };

export class Run {
  s: RunSave | null = null;
  profile: Profile = { best: {}, medals: [], runs: 0, kills: 0 };
  /** Game speed (1–4×), not saved. */
  speed = 1;
  /** Auto waves (remembered): the next wave starts by itself, and cash earned is worth 10% more. */
  get autoWave() { return !!this.profile.autoWave; }
  set autoWave(on: boolean) { this.profile.autoWave = on; this.save(); this.emit('change'); }
  /** Cash multiplier right now. */
  get cashMult() { return this.autoWave ? 1 + AUTO_BONUS : 1; }
  private listeners: Listener[] = [];
  private statsCache = new Map<number, Stats>();
  on(fn: Listener) { this.listeners.push(fn); }
  emit(evt: string, data?: unknown) { for (const l of this.listeners) l(evt, data); }

  get diff() { return diffDef(this.s?.diff ?? 'medium'); }
  get active() { return !!this.s && !this.s.over; }
  start(diff: DiffId, map: MapId = this.profile.map ?? 'tour') {
    const d = diffDef(diff);
    this.profile.map = map;
    this.s = { v: 1, diff, map, wave: 1, cash: START_CASH, lives: d.lives, soldiers: [], nextId: 1, kills: 0, startedAt: Date.now() };
    this.profile.runs++;
    this.statsCache.clear();
    this.save();
    this.emit('start'); this.emit('change');
  }
  quit() { this.s = null; this.save(); this.emit('quit'); this.emit('change'); }

  // ---------- cash and lives ----------
  canAfford(c: number) { return !!this.s && this.s.cash >= c; }
  private pay(c: number) { if (!this.canAfford(c)) return false; this.s!.cash -= c; return true; }
  /** Earn cash (kills, wave bonus): auto waves add 10%. Cash is kept with fractions and shown rounded down. */
  gain(c: number) { if (this.s) { this.s.cash += c * this.cashMult; this.emit('cash'); } }
  /** A zombie reached the barricade. Returns true if that ended the run. */
  loseLives(n: number) {
    const s = this.s;
    if (!s || s.over) return false;
    s.lives = Math.max(0, s.lives - n);
    this.emit('lives', n);
    if (s.lives > 0) return false;
    s.over = true;
    this.record();
    this.save();
    this.emit('lost');
    return true;
  }
  killed(soldierId?: number) {
    if (!this.s) return;
    this.s.kills++; this.profile.kills++;
    const u = this.s.soldiers.find((x) => x.id === soldierId); if (u) u.kills++;
  }
  /** Wave n is over (everything in it dead or through): the clear bonus, then the next wave is up. */
  waveCleared(n: number) {
    const s = this.s;
    if (!s || s.over || n !== s.wave) return;
    s.cash += waveBonus(n) * this.cashMult;
    s.wave = n + 1;
    this.record();
    const final = n === this.diff.waves && !s.won;
    if (final) { s.won = true; if (!this.profile.medals.includes(s.diff)) this.profile.medals.push(s.diff); }
    this.save();
    this.emit('wave-cleared', n);
    if (final) this.emit('won');
    this.emit('change');
  }
  private record() { const s = this.s!; const done = s.wave - 1; if (done > (this.profile.best[s.diff] ?? 0)) this.profile.best[s.diff] = done; }

  // ---------- soldiers ----------
  soldierAt(slot: number) { return this.s?.soldiers.find((u) => u.slot === slot); }
  soldier(id: number) { return this.s?.soldiers.find((u) => u.id === id); }
  placeCost(cls: ClassId) { return price(soldierDef(cls).cost, this.diff); }
  place(cls: ClassId, slot: number) {
    const s = this.s;
    if (!s || s.over || soldierDef(cls).soon || slot < 0 || slot >= SLOTS || this.soldierAt(slot)) return null;
    const c = this.placeCost(cls);
    if (!this.pay(c)) return null;
    const u: Placed = { id: s.nextId++, cls, slot, tiers: [0, 0, 0], spent: c, target: 'first', kills: 0 };
    s.soldiers.push(u);
    this.statsCache.clear();
    this.save();
    this.emit('place', u); this.emit('change');
    return u;
  }
  upgradeCost(u: Placed, p: number) { return upgradeCost(u.cls, p, u.tiers[p], this.diff); }
  canUpgrade(u: Placed, p: number) { const r = canUpgrade(u.tiers, p); return r.ok ? { ok: this.canAfford(this.upgradeCost(u, p)), why: '' } : { ok: false, why: r.why ?? '' }; }
  upgrade(id: number, p: number) {
    const u = this.soldier(id);
    if (!u || !this.s || this.s.over || !canUpgrade(u.tiers, p).ok) return false;
    const c = this.upgradeCost(u, p);
    if (!this.pay(c)) return false;
    u.tiers = [...u.tiers] as Tiers; u.tiers[p]++; u.spent += c;
    this.statsCache.clear();
    this.save();
    this.emit('upgrade', { id, p }); this.emit('change');
    return true;
  }
  sellValue(u: Placed) { return sellValue(u.spent); }
  sell(id: number) {
    const s = this.s, u = this.soldier(id);
    if (!s || !u) return;
    s.cash += this.sellValue(u);
    s.soldiers = s.soldiers.filter((x) => x.id !== id);
    this.statsCache.clear();
    this.save();
    this.emit('sell', u); this.emit('change');
  }
  setTarget(id: number, t: Targeting) { const u = this.soldier(id); if (u) { u.target = t; this.save(); this.emit('change'); } }
  /** A soldier's stats with its neighbours' auras and the front column's reach. */
  stats(u: Placed): Stats {
    let st = this.statsCache.get(u.id);
    if (st) return st;
    const near = (this.s?.soldiers ?? []).filter((o) => o.id !== u.id).map((o) => ({ stats: baseStats(o.cls, o.tiers), dist: slotDist(o.slot, u.slot) }));
    const own = baseStats(u.cls, u.tiers);
    st = withAuras(own.aura ? { ...own } : own, own.aura ? [...near, { stats: own, dist: 0 }] : near, u.cls);
    if (u.slot % COLS === COLS - 1) st = { ...st, range: Math.min(u.cls === 'sniper' ? 1 : 0.95, st.range + FRONT_RANGE) };
    this.statsCache.set(u.id, st);
    return st;
  }

  // ---------- saving ----------
  save() {
    try {
      if (this.s) localStorage.setItem(RUN_KEY, JSON.stringify(this.s)); else localStorage.removeItem(RUN_KEY);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
    } catch { /* storage blocked */ }
  }
  load() {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null;
      if (p) this.profile = { best: p.best ?? {}, medals: p.medals ?? [], runs: p.runs ?? 0, kills: p.kills ?? 0, autoWave: !!p.autoWave, map: p.map };
      const r = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as RunSave | null;
      if (r && r.v === 1 && !r.over && DIFFS.some((d) => d.id === r.diff)) { this.s = r; r.soldiers = r.soldiers.filter((u) => u.slot < SLOTS); }
    } catch { /* a damaged save starts fresh */ }
  }
}
export const run = new Run();
