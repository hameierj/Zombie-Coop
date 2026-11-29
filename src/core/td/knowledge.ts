// Command Knowledge: permanent perks bought with knowledge points (one per account level). Every soldier has its own
// tree (two chains of three perks: Firepower and Supply, each ending in something special to that soldier), plus the
// general Camp tree (cash and base defences). A perk needs the one before it in its chain. Applies in solo games (co-op stays even).
import type { ClassId } from '../model.ts';

export type KnowCat = ClassId | 'camp';
export interface KnowEffects {
  /** Per soldier type: extra damage (added), damage multiplier, fire rate, range, crit, extra targets, splash, burn. */
  dmg: Partial<Record<ClassId, number>>; dmgMul: Partial<Record<ClassId, number>>; rate: Partial<Record<ClassId, number>>; range: Partial<Record<ClassId, number>>;
  crit: Partial<Record<ClassId, number>>; targets: Partial<Record<ClassId, number>>; splash: Partial<Record<ClassId, number>>; burn: Partial<Record<ClassId, number>>;
  bossDmg: Partial<Record<ClassId, number>>;
  /** Price multipliers for placing a soldier type, for its tier-1 upgrades, and for all its upgrades. */
  price: Partial<Record<ClassId, number>>; tier1: Partial<Record<ClassId, number>>; upgrade: Partial<Record<ClassId, number>>;
  startCash: number; startLives: number; killCash: number; waveBonus: number; sellBack: number; bossLives: number; liveRegen: number; lastBreath: boolean;
}
export const noEffects = (): KnowEffects => ({ dmg: {}, dmgMul: {}, rate: {}, range: {}, crit: {}, targets: {}, splash: {}, burn: {}, bossDmg: {}, price: {}, tier1: {}, upgrade: {}, startCash: 0, startLives: 0, killCash: 0, waveBonus: 0, sellBack: 0, bossLives: 0, liveRegen: 0, lastBreath: false });
const mul = (m: Partial<Record<ClassId, number>>, c: ClassId, v: number) => { m[c] = (m[c] ?? 1) * v; };
const add = (m: Partial<Record<ClassId, number>>, c: ClassId, v: number) => { m[c] = (m[c] ?? 0) + v; };

export interface KnowNode { id: string; cat: KnowCat; chain: number; step: 0 | 1 | 2; name: string; icon: string; desc: string; apply: (e: KnowEffects) => void }
const n = (id: string, cat: KnowCat, chain: number, step: 0 | 1 | 2, icon: string, name: string, desc: string, apply: (e: KnowEffects) => void): KnowNode => ({ id, cat, chain, step, icon, name, desc, apply });

