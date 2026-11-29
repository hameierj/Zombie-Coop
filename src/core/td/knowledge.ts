// Command Knowledge: permanent perks bought with knowledge points (one per account level). Every soldier has its own
// tree, built on its three upgrade paths (owner 2026-11-29): a chain per path (the path gets cheaper, then a bonus for
// any soldier that has started the path, then a capstone that works from tier 3), and three combos, one for each
// pair of paths (both at tier 2). Plus the general Camp tree (cash and base defences). A perk needs the one before it
// in its chain; a combo needs both paths' training perks. Applies in solo games (co-op stays even).
import type { ClassId } from '../model.ts';
import { soldierDef, type Mods, type Path } from './data.ts';

export type KnowCat = ClassId | 'camp';
export interface KnowEffects {
  /** Per soldier type: extra damage (added), damage multiplier, fire rate, range, crit, extra targets, splash, burn. */
  dmg: Partial<Record<ClassId, number>>; dmgMul: Partial<Record<ClassId, number>>; rate: Partial<Record<ClassId, number>>; range: Partial<Record<ClassId, number>>;
  crit: Partial<Record<ClassId, number>>; targets: Partial<Record<ClassId, number>>; splash: Partial<Record<ClassId, number>>; burn: Partial<Record<ClassId, number>>;
  bossDmg: Partial<Record<ClassId, number>>;
  /** Price multipliers for placing a soldier type, for its tier-1 upgrades, and for all its upgrades. */
  price: Partial<Record<ClassId, number>>; tier1: Partial<Record<ClassId, number>>; upgrade: Partial<Record<ClassId, number>>;
  /** Unit perks: mods a soldier of that type gets while its tiers meet `need`; and price multipliers per path. */
  mods: Partial<Record<ClassId, { need: [number, number, number]; mod: Mods }[]>>; pathCost: Partial<Record<ClassId, [number, number, number]>>;
  startCash: number; startLives: number; killCash: number; waveBonus: number; sellBack: number; bossLives: number; liveRegen: number; lastBreath: boolean;
}
export const noEffects = (): KnowEffects => ({ dmg: {}, dmgMul: {}, rate: {}, range: {}, crit: {}, targets: {}, splash: {}, burn: {}, bossDmg: {}, price: {}, tier1: {}, upgrade: {}, mods: {}, pathCost: {}, startCash: 0, startLives: 0, killCash: 0, waveBonus: 0, sellBack: 0, bossLives: 0, liveRegen: 0, lastBreath: false });
const mul = (m: Partial<Record<ClassId, number>>, c: ClassId, v: number) => { m[c] = (m[c] ?? 1) * v; };
const add = (m: Partial<Record<ClassId, number>>, c: ClassId, v: number) => { m[c] = (m[c] ?? 0) + v; };

export interface KnowNode { id: string; cat: KnowCat; chain: number; step: 0 | 1 | 2; name: string; icon: string; desc: string; apply: (e: KnowEffects) => void;
  /** Combos: the perks that must be learned first (instead of the one before it in its chain). */
  needs?: string[] }
const n = (id: string, cat: KnowCat, chain: number, step: 0 | 1 | 2, icon: string, name: string, desc: string, apply: (e: KnowEffects) => void): KnowNode => ({ id, cat, chain, step, icon, name, desc, apply });

export const UNIT_NAMES: Record<ClassId, string> = { pistol: 'Pistoleer', bow: 'Hunter', shotgun: 'Shotgunner', rifle: 'Rifleman', sniper: 'Sniper', flamer: 'Pyro', grenade: 'Grenadier', mg: 'Machine Gunner', drone: 'Drone Op', rail: 'Railgunner', mortar: 'Mortar', tesla: 'Tesla', chemist: 'Chemist', comms: 'Comms Specialist', banker: 'Banker', farmer: 'Farmer', engineer: 'Engineer', zoo: 'Zoo Keeper', heli: 'Helicopter', plane: 'Plane' } as Record<ClassId, string>;
/** A unit perk: [icon, name, what a soldier that qualifies gets]. */
type Perk = [string, string, Mods];
/** Every soldier's own perks: a capstone for each of its three paths (works once that path is at tier 3), and a combo
 * for each pair of paths (works with both at tier 2: paths 1+2, 2+3, 1+3). */
