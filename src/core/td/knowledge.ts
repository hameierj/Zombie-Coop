// Command Knowledge: permanent perks bought with knowledge points (one per account level). Five categories, each two
// chains of three perks (a perk needs the one before it in its chain). Applies in solo games (co-op stays even).
import type { ClassId } from '../model.ts';

export type KnowCat = 'infantry' | 'heavy' | 'tech' | 'economy' | 'base';
export interface KnowEffects {
  /** Per soldier type: damage, fire rate, range, crit, extra targets, splash, burn (multipliers / adds). */
  dmg: Partial<Record<ClassId, number>>; rate: Partial<Record<ClassId, number>>; range: Partial<Record<ClassId, number>>;
  crit: Partial<Record<ClassId, number>>; targets: Partial<Record<ClassId, number>>; splash: Partial<Record<ClassId, number>>; burn: Partial<Record<ClassId, number>>;
  bossDmg: Partial<Record<ClassId, number>>;
  /** Price multipliers for placing a soldier type, and for its tier-1 upgrades. */
  price: Partial<Record<ClassId, number>>; tier1: Partial<Record<ClassId, number>>;
  startCash: number; startLives: number; killCash: number; waveBonus: number; sellBack: number; bossLives: number; liveRegen: number; lastBreath: boolean;
}
export const noEffects = (): KnowEffects => ({ dmg: {}, rate: {}, range: {}, crit: {}, targets: {}, splash: {}, burn: {}, bossDmg: {}, price: {}, tier1: {}, startCash: 0, startLives: 0, killCash: 0, waveBonus: 0, sellBack: 0, bossLives: 0, liveRegen: 0, lastBreath: false });
const INF: ClassId[] = ['pistol', 'bow', 'shotgun', 'rifle'], HEAVY: ClassId[] = ['sniper', 'grenade', 'mg', 'mortar'], TECH: ClassId[] = ['flamer', 'drone', 'rail', 'tesla'];
const each = (cs: ClassId[], m: Partial<Record<ClassId, number>>, v: number, mul = true) => { for (const c of cs) m[c] = mul ? (m[c] ?? 1) * v : (m[c] ?? 0) + v; };

