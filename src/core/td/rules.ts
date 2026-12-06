// Tower defense rules that work on the data: a soldier's stats after its upgrades, the "one path to 5, a second to 2"
// rule, prices and sell value, and the waves (set by hand-written rules, the same every run).
import type { ClassId } from '../model.ts';
import { AURA_SLOTS, CAMO, REGROW, SELL_BACK, ZTYPES, rbe, soldierDef, ztype, type DiffDef, type Mods, type ZType, type ZoneDef } from './data.ts';

export type Tiers = [number, number, number];

// ---------- soldiers ----------
export interface Stats {
  dmg: number; rate: number; range: number; targets: number; crit: number; critx: number; splash: number;
  slow: number; stun: number; burn: number; knock: number; mark: number; ap: boolean; evo?: 0 | 1;
  execute: number; bossDmg: number; bossStun?: number;
  /** Sees stealth zombies; explosive hits (break armour, black zombies ignore them). */
  detect: boolean; blast: boolean;
  aura: { rate: number; range: number; dmg: number; detect?: boolean; dmgx?: number; crit?: number } | null;
  /** Signature moves from the highest tier that has one (see Mods). */
  zone?: ZoneDef; burst?: { every: number; shots: number }; power?: { every: number; mult: number }; spin?: number;
  /** Money (see Mods). */
  bounty?: number; income?: number; interest?: { pct: number; cap: number };
  /** A Knowledge perk's zone (left where it shoots, as well as any zone from its tiers). */
  pzone?: ZoneDef;
}
/** Upgrades bought on a soldier, in path order. */
export function mods(cls: ClassId, tiers: Tiers): Mods[] {
  const d = soldierDef(cls), out: Mods[] = [];
  d.paths?.forEach((p, i) => { for (let k = 0; k < tiers[i]; k++) out.push(p.tiers[k].mods); });
  return out;
}
/** A soldier's own stats (before auras from its neighbours). */
export function baseStats(cls: ClassId, tiers: Tiers, extra: Mods[] = []): Stats {
  const d = soldierDef(cls);
  const s: Stats = { dmg: d.dmg, rate: d.rate, range: d.range, targets: d.targets, crit: d.crit, critx: 2, splash: d.splash ?? 0, slow: d.slow ?? 0, stun: d.stun ?? 0, burn: d.burn ?? 0, knock: d.knock ?? 0, mark: 0, ap: !!d.ap, execute: 0, bossDmg: 1, detect: !!d.detect, blast: !!d.blast, aura: d.aura ? { rate: d.aura.rate ?? 1, range: d.aura.range ?? 0, dmg: d.aura.dmg ?? 0, detect: !!d.aura.detect, dmgx: d.aura.dmgx ?? 1, crit: d.aura.crit ?? 0 } : null };
  if (d.income) s.income = d.income;
  let dmgMul = 1;
  // the gun art follows the path that's furthest along (tier 3+)
  for (const m of [...mods(cls, tiers), ...extra]) {
    s.dmg += m.dmg ?? 0; dmgMul *= m.dmgMul ?? 1; s.rate *= m.rate ?? 1; s.range += m.range ?? 0; s.targets += m.targets ?? 0;
    s.crit += m.crit ?? 0; s.critx += m.critx ?? 0; s.splash += m.splash ?? 0;
    s.slow = Math.max(s.slow, m.slow ?? 0); s.stun = Math.max(s.stun, m.stun ?? 0); s.burn = Math.max(s.burn, m.burn ?? 0);
    s.knock = Math.max(s.knock, m.knock ?? 0); s.mark = Math.max(s.mark, m.mark ?? 0); if (m.ap) s.ap = true;
    s.execute = Math.max(s.execute, m.execute ?? 0); s.bossDmg = Math.max(s.bossDmg, m.bossDmg ?? 1);
    if (m.detect) s.detect = true; if (m.blast) s.blast = true; if (m.bossStun) s.bossStun = Math.max(s.bossStun ?? 0, m.bossStun);
    if (m.bounty) s.bounty = Math.max(s.bounty ?? 0, m.bounty); if (m.income) s.income = (s.income ?? 0) + m.income; if (m.interest && m.interest.pct >= (s.interest?.pct ?? 0)) s.interest = m.interest;
    if (m.zone) s.zone = m.zone; if (m.pzone) s.pzone = m.pzone; if (m.burst && (!s.burst || m.burst.shots / m.burst.every > s.burst.shots / s.burst.every)) s.burst = m.burst;   // (the stronger fan wins, so a perk's small fan never replaces a tier's)
    if (m.power && (!s.power || m.power.mult / m.power.every > s.power.mult / s.power.every)) s.power = m.power; if (m.spin) s.spin = Math.max(s.spin ?? 0, m.spin);
    if (m.aura) s.aura = { rate: Math.max(s.aura?.rate ?? 1, m.aura.rate ?? 1), range: Math.max(s.aura?.range ?? 0, m.aura.range ?? 0), dmg: Math.max(s.aura?.dmg ?? 0, m.aura.dmg ?? 0), detect: !!(s.aura?.detect || m.aura.detect), dmgx: Math.max(s.aura?.dmgx ?? 1, m.aura.dmgx ?? 1), crit: Math.max(s.aura?.crit ?? 0, m.aura.crit ?? 0) };
  }
  // the weapon swaps at whichever tier says it does (a Revolver at tier 2 is a revolver from tier 2): the swap from the
  // highest tier bought wins, and the path that's further along breaks a tie
  let evoT = 0;
  for (const p of [0, 1]) { const ts = d.paths?.[p]?.tiers; if (!ts) continue; for (let k = 0; k < tiers[p]; k++) if (ts[k].mods.evo !== undefined && (k + 1 > evoT || (k + 1 === evoT && tiers[p] > tiers[1 - p]))) { s.evo = ts[k].mods.evo; evoT = k + 1; } }
  s.dmg *= dmgMul;
  s.range = Math.min(cls === 'sniper' ? 1 : 0.95, s.range);
  s.crit = Math.min(0.9, s.crit);
  return s;
}
/** The longest reach any legal build of this soldier has (one path at 5, a second at 2). An Ultimate has all three paths
 * at 5, but their range upgrades don't stack past this (owner 2026-12-01: The Old Guard looked like it had global range);
 * it gets ULT_MODS' range on top instead. */