export const UNIT_NAMES: Record<ClassId, string> = { pistol: 'Pistoleer', bow: 'Hunter', shotgun: 'Shotgunner', rifle: 'Rifleman', sniper: 'Sniper', flamer: 'Pyro', grenade: 'Grenadier', mg: 'Machine Gunner', drone: 'Drone Op', rail: 'Railgunner', mortar: 'Mortar', tesla: 'Tesla', chemist: 'Chemist', comms: 'Comms Specialist', banker: 'Banker', farmer: 'Farmer', engineer: 'Engineer', zoo: 'Zoo Keeper', heli: 'Helicopter', plane: 'Plane' } as Record<ClassId, string>;
/** Each soldier's two special perks: the end of its Firepower chain and of its Supply chain. */
const SPECIAL: Record<string, [[string, string, string, (e: KnowEffects, c: ClassId) => void], [string, string, string, (e: KnowEffects, c: ClassId) => void]]> = {
  pistol: [['🎯', 'Quick Draw', '+10% crit chance.', (e, c) => add(e.crit, c, 0.1)], ['💵', 'Surplus Sidearms', 'Costs another 15% less to place.', (e, c) => mul(e.price, c, 0.85)]],
  bow: [['🏹', 'Broadheads', 'Arrows go through 1 more zombie.', (e, c) => add(e.targets, c, 1)], ['🪶', 'Fletcher', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  shotgun: [['💥', 'Buckshot', 'Hits 1 more zombie per blast.', (e, c) => add(e.targets, c, 1)], ['🔫', 'Pump Action', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  rifle: [['🎯', 'Marksman', '+10% crit chance.', (e, c) => add(e.crit, c, 0.1)], ['🔭', 'Long Barrel', '+6% more range.', (e, c) => add(e.range, c, 0.06)]],
  sniper: [['👹', 'Boss Hunter', '+25% damage to bosses.', (e, c) => mul(e.bossDmg, c, 1.25)], ['🎯', 'Steady Aim', '+10% crit chance.', (e, c) => add(e.crit, c, 0.1)]],
  flamer: [['🔥', 'Accelerant', 'Fire burns 25% hotter.', (e, c) => mul(e.burn, c, 1.25)], ['⛽', 'Bigger Tanks', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  grenade: [['🧨', 'Bigger Booms', 'Blasts are 20% bigger.', (e, c) => mul(e.splash, c, 1.2)], ['🎒', 'Bandolier', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  mg: [['⛓️', 'Belt Feed', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)], ['🔩', 'Tripod', '+10% damage.', (e, c) => mul(e.dmgMul, c, 1.1)]],
  drone: [['📡', 'Long-Range Links', '+8% range.', (e, c) => add(e.range, c, 0.08)], ['🔋', 'Fast Charge', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  rail: [['⚡', 'Overcharge', 'Slugs go through 1 more zombie.', (e, c) => add(e.targets, c, 1)], ['🧊', 'Rail Cooling', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  mortar: [['💣', 'Heavy Shells', 'Blasts are 20% bigger.', (e, c) => mul(e.splash, c, 1.2)], ['👹', 'Bunker Buster', '+20% damage to bosses.', (e, c) => mul(e.bossDmg, c, 1.2)]],
  tesla: [['⚡', 'Capacitors', 'Chains to 1 more zombie.', (e, c) => add(e.targets, c, 1)], ['🔌', 'Quick Discharge', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  chemist: [['🧪', 'Bigger Flasks', 'Splashes are 20% bigger.', (e, c) => mul(e.splash, c, 1.2)], ['⚗️', 'Fast Mixing', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  comms: [['📡', 'Booster Mast', '+8% range.', (e, c) => add(e.range, c, 0.08)], ['📻', 'Clear Signal', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  banker: [['🪙', 'Heavy Coins', '+10% damage.', (e, c) => mul(e.dmgMul, c, 1.1)], ['💼', 'Fast Hands', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  engineer: [['🔧', 'Power Tools', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)], ['📐', 'Surveyor', '+6% more range.', (e, c) => add(e.range, c, 0.06)]],
  zoo: [['🦅', 'Sharp Talons', '+10% crit chance.', (e, c) => add(e.crit, c, 0.1)], ['🍖', 'Well Fed', '+15% attack speed.', (e, c) => mul(e.rate, c, 1.15)]],
  heli: [['🚁', 'Extra Barrels', 'Hits 1 more zombie.', (e, c) => add(e.targets, c, 1)], ['⛽', 'Long Loiter', '+6% more range.', (e, c) => add(e.range, c, 0.06)]],
  plane: [['✈️', 'Ace Pilot', '+10% crit chance.', (e, c) => add(e.crit, c, 0.1)], ['🔫', 'Belt Feed', '+15% fire rate.', (e, c) => mul(e.rate, c, 1.15)]],
  farmer: [['🔱', 'Long Tines', 'Jabs 1 more zombie.', (e, c) => add(e.targets, c, 1)], ['💪', 'Farm Strong', '+15% attack speed.', (e, c) => mul(e.rate, c, 1.15)]],
};
function unitTree(c: ClassId): KnowNode[] {
  const nm = UNIT_NAMES[c], [s0, s1] = SPECIAL[c];
  return [
    n(`${c}-1`, c, 0, 0, '💥', 'Better Rounds', `${nm}s do 10% more damage.`, (e) => mul(e.dmgMul, c, 1.1)),
    n(`${c}-2`, c, 0, 1, '🔭', 'Field Training', `${nm}s get +4% range.`, (e) => add(e.range, c, 0.04)),
    n(`${c}-3`, c, 0, 2, s0[0], s0[1], `${nm}s: ${s0[2]}`, (e) => s0[3](e, c)),
    n(`${c}-4`, c, 1, 0, '🏷️', 'Recruiting Deal', `${nm}s cost 10% less to place.`, (e) => mul(e.price, c, 0.9)),
    n(`${c}-5`, c, 1, 1, '🧰', 'Spare Parts', `${nm} upgrades cost 8% less.`, (e) => mul(e.upgrade, c, 0.92)),
    n(`${c}-6`, c, 1, 2, s1[0], s1[1], `${nm}s: ${s1[2]}`, (e) => s1[3](e, c)),
  ];
}
const UNITS = Object.keys(SPECIAL) as ClassId[];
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
export const UNIT_CHAINS = ['Firepower', 'Supply'];
export const KNOW_UNITS = UNITS;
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