export interface KnowNode { id: string; cat: KnowCat; chain: 0 | 1; step: 0 | 1 | 2; name: string; icon: string; desc: string; apply: (e: KnowEffects) => void }
const n = (id: string, cat: KnowCat, chain: 0 | 1, step: 0 | 1 | 2, icon: string, name: string, desc: string, apply: (e: KnowEffects) => void): KnowNode => ({ id, cat, chain, step, icon, name, desc, apply });
export const KNOWLEDGE: KnowNode[] = [
  n('i1', 'infantry', 0, 0, '🎯', 'Drill Instructors', 'Infantry soldiers get +5% range.', (e) => each(INF, e.range, 0.05, false)),
  n('i2', 'infantry', 0, 1, '🏹', 'Fletching', 'Hunters do +1 damage.', (e) => { e.dmg.bow = (e.dmg.bow ?? 0) + 1; }),
  n('i3', 'infantry', 0, 2, '🔫', 'Rifle Discipline', 'Riflemen and Pistoleers fire 10% faster.', (e) => each(['rifle', 'pistol'], e.rate, 1.1)),
  n('i4', 'infantry', 1, 0, '💵', 'Cheap Sidearms', 'Pistoleers cost 10% less.', (e) => { e.price.pistol = (e.price.pistol ?? 1) * 0.9; }),
  n('i5', 'infantry', 1, 1, '💥', 'Buckshot', 'Shotgunners hit 1 more zombie.', (e) => { e.targets.shotgun = (e.targets.shotgun ?? 0) + 1; }),
  n('i6', 'infantry', 1, 2, '🎖️', 'Veteran Infantry', 'Infantry tier-1 upgrades cost 15% less.', (e) => each(INF, e.tier1, 0.85)),
  n('h1', 'heavy', 0, 0, '🔭', 'Steady Aim', 'Snipers get +10% crit chance.', (e) => { e.crit.sniper = (e.crit.sniper ?? 0) + 0.1; }),
  n('h2', 'heavy', 0, 1, '🧨', 'Bigger Booms', 'Grenadier and Mortar blasts are 15% bigger.', (e) => each(['grenade', 'mortar'], e.splash, 1.15)),
  n('h3', 'heavy', 0, 2, '👹', 'Boss Breakers', 'Heavy soldiers do 15% more damage to bosses.', (e) => each(HEAVY, e.bossDmg, 1.15)),
  n('h4', 'heavy', 1, 0, '⛓️', 'Belt Feed', 'Machine Gunners fire 10% faster.', (e) => { e.rate.mg = (e.rate.mg ?? 1) * 1.1; }),
  n('h5', 'heavy', 1, 1, '🏷️', 'Heavy Discount', 'Heavy soldiers cost 8% less.', (e) => each(HEAVY, e.price, 0.92)),
  n('h6', 'heavy', 1, 2, '💪', 'Heavy Drills', 'Heavy soldiers fire 8% faster.', (e) => each(HEAVY, e.rate, 1.08)),
  n('t1', 'tech', 0, 0, '⚙️', 'Overclock', 'Tech soldiers fire 8% faster.', (e) => each(TECH, e.rate, 1.08)),
  n('t2', 'tech', 0, 1, '🔥', 'Accelerant', 'Pyro fire burns 25% hotter.', (e) => { e.burn.flamer = (e.burn.flamer ?? 1) * 1.25; }),
  n('t3', 'tech', 0, 2, '⚡', 'Capacitors', 'Teslas chain to 1 more zombie.', (e) => { e.targets.tesla = (e.targets.tesla ?? 0) + 1; }),
  n('t4', 'tech', 1, 0, '📡', 'Long-Range Links', 'Drone Operators get +5% range.', (e) => { e.range.drone = (e.range.drone ?? 0) + 0.05; }),
  n('t5', 'tech', 1, 1, '🧊', 'Rail Cooling', 'Railgunners fire 15% faster.', (e) => { e.rate.rail = (e.rate.rail ?? 1) * 1.15; }),
  n('t6', 'tech', 1, 2, '🏷️', 'Tech Discount', 'Tech soldiers cost 8% less.', (e) => each(TECH, e.price, 0.92)),
  n('e1', 'economy', 0, 0, '💰', 'Starting Funds', 'Start every game with $100 more.', (e) => { e.startCash += 100; }),
  n('e2', 'economy', 0, 1, '📈', 'Better Bonus', 'Wave-clear bonuses pay 10% more.', (e) => { e.waveBonus += 0.1; }),
  n('e3', 'economy', 0, 2, '🏦', 'Investments', 'Start every game with $200 more.', (e) => { e.startCash += 200; }),
  n('e4', 'economy', 1, 0, '♻️', 'Salvage', 'Selling refunds 75% instead of 70%.', (e) => { e.sellBack += 0.05; }),
  n('e5', 'economy', 1, 1, '🪙', 'Bounty Hunters', 'Kills pay 5% more.', (e) => { e.killCash += 0.05; }),
  n('e6', 'economy', 1, 2, '🪙', 'War Profiteers', 'Kills pay another 5% more.', (e) => { e.killCash += 0.05; }),
  n('b1', 'base', 0, 0, '🧱', 'Sandbags', 'Start with 10 more lives.', (e) => { e.startLives += 10; }),
  n('b2', 'base', 0, 1, '🩹', 'Field Medic', 'Regain 1 life after every wave (up to your starting lives).', (e) => { e.liveRegen += 1; }),
  n('b3', 'base', 0, 2, '🛡️', 'Reinforced Barricade', 'Start with 20 more lives.', (e) => { e.startLives += 20; }),
  n('b4', 'base', 1, 0, '🪨', 'Boss Brace', 'A boss that gets through costs 15% fewer lives.', (e) => { e.bossLives += 0.15; }),
  n('b5', 'base', 1, 1, '🪨', 'Boss Bunker', 'Bosses cost another 15% fewer lives.', (e) => { e.bossLives += 0.15; }),
  n('b6', 'base', 1, 2, '❤️‍🩹', 'Last Breath', 'Once a game, a leak that would end it leaves you on 1 life instead.', (e) => { e.lastBreath = true; }),
];
export const KNOW_CATS: { id: KnowCat; name: string; icon: string; color: string }[] = [
  { id: 'infantry', name: 'Infantry', icon: '🪖', color: '#4fd27a' },
  { id: 'heavy', name: 'Heavy', icon: '💣', color: '#ff8a3c' },
  { id: 'tech', name: 'Tech', icon: '⚡', color: '#5ab4ff' },
  { id: 'economy', name: 'Economy', icon: '💰', color: '#ffd34d' },
  { id: 'base', name: 'Base', icon: '🧱', color: '#ff6b5a' },
];
/** Can node `id` be bought given what's owned (the one before it in its chain)? */
export function knowOpen(id: string, owned: string[]) {
  const k = KNOWLEDGE.find((x) => x.id === id);
  if (!k || owned.includes(id)) return false;
  if (k.step === 0) return true;
  const prev = KNOWLEDGE.find((x) => x.cat === k.cat && x.chain === k.chain && x.step === k.step - 1);
  return !!prev && owned.includes(prev.id);
}
export function knowEffects(owned: string[]): KnowEffects { const e = noEffects(); for (const k of KNOWLEDGE) if (owned.includes(k.id)) k.apply(e); return e; }
export const RESPEC_BOUNTY = 100;