const bestRange = new Map<ClassId, number>();
export function bestBuildRange(cls: ClassId) {
  let r = bestRange.get(cls);
  if (r === undefined) {
    r = 0;
    for (const [a, b] of [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]]) { const t: Tiers = [0, 0, 0]; t[a] = 5; t[b] = 2; r = Math.max(r, baseStats(cls, t).range); }
    bestRange.set(cls, r);
  }
  return r;
}
/** Stats with the auras of soldiers nearby (`near` = their stats and distance in slots). */
export function withAuras(s: Stats, near: { stats: Stats; dist: number; reach?: number }[], cls: ClassId): Stats {
  const out = { ...s };
  let rate = 1, range = 0, dmg = 0, dmgx = 1, crit = 0;
  for (const n of near) if (n.stats.aura && n.dist <= (n.reach ?? AURA_SLOTS)) { rate = Math.max(rate, n.stats.aura.rate); range = Math.max(range, n.stats.aura.range); dmg = Math.max(dmg, n.stats.aura.dmg); dmgx = Math.max(dmgx, n.stats.aura.dmgx ?? 1); crit = Math.max(crit, n.stats.aura.crit ?? 0); if (n.stats.aura.detect) out.detect = true; }
  // a flat bonus first, then the share (the Comms Specialist's Firepower), so slow heavy guns gain as much as fast light ones
  out.rate *= rate; out.dmg = (out.dmg + dmg) * dmgx; out.range = Math.min(cls === 'sniper' ? 1 : 0.95, out.range + range); out.crit = Math.min(0.9, out.crit + crit);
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
export interface Spawn { type: string; at: number; lvl?: number; camo?: boolean; regrow?: boolean }
export interface WaveDef { n: number; spawns: Spawn[]; boss?: { hp: number; kind: number; pack: BossSlot[] }; duration: number; hpMult: number }
/** One boss of a boss wave: which horde's boss it is (see the model's boss order) and its share of the wave's boss health. */
export interface BossSlot { kind: number; share: number }
/** The bosses of boss wave n, in the order they walk on (owner 2026-12-01: several at a time, a set line-up). The wave's
 * own boss leads with half the health; the bosses of the waves before it come back behind it, up to four, sharing the
 * other half. Wave 10 has its boss alone. */
export function bossPack(n: number): BossSlot[] {
  const k = Math.round(n / 10), back = Math.min(4, k - 1);
  const out: BossSlot[] = [{ kind: k, share: back ? 0.5 : 1 }];
  for (let i = 1; i <= back; i++) out.push({ kind: k - i, share: 0.5 / back });
  return out;
}
/** Balance knobs can be overridden from the sim's environment (BA, BB, BC, BD, BM); the game uses the defaults. */
const env = (k: string, d: number) => Number((globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[k] ?? d);
export const BUDGET = { a: env('BA', 14), b: env('BB', 6), c: env('BC', 0.55), d: env('BD', 0.012) };
/** Total hits a wave brings (before the difficulty), in levels: every level of every zombie counts. */
export const waveBudget = (n: number) => BUDGET.a + BUDGET.b * n + BUDGET.c * n * n + BUDGET.d * n * n * n;
/** Big zombies' and bosses' health climbs from wave 40: +3% a wave to 80, then +6% a wave. */
export function hpClimb(n: number) {
  if (n <= 40) return 1;
  if (n <= 80) return 1.03 ** (n - 40);
  return 1.03 ** 40 * 1.06 ** (n - 80);
}
/** A boss's health (hits) on boss wave n (10, 20, 30, …). */
/** Boss health in hits: a small share of a wave's hits early on, growing to BOSS_MULT× by wave 60. */
export const bossHp = (n: number) => BOSS_MULT * (0.25 + 0.75 * Math.min(1, n / 60) ** 1.6) * waveBudget(n);
export const BOSS_MULT = env('BM', 1.2);
/** Kill cash falls off late, as in a well-known tower defense (owner 2026-12-01): the share of $1 a hit that wave n
 * pays. Applies to every hit's cash, bounty extras and boss payouts. */
export const cashRate = (n: number) => (n <= 50 ? 1 : n <= 60 ? 0.5 : n <= 85 ? 0.2 : n <= 100 ? 0.1 : 0.05);
/** A boss pays this share of its health when it dies (before `cashRate`). */
export const BOSS_CASH = 1 / 8;
export const SPAWN_SECONDS = (n: number) => Math.min(32, 14 + 0.3 * n);
/** One spawn group's kinds at wave n: greens by level, the colours, Bloaters, the big zombies. */
interface Pick { type: string; lvl?: number; hits: number; from: number }
function picks(n: number, hpMult: number): Pick[] {
  const out: Pick[] = [];
  for (const [lvl, from] of [[1, 1], [2, 3], [3, 6], [4, 10], [5, 13]] as const) if (n >= from) out.push({ type: 'green', lvl, hits: lvl, from });
  for (const z of ZTYPES) if (z.id !== 'green' && n >= z.from) out.push({ type: z.id, hits: rbe(z.id, 1, hpMult), from: z.from });
  return out;
}
/** How much of the late-game health climb ordinary big zombies get (as a power of it): bosses get all of it. */
export const MOB_CLIMB = env('MC', 0.6);
/** Wave n: groups of zombies (newer kinds weighted up, kinds far too weak for the wave dropped), set by n alone. */
export function waveDef(n: number, diff: DiffDef, mutations = false): WaveDef {
  const r = rng(n * 7919 + 13);
  // a difficulty's extra (or reduced) toughness phases in over the first 40 waves (big zombies and bosses only)
  const climb = hpClimb(n) * (1 + (diff.hp - 1) * Math.min(1, n / 40));
  const boss = n % 10 === 0;
  // which zombies come, and in what order, depends on the wave number alone (owner 2026-12-01): the same line-up on
  // every map and every difficulty. A difficulty only changes how tough the big ones and the bosses are (`climb`).
  // The budget buys zombies at their plain toughness, so late waves are crowds of big zombies (owner 2026-12-01), not
  // one or two enormous ones; the late-game health climb then makes each of them tougher (`MOB_CLIMB` of the climb
  // the bosses get).
  let budget = waveBudget(n) * (boss ? 0.6 : 1);
  const all = picks(n, 1), mob = climb ** MOB_CLIMB;
  const pool = all.filter((p, i) => p.hits >= waveBudget(n) / 260 || i >= all.length - 3);
  // a kind so big that only a handful fit in the wave is rare: the wave is a crowd of the kinds below it, with the
  // odd giant among them
  const weight = (p: Pick) => (1 + (pool.indexOf(p) + 1) ** 1.3 * (p.from >= n - 6 ? 1.6 : 1)) * (p.hits > waveBudget(n) / 5 ? 0.12 : 1);
  const tw = pool.reduce((a, p) => a + weight(p), 0);
  const pick = () => { let x = r() * tw; for (const p of pool) if ((x -= weight(p)) < 0) return p; return pool[pool.length - 1]; };
  const camoFrom = mutations ? 6 : CAMO.from, regrowFrom = mutations ? 8 : REGROW.from, m = mutations ? 3 : 1;
  const list: Spawn[] = [];
  while (budget > 0) {
    // a group of the same kind, close together
    const p = pick(), big = ztype(p.type).big;
    // big zombies come in packs too: up to 6 Brutes or 4 Juggernauts together (an Abomination walks alone)
    const size = big ? Math.max(1, Math.min(p.hits > 8000 ? 1 : p.hits > 1500 ? 4 : 6, Math.round((1 + r() * 5) * Math.min(1, budget / (p.hits * 3)))))
      : Math.max(1, Math.min(14, Math.round((3 + r() * 8) * Math.min(1, budget / (p.hits * 6)))));
    // a kind of zombie is never stealthy or regrowing in its first 6 waves: players meet it plain first
    const fresh = !mutations && n < p.from + 6;
    const camo = !big && !fresh && n >= camoFrom && (mutations || !ztype(p.type).armour || n >= 35) && r() < Math.min(0.3, (CAMO.chance + (n - camoFrom) * 0.003) * m);
    const regrow = !big && !fresh && n >= regrowFrom && r() < Math.min(0.35, (REGROW.chance + (n - regrowFrom) * 0.004) * m);
    // stealth packs stay small
    for (let k = 0; k < (camo ? Math.min(size, 5) : size) && budget > 0; k++) { list.push({ type: p.type, lvl: p.lvl, at: 0, camo: camo || undefined, regrow: regrow || undefined }); budget -= p.hits; }
  }
  // groups in order, spread over the wave's spawn time
  const dur = SPAWN_SECONDS(n);
  list.forEach((sp, i) => { sp.at = (i / list.length) * dur; });
  return { n, spawns: list, boss: boss ? { hp: bossHp(n) * climb, kind: n / 10, pack: bossPack(n) } : undefined, duration: dur, hpMult: mob };
}
/** A spawn's hits (its own shell: a green's level, a Bloater's 10, a big zombie's pool) and everything inside it. */
export function spawnStats(s: Spawn, mult: number) {
  const z: ZType = ztype(s.type);
  const own = s.type === 'green' ? s.lvl ?? 1 : z.big || s.type === 'bloater' ? Math.round(z.hp * mult) : z.hp;
  return { hp: own, total: rbe(s.type, s.lvl ?? 1, mult) };
}