const UNIT_PERKS: Record<string, { caps: [Perk, Perk, Perk]; combos: [Perk, Perk, Perk] }> = {
  pistol: { caps: [['🌧️', 'Lead Rain', { rate: 1.15, targets: 1 }], ['💢', 'Stopping Power', { dmg: 2, crit: 0.1 }], ['🎯', 'Sharpshooter', { range: 0.08, crit: 0.1, execute: 0.02 }]],
    combos: [['🔫', 'Akimbo Magnums', { dmg: 1, ap: true }], ['🤠', 'Marksman Revolver', { crit: 0.15, critx: 1 }], ['👁️', 'Tactical Reload', { rate: 1.12, detect: true }]] },
  bow: { caps: [['💥', 'Demolition Tips', { splash: 0.02, dmg: 1 }], ['🏹', 'Quiver Master', { rate: 1.15, targets: 2 }], ['☠️', 'Deadly Venom', { burn: 3, mark: 0.1 }]],
    combos: [['🎆', 'Cluster Volley', { targets: 2, splash: 0.01 }], ['🧪', 'Poison Volley', { rate: 1.1, burn: 1 }], ['🦅', 'Seeker Bolts', { range: 0.06, detect: true }]] },
  shotgun: { caps: [['🔥', 'Fire Cone', { dmg: 1, splash: 0.02 }], ['🥁', 'Drum Fed', { rate: 1.15, targets: 1 }], ['🚪', 'Battering Ram', { dmg: 2, knock: 0.012 }]],
    combos: [['🐉', 'Flame Hose', { rate: 1.1, burn: 1 }], ['🧱', 'Slug Storm', { dmg: 1, ap: true }], ['☄️', 'Burning Slugs', { dmg: 1, range: 0.03 }]] },
  rifle: { caps: [['🎖️', 'Match Barrel', { dmg: 2, crit: 0.1 }], ['🧊', 'Deep Freeze', { targets: 2, stun: 0.1 }], ['📣', 'Born Leader', { aura: { rate: 1.2, range: 0.03 } }]],
    combos: [['❄️', 'Frozen Core', { dmg: 1, slow: 0.2 }], ['📡', 'Cold Command', { rate: 1.1, aura: { range: 0.05 } }], ['🪖', 'Fire Team', { rate: 1.12, targets: 1 }]] },
  sniper: { caps: [['🛡️', 'Armour Breaker', { dmg: 4, bossDmg: 2.5 }], ['⏱️', 'Hair Trigger', { rate: 1.2 }], ['🗺️', 'Killing Field', { targets: 2, crit: 0.1 }]],
    combos: [['💪', 'Heavy Semi-Auto', { dmg: 2 }], ['🌙', 'Night Hunter', { detect: true, targets: 2 }], ['✴️', 'Shrapnel Rounds', { splash: 0.03 }]] },
  flamer: { caps: [['🍯', 'Sticky Napalm', { dmg: 1, splash: 0.02 }], ['🔵', 'Overpressure', { rate: 1.15, range: 0.03 }], ['🌬️', 'Backdraft', { targets: 3, knock: 0.01 }]],
    combos: [['💠', 'Blue Napalm', { dmg: 1, ap: true }], ['🧱', 'Plasma Wall', { targets: 2, mark: 0.1 }], ['🌋', 'Fire Front', { range: 0.04, targets: 2 }]] },
  grenade: { caps: [['💣', 'Big Bore', { splash: 0.03, dmg: 1 }], ['⛓️', 'Belt Fed', { rate: 1.2 }], ['🎯', 'Shaped Charge', { dmg: 2, stun: 0.2 }]],
    combos: [['🎇', 'Rapid Clusters', { splash: 0.02, rate: 1.08 }], ['💫', 'Stun Barrage', { stun: 0.2, rate: 1.08 }], ['🏚️', 'Bunker Bombs', { dmg: 1, knock: 0.012 }]] },
  mg: { caps: [['🧊', 'Cooling Jacket', { rate: 1.15 }], ['🔩', 'Heavy Belt', { dmg: 1, targets: 1 }], ['⛔', 'Pinned Down', { slow: 0.25, range: 0.05 }]],
    combos: [['♨️', 'Hot Barrels', { dmg: 1 }], ['🕸️', 'Suppressing Volleys', { slow: 0.2, targets: 1 }], ['✨', 'Tracer Storm', { detect: true, rate: 1.1 }]] },
  drone: { caps: [['🧨', 'Payload', { splash: 0.02, dmg: 2 }], ['⚙️', 'Overclock', { rate: 1.2 }], ['🛰️', 'Eye Above', { range: 0.1, mark: 0.1 }]],
    combos: [['🔴', 'Laser-Guided', { dmg: 1, crit: 0.1 }], ['🦇', 'Hunter Killer', { targets: 2, detect: true }], ['📍', 'Marked Strikes', { bossDmg: 1.5, splash: 0.01 }]] },
  rail: { caps: [['🔷', 'Hyper Slug', { dmg: 3 }], ['🔋', 'Capacitor Bank', { rate: 1.2 }], ['⚡', 'Arc Flash', { stun: 0.15, targets: 3 }]],
    combos: [['➰', 'Rapid Gauss', { targets: 4 }], ['🌩️', 'Storm Pulse', { splash: 0.02, rate: 1.08 }], ['🧲', 'Ion Lance', { dmg: 2, slow: 0.15 }]] },
  mortar: { caps: [['🏰', 'Siege Shells', { splash: 0.03, dmg: 1 }], ['🔁', 'Autoloader', { rate: 1.2 }], ['☁️', 'Lingering Gas', { slow: 0.2, mark: 0.1 }]],
    combos: [['🚀', 'Heavy Rockets', { dmg: 1, splash: 0.01 }], ['🔥', 'Burning Gas', { burn: 2, rate: 1.08 }], ['🧭', 'Guided Shells', { crit: 0.15, detect: true }]] },
  tesla: { caps: [['⛈️', 'Supercell', { targets: 3, rate: 1.1 }], ['🗡️', 'Focused Arc', { dmg: 2, bossDmg: 1.5 }], ['🔌', 'Grid Surge', { range: 0.05, aura: { rate: 1.15 } }]],
    combos: [['🍴', 'Forked Lance', { targets: 2, dmg: 1 }], ['🌀', 'Charged Grid', { slow: 0.2, stun: 0.1 }], ['🗼', 'Storm Grid', { range: 0.05, targets: 2 }]] },
  farmer: { caps: [['🔪', 'Razor Edge', { dmg: 3, crit: 0.1 }], ['🐎', 'Horsepower', { rate: 1.15, range: 0.03 }], ['🌽', 'Bumper Crop', { income: 80 }]],
    combos: [['🌾', 'Mower Blades', { targets: 3, dmg: 1 }], ['🚚', 'Farm Truck', { income: 40, knock: 0.01 }], ['🎃', 'Scare Tactics', { slow: 0.2, dmg: 1 }]] },
  chemist: { caps: [['⚗️', 'Concentrate', { dmg: 2, splash: 0.02 }], ['🧴', 'Thick Gel', { splash: 0.03, stun: 0.1 }], ['🏅', 'Gold Rush', { income: 100, range: 0.05 }]],
    combos: [['🧫', 'Acid Gel', { mark: 0.1, slow: 0.15 }], ['🍯', 'Golden Gel', { bounty: 0.15, splash: 0.02 }], ['👑', 'Royal Water', { dmg: 1, bounty: 0.1 }]] },
  banker: { caps: [['🏦', 'Vault', { income: 150 }], ['📈', 'Prime Rate', { income: 120 }], ['🦈', 'Racket', { range: 0.08, mark: 0.1 }]],
    combos: [['💵', 'Dividends', { income: 60 }], ['🧺', 'Laundering', { income: 40, range: 0.05 }], ['📰', 'Insider Trading', { income: 60, bounty: 0.05 }]] },
  comms: { caps: [['📶', 'Wide Band', { range: 0.08, aura: { range: 0.05 } }], ['📻', 'Relay Mast', { range: 0.1 }], ['🔭', 'Forward Observer', { mark: 0.1, range: 0.04 }]],
    combos: [['🤝', 'Coordinated Fire', { aura: { dmg: 1 } }], ['⛓️', 'Kill Chain', { mark: 0.1 }], ['🌐', 'Full Spectrum', { range: 0.08 }]] },
  engineer: { caps: [['🏗️', 'Quick Build', { rate: 1.15, dmg: 1 }], ['🔧', 'Torque', { dmg: 2, knock: 0.01 }], ['🤖', 'Auto-Tracker', { rate: 1.15, crit: 0.1, range: 0.04 }]],
    combos: [['📌', 'Rivet Traps', { dmg: 1, ap: true }], ['⚙️', 'Sentry Shredder', { rate: 1.1, targets: 1 }], ['🪤', 'Trap Sentry', { range: 0.05, detect: true }]] },
  zoo: { caps: [['🪺', 'Aerie', { targets: 2, range: 0.05 }], ['🦍', 'Troop', { dmg: 3, knock: 0.01 }], ['🐅', 'Apex Predator', { crit: 0.15, critx: 1 }]],
    combos: [['🐒', 'Flying Monkeys', { rate: 1.12, dmg: 1 }], ['🌴', 'Jungle Pack', { dmg: 2, stun: 0.1 }], ['🦁', 'Sky Cats', { crit: 0.1, range: 0.05 }]] },
  heli: { caps: [['🚀', 'Extra Pods', { splash: 0.02, dmg: 1 }], ['📦', 'Supply Run', { income: 80 }], ['💨', 'Afterburner', { rate: 1.15, range: 0.05 }]],
    combos: [['🪂', 'Armed Transport', { dmg: 1, income: 30 }], ['🛡️', 'Escort', { range: 0.05, detect: true }], ['🎬', 'Strafing Run', { rate: 1.12, targets: 1 }]] },
  plane: { caps: [['🏅', 'Ace', { rate: 1.15, crit: 0.1 }], ['💣', 'Bigger Bay', { splash: 0.03, dmg: 2 }], ['📦', 'Deep Hold', { income: 80, targets: 2 }]],
    combos: [['✈️', 'Fighter-Bomber', { dmg: 1, splash: 0.01 }], ['🚛', 'Bomb Truck', { dmg: 2 }], ['🔫', 'Gun Truck', { rate: 1.12, targets: 1 }]] },
};
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** What a set of mods does, in words. */
function describe(m: Mods): string {
  const o: string[] = [];
  if (m.dmg) o.push(`+${m.dmg} damage`);
  if (m.dmgMul) o.push(`${pct(m.dmgMul - 1)} more damage`);
  if (m.rate) o.push(`${pct(m.rate - 1)} faster`);
  if (m.range) o.push(`+${pct(m.range)} range`);
  if (m.targets) o.push(`+${m.targets} pierce`);
  if (m.crit) o.push(`+${pct(m.crit)} crit chance`);
  if (m.critx) o.push(`crits hit ×${2 + m.critx}`);
  if (m.splash) o.push('a bigger blast');
  if (m.slow) o.push(`slows by at least ${pct(m.slow)}`);
  if (m.stun) o.push(`stuns at least ${pct(m.stun)} of what it hits`);
  if (m.burn) o.push(`burns for at least ${m.burn} a second`);
  if (m.knock) o.push('a harder shove');
  if (m.mark) o.push(`zombies take at least ${pct(m.mark)} more damage`);
  if (m.ap) o.push('breaks armour');
  if (m.execute) o.push(`kills ${pct(m.execute)} of what it hits outright`);
  if (m.bossDmg) o.push(`at least ×${m.bossDmg} damage to big zombies`);
  if (m.detect) o.push('sees stealth zombies');
  if (m.bounty) o.push(`zombies pay at least ${pct(m.bounty)} more`);
  if (m.income) o.push(`$${m.income} more a wave`);
  if (m.aura) { const a = m.aura, x: string[] = []; if (a.rate) x.push(`fire at least ${pct(a.rate - 1)} faster`); if (a.range) x.push(`get at least +${pct(a.range)} range`); if (a.dmg) x.push(`do at least +${a.dmg} damage`); o.push(`soldiers in its range ${x.join(' and ')}`); }
  return o.join(', ');
}
/** A path's training perk, from what the path is about. */
function training(p: Path): [string, Mods] {
  const has = (f: (m: Mods) => unknown) => p.tiers.some((t) => !!f(t.mods));
  if (has((m) => m.income || m.interest)) return ['💰', { income: 20 }];
  if (has((m) => m.aura)) return ['📡', { range: 0.05 }];
  if (has((m) => m.zone)) return ['📐', { range: 0.05 }];
  if (has((m) => m.rate)) return ['⏩', { rate: 1.08 }];
  if (has((m) => m.targets)) return ['📌', { targets: 1 }];
  if (has((m) => m.dmg)) return ['💥', { dmgMul: 1.1 }];
  return ['🔭', { range: 0.04 }];
}
const PAIRS: [number, number][] = [[0, 1], [1, 2], [0, 2]];
function unitTree(c: ClassId): KnowNode[] {
  const d = soldierDef(c), nm = UNIT_NAMES[c], perks = UNIT_PERKS[c], out: KnowNode[] = [];
  if (!d?.paths || !perks) return out;
  const cond = (need: [number, number, number], mod: Mods) => (e: KnowEffects) => { (e.mods[c] ??= []).push({ need, mod }); };
  const need1 = (p: number, t: number) => { const n3: [number, number, number] = [0, 0, 0]; n3[p] = t; return n3; };
  d.paths.forEach((path, p) => {
    const [ti, tm] = training(path), [ci, cn, cm] = perks.caps[p];
    out.push({ id: `${c}-p${p}a`, cat: c, chain: p, step: 0, icon: '🏷️', name: `${path.name} Deal`, desc: `${nm}: ${path.name} upgrades cost 12% less.`, apply: (e) => { const a = (e.pathCost[c] ??= [1, 1, 1]); a[p] *= 0.88; } });
    out.push({ id: `${c}-p${p}b`, cat: c, chain: p, step: 1, icon: ti, name: `${path.name} Training`, desc: `${nm} with any ${path.name} upgrade: ${describe(tm)}.`, apply: cond(need1(p, 1), tm) });
    out.push({ id: `${c}-p${p}c`, cat: c, chain: p, step: 2, icon: ci, name: cn, desc: `${nm} with ${path.name} at tier 3 or higher: ${describe(cm)}.`, apply: cond(need1(p, 3), cm) });
  });
  PAIRS.forEach(([a, b], i) => {
    const [ic, name, mod] = perks.combos[i], need: [number, number, number] = [0, 0, 0]; need[a] = 2; need[b] = 2;
    out.push({ id: `${c}-x${i}`, cat: c, chain: 3, step: i as 0 | 1 | 2, icon: ic, name, needs: [`${c}-p${a}b`, `${c}-p${b}b`],
      desc: `Combo. ${nm} with ${d.paths![a].name} and ${d.paths![b].name} both at tier 2 or higher: ${describe(mod)}.`, apply: cond(need, mod) });
  });
  return out;
}
const UNITS = Object.keys(UNIT_PERKS) as ClassId[];
export const KNOWLEDGE: KnowNode[] = [
  ...UNITS.flatMap(unitTree),
  n('e1', 'camp', 0, 0, '💰', 'Starting Funds', 'Start every game with $100 more.', (e) => { e.startCash += 100; }),
  n('e2', 'camp', 0, 1, '📈', 'Better Bonus', 'Wave-clear bonuses pay 10% more.', (e) => { e.waveBonus += 0.1; }),
  n('e3', 'camp', 0, 2, '🏦', 'Investments', 'Start every game with $200 more.', (e) => { e.startCash += 200; }),
  n('e4', 'camp', 1, 0, '♻️', 'Salvage', 'Selling refunds 75% instead of 70%.', (e) => { e.sellBack += 0.05; }),
  n('e5', 'camp', 1, 1, '🪙', 'Bounty Hunters', 'Kills pay 5% more.', (e) => { e.killCash += 0.05; }),
  n('e6', 'camp', 1, 2, '🪙', 'War Profiteers', 'Kills pay another 5% more.', (e) => { e.killCash += 0.05; }),
  n('b1', 'camp', 2, 0, '🧱', 'Sandbags', 'Start with 10 more lives.', (e) => { e.startLives += 10; }),
  n('b2', 'camp', 2, 1, '🩹', 'Field Medic', 'Regain 1 life after every wave (up to your starting lives).', (e) => { e.liveRegen += 1; }),
  n('b3', 'camp', 2, 2, '🛡️', 'Reinforced Barricade', 'Start with 20 more lives.', (e) => { e.startLives += 20; }),
  n('b4', 'camp', 3, 0, '🪨', 'Boss Brace', 'A boss that gets through costs 15% fewer lives.', (e) => { e.bossLives += 0.15; }),
  n('b5', 'camp', 3, 1, '🪨', 'Boss Bunker', 'Bosses cost another 15% fewer lives.', (e) => { e.bossLives += 0.15; }),
  n('b6', 'camp', 3, 2, '❤️‍🩹', 'Last Breath', 'Once a game, a leak that would end it leaves you on 1 life instead.', (e) => { e.lastBreath = true; }),
];
/** The general tree (every soldier also has its own). Its chains: Funding, Trade, Walls, Bunker. */
export const CAMP = { id: 'camp' as KnowCat, name: 'Camp', icon: '⛺', color: '#ffd34d', chains: ['Funding', 'Trade', 'Walls', 'Bunker'] };
/** A soldier's chains: one per upgrade path, then its combos. */
export const unitChains = (c: ClassId) => [...(soldierDef(c).paths ?? []).map((p) => p.name), 'Combos'];
export const UNIT_PERK_COUNT = 12;
export const KNOW_UNITS = UNITS;
/** Can node `id` be bought given what's owned (the one before it in its chain)? */
export function knowOpen(id: string, owned: string[]) {
  const k = KNOWLEDGE.find((x) => x.id === id);
  if (!k || owned.includes(id)) return false;
  if (k.needs) return k.needs.every((x) => owned.includes(x));
  if (k.step === 0) return true;
  const prev = KNOWLEDGE.find((x) => x.cat === k.cat && x.chain === k.chain && x.step === k.step - 1);
  return !!prev && owned.includes(prev.id);
}
/** Why a perk can't be learned yet. */
export function knowLock(id: string) {
  const k = KNOWLEDGE.find((x) => x.id === id);
  if (k?.needs) return `Learn ${k.needs.map((x) => KNOWLEDGE.find((y) => y.id === x)?.name ?? x).join(' and ')} first`;
  return 'Learn the one above first';
}
export function knowEffects(owned: string[]): KnowEffects { const e = noEffects(); for (const k of KNOWLEDGE) if (owned.includes(k.id)) k.apply(e); return e; }
export const RESPEC_BOUNTY = 100;
