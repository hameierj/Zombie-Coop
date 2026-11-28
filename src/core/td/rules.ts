// Tower defense rules that work on the data: a soldier's stats after its upgrades, the "one path to 5, a second to 2"
// rule, prices and sell value, and the waves (set by hand-written rules, the same every run).
import type { ClassId } from '../model.ts';
import { ALPHA, ARMOUR, AURA_SLOTS, FERAL, SELL_BACK, ZTYPES, soldierDef, type DiffDef, type Mods, type ZType } from './data.ts';

export type Tiers = [number, number, number];

// ---------- soldiers ----------
export interface Stats {
  dmg: number; rate: number; range: number; targets: number; crit: number; critx: number; splash: number;
  slow: number; stun: number; burn: number; knock: number; mark: number; ap: boolean; evo?: 0 | 1;
  execute: number; bossDmg: number;
  aura: { rate: number; range: number; dmg: number } | null;
}
/** Upgrades bought on a soldier, in path order. */
export function mods(cls: ClassId, tiers: Tiers): Mods[] {
  const d = soldierDef(cls), out: Mods[] = [];
  d.paths?.forEach((p, i) => { for (let k = 0; k < tiers[i]; k++) out.push(p.tiers[k].mods); });
  return out;
}
/** A soldier's own stats (before auras from its neighbours). */
export function baseStats(cls: ClassId, tiers: Tiers): Stats {
  const d = soldierDef(cls);
  const s: Stats = { dmg: d.dmg, rate: d.rate, range: d.range, targets: d.targets, crit: d.crit, critx: 2, splash: d.splash ?? 0, slow: 0, stun: 0, burn: d.burn ?? 0, knock: d.knock ?? 0, mark: 0, ap: !!d.ap, execute: 0, bossDmg: 1, aura: null };
  let dmgMul = 1;
  // the gun art follows the path that's furthest along (tier 3+)
  const evoPath = tiers[0] >= 3 || tiers[1] >= 3 ? (tiers[0] >= tiers[1] ? 0 : 1) : -1;
  for (const m of mods(cls, tiers)) {
    s.dmg += m.dmg ?? 0; dmgMul *= m.dmgMul ?? 1; s.rate *= m.rate ?? 1; s.range += m.range ?? 0; s.targets += m.targets ?? 0;
    s.crit += m.crit ?? 0; s.critx += m.critx ?? 0; s.splash += m.splash ?? 0;
    s.slow = Math.max(s.slow, m.slow ?? 0); s.stun = Math.max(s.stun, m.stun ?? 0); s.burn = Math.max(s.burn, m.burn ?? 0);
    s.knock = Math.max(s.knock, m.knock ?? 0); s.mark = Math.max(s.mark, m.mark ?? 0); if (m.ap) s.ap = true;
    s.execute = Math.max(s.execute, m.execute ?? 0); s.bossDmg = Math.max(s.bossDmg, m.bossDmg ?? 1);
    if (m.aura) s.aura = { rate: Math.max(s.aura?.rate ?? 1, m.aura.rate ?? 1), range: Math.max(s.aura?.range ?? 0, m.aura.range ?? 0), dmg: Math.max(s.aura?.dmg ?? 0, m.aura.dmg ?? 0) };
  }
  if (evoPath >= 0) s.evo = soldierDef(cls).paths?.[evoPath as 0 | 1]?.tiers.find((x) => x.mods.evo !== undefined)?.mods.evo;
  s.dmg *= dmgMul;
  s.range = Math.min(cls === 'sniper' ? 1 : 0.95, s.range);
  s.crit = Math.min(0.9, s.crit);
  return s;
}
/** Stats with the auras of soldiers nearby (`near` = their stats and distance in slots). */
export function withAuras(s: Stats, near: { stats: Stats; dist: number }[], cls: ClassId): Stats {
  const out = { ...s };
  let rate = 1, range = 0, dmg = 0;
  for (const n of near) if (n.stats.aura && n.dist <= AURA_SLOTS) { rate = Math.max(rate, n.stats.aura.rate); range = Math.max(range, n.stats.aura.range); dmg = Math.max(dmg, n.stats.aura.dmg); }
  out.rate *= rate; out.dmg += dmg; out.range = Math.min(cls === 'sniper' ? 1 : 0.95, out.range + range);
  return out;
}
/** Damage per second against one zombie (crits averaged in). */
export const dps = (s: Stats) => s.dmg * s.rate * (1 + s.crit * (s.critx - 1));

/** Can path `p` go up a tier? One path may reach tier 5, one other may reach tier 2, and the third stays closed. */
export function canUpgrade(tiers: Tiers, p: number): { ok: boolean; why?: string } {
  const next = tiers[p] + 1;
  if (next > 5) return { ok: false, why: 'Maxed' };
  const others = tiers.filter((_, i) => i !== p);
  const opened = others.filter((x) => x > 0).length;
  if (tiers[p] === 0 && opened >= 2) return { ok: false, why: 'Two paths already chosen' };
  if (next > 2 && others.some((x) => x > 2)) return { ok: false, why: 'Another path is past tier 2' };
  return { ok: true };
}
export const upgradeCost = (cls: ClassId, p: number, tier: number, diff: DiffDef) => price(soldierDef(cls).paths![p].tiers[tier].cost, diff);
/** Prices are rounded to $5. */
export const price = (base: number, diff: DiffDef) => Math.max(5, Math.round((base * diff.price) / 5) * 5);
export const sellValue = (spent: number) => Math.floor(spent * SELL_BACK);

// ---------- waves ----------
/** A seeded random generator, so every run gets the same waves. */
export function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export interface Spawn { type: string; at: number; armour?: boolean; variety?: 0 | 1 | 2 }
export interface WaveDef { n: number; spawns: Spawn[]; boss?: { hp: number; kind: number }; duration: number; hpMult: number }
/** Total zombie health a wave brings (before the difficulty's multiplier). */
/** Balance knobs can be overridden from the sim's environment (BA, BB, BC, BM); the game uses the defaults. */
const env = (k: string, d: number) => Number((globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[k] ?? d);
export const BUDGET = { a: env('BA', 25), b: env('BB', 2), c: env('BC', 0.03) };
export const waveBudget = (n: number) => BUDGET.a * n + BUDGET.b * n * n + BUDGET.c * n * n * n;
/** Zombie health climbs from wave 40: +3% a wave to 80, then +6% a wave. */
export function hpClimb(n: number) {
  if (n <= 40) return 1;
  if (n <= 80) return 1.03 ** (n - 40);
  return 1.03 ** 40 * 1.06 ** (n - 80);
}
/** A boss's health on boss wave n (10, 20, 30, …). */
export const bossHp = (n: number) => BOSS_MULT * waveBudget(n);
/** A boss has this many times the health of a whole wave (it walks slowly; everything on the roof gets a go at it). */
export const BOSS_MULT = env('BM', 1.2);
export const SPAWN_SECONDS = (n: number) => Math.min(32, 8 + 0.4 * n);
/** Wave n: zombie types that are out by then, weighted toward the newest; set by n alone. */
export function waveDef(n: number, diff: DiffDef, mutations = false): WaveDef {
  const r = rng(n * 7919 + 13);
  // a difficulty's extra (or reduced) zombie health phases in over the first 40 waves; its prices apply from the start
  const climb = hpClimb(n) * (1 + (diff.hp - 1) * Math.min(1, n / 40));
  const boss = n % 10 === 0;
  let budget = waveBudget(n) * (boss ? 0.6 : 1);
  const open = ZTYPES.filter((z) => z.from <= n);
  // the newest type is the headline of a wave; older ones fill in. Types far too weak for the wave drop out, so
  // late waves don't become thousands of shamblers.
  const minHp = waveBudget(n) / 220;
  const pool = open.filter((z, i) => z.hp >= minHp || i >= open.length - 2);
  const weight = (z: ZType) => 1 + (pool.indexOf(z) + 1) ** 1.4;
  const tw = pool.reduce((a, z) => a + weight(z), 0);
  const pick = () => { let x = r() * tw; for (const z of pool) if ((x -= weight(z)) < 0) return z; return pool[pool.length - 1]; };
  const list: Spawn[] = [];
  // twists every 5th wave (not boss waves): a rush of the fastest type, or a block of the toughest
  const twist = !boss && n % 5 === 0 ? (n / 5) % 2 : -1;
  while (budget > 0) {
    let z = pick();
    if (twist === 0) z = [...pool].sort((a, b) => b.speed - a.speed)[r() < 0.7 ? 0 : 1] ?? z;
    if (twist === 1) z = [...pool].sort((a, b) => b.hp - a.hp)[r() < 0.6 ? 0 : 1] ?? z;
    const s: Spawn = { type: z.id, at: 0 };
    let hp = z.hp;
    if (n >= (mutations ? 6 : ARMOUR.from) && r() < ARMOUR.chance * (mutations ? 4 : 1)) { s.armour = true; hp *= ARMOUR.hp; }
    const v = r();
    const am = mutations ? 3 : 1, from = mutations ? 0.4 : 1;
    if (n >= ALPHA.from * from && v < ALPHA.chance * am) { s.variety = 2; hp *= ALPHA.mult; } else if (n >= FERAL.from * from && v < (FERAL.chance + ALPHA.chance) * am) { s.variety = 1; hp *= FERAL.mult; }
    list.push(s);
    budget -= hp;
  }
  // spread over the wave's spawn time, in small clumps
  const dur = SPAWN_SECONDS(n);
  list.forEach((s, i) => { s.at = (i / list.length) * dur * (0.85 + r() * 0.15); });
  list.sort((a, b) => a.at - b.at);
  return { n, spawns: list, boss: boss ? { hp: bossHp(n) * climb, kind: n / 10 } : undefined, duration: dur, hpMult: climb };
}
/** Health, cash and lives of one spawn. */
export function spawnStats(s: Spawn, mult: number) {
  const z = ZTYPES.find((x) => x.id === s.type)!;
  const v = s.variety === 2 ? ALPHA.mult : s.variety === 1 ? FERAL.mult : 1;
  const a = s.armour ? ARMOUR.hp : 1;
  return { hp: z.hp * v * a * mult, cash: Math.round(z.cash * v * (s.armour ? ARMOUR.cash : 1)), lives: Math.ceil(z.lives * (s.variety ? v / 2 : 1)) };
}
