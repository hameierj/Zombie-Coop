// Command Knowledge: permanent perks bought with knowledge points (one per account level). Every soldier has its own
// tree, written for who that soldier is (owner 2026-11-29: unique and on brand, e.g. the Rifleman's night vision
// goggles, AP rounds, grenade launcher, and training that makes him stronger every wave he's deployed): chains of Gear,
// Training and Tactics, and a Supply chain with the only two discounts (placing, upgrades) and one more perk. Plus the
// general Camp tree (cash and base defences). A perk needs the one before it in its chain. Applies in solo games.
import type { ClassId } from '../model.ts';
import type { Mods } from './data.ts';
import { UNITS as U } from './units/index.ts';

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

export const UNIT_NAMES: Record<ClassId, string> = { pistol: 'Pistoleer', bow: 'Hunter', shotgun: 'Shotgunner', rifle: 'Rifleman', sniper: 'Sniper', flamer: 'Pyro', grenade: 'Grenadier', mg: 'Machine Gunner', drone: 'Drone Op', rail: 'Railgunner', mortar: 'Mortar', tesla: 'Tesla', chemist: 'Chemist', comms: 'Comms Specialist', banker: 'Banker', farmer: 'Farmer', engineer: 'Engineer', zoo: 'Zoo Keeper', heli: 'Helicopter', plane: 'Plane', cryo: 'Cryo Trooper' } as Record<ClassId, string>;
/** A unit perk: [icon, name, what every soldier of that type gets]. */
type Perk = [string, string, Mods];
const V = (dmg: number, cap = 15, more: { rate?: number; range?: number; income?: number } = {}): Mods => ({ vet: { dmg, cap, ...more } });
/** Every soldier's own perks, written for who that soldier is: three pieces of Gear, three steps of Training, three
 * Tactics, and one Supply perk (after the two discounts). */
const UNIT_PERKS: Record<string, { gear: Perk[]; training: Perk[]; tactics: Perk[]; supply: Perk }> = {
  pistol: { gear: [['🔘', 'Hollow Points', { dmgMul: 1.15 }], ['🔄', 'Speed Loader', { rate: 1.1 }], ['🔴', 'Laser Pointer', { range: 0.05, crit: 0.05 }]],
    training: [['🎯', 'Gun Range', { crit: 0.08 }], ['🤲', 'Quick Hands', { rate: 1.08 }], ['🏙️', 'Street Smarts', V(0.02)]],
    tactics: [['✌️', 'Double Tap', { targets: 1 }], ['🧱', 'Covering Fire', { slow: 0.1 }], ['🍀', 'Lucky Shot', { execute: 0.02 }]], supply: ['🧷', 'Back-up Piece', { rate: 1.06 }] },
  bow: { gear: [['🏹', 'Carbon Arrows', { range: 0.06 }], ['🔺', 'Broadheads', { dmgMul: 1.15 }], ['🎯', 'Tracker\'s Eye', { crit: 0.08 }]],
    training: [['🦌', 'Bow Hunter', { crit: 0.1 }], ['😮‍💨', 'Steady Breath', { range: 0.04, critx: 1 }], ['🥾', 'Seasoned Tracker', V(0.015, 15, { range: 0.004 })]],
    tactics: [['🩸', 'Bleed Out', { burn: 0.5 }], ['📌', 'Pin Down', { slow: 0.15 }], ['🏆', 'Trophy Hunter', { bossDmg: 1.5 }]], supply: ['🪶', 'Hand-Fletched', { targets: 1 }] },
  shotgun: { gear: [['🔧', 'Choke Tube', { range: 0.04 }], ['🧨', 'Magnum Shells', { dmgMul: 1.15 }], ['🚪', 'Door Breacher', { knock: 0.008 }]],
    training: [['🥏', 'Trap Shooting', { targets: 1 }], ['⏫', 'Fast Pump', { rate: 1.1 }], ['🍺', 'Bar Bouncer', V(0.02)]],
    tactics: [['👊', 'Point Blank', { crit: 0.1 }], ['😵', 'Shock and Awe', { stun: 0.08 }], ['🧹', 'Clean Sweep', { splash: 0.02 }]], supply: ['🎽', 'Shell Belt', { rate: 1.06 }] },
  rifle: { gear: [['🥽', 'Night Vision Goggles', { detect: true }], ['🛡️', 'AP Rounds', { ap: true }], ['💣', 'Grenade Launcher', { pzone: { kind: 'bomb', name: 'an underslung grenade', every: 7, dur: 0, r: 0.07, dmg: 5 } }]],
    training: [['🎖️', 'Basic Training', V(0.02)], ['📣', 'Drill Sergeant', { rate: 1.1 }], ['🪖', 'Combat Veteran', V(0.01, 20, { rate: 0.015, range: 0.003 })]],
    tactics: [['🎯', 'Controlled Bursts', { crit: 0.1 }], ['📻', 'Radio Net', { aura: { range: 0.04 } }], ['⚔️', 'Fire and Manoeuvre', { targets: 1, range: 0.04 }]], supply: ['🎒', 'Extra Mags', { rate: 1.08 }] },
  sniper: { gear: [['🌡️', 'Thermal Scope', { detect: true }], ['🥇', 'Match Ammo', { crit: 0.1 }], ['🤫', 'Suppressor', { rate: 1.1 }]],
    training: [['⏳', 'Patience', { critx: 1 }], ['🌬️', 'Wind Reading', { dmgMul: 1.12 }], ['☠️', 'One Shot, One Kill', { execute: 0.03 }]],
    tactics: [['📓', 'Spotter Notes', { mark: 0.1 }], ['➡️', 'Overpenetration', { targets: 1 }], ['✅', 'Kill Confirmed', V(0.025)]], supply: ['🌿', 'Ghillie Net', { rate: 1.06 }] },
  flamer: { gear: [['🛢️', 'Pressurised Tank', { range: 0.04 }], ['🍯', 'Thickened Fuel', { burn: 2 }], ['🕯️', 'Pilot Light', { rate: 1.1 }]],
    training: [['🧯', 'Fire Safety', { targets: 2 }], ['🔥', 'Controlled Burn', { dmgMul: 1.12 }], ['🚒', 'Old Smoke Eater', V(0.02)]],
    tactics: [['🥵', 'Heat Stroke', { slow: 0.12 }], ['💥', 'Flashover', { splash: 0.03 }], ['🌋', 'Scorched Earth', { pzone: { kind: 'fire', name: 'burning ground', every: 6, dur: 3, r: 0.05, dps: 2 } }]], supply: ['⛽', 'Spare Canister', { rate: 1.06 }] },
  grenade: { gear: [['🧩', 'Fragmentation Sleeve', { splash: 0.02 }], ['🧨', 'HE Filler', { dmgMul: 1.15 }], ['⏲️', 'Airburst Fuse', { targets: 2 }]],
    training: [['🤾', 'Lob Practice', { range: 0.06 }], ['🤲', 'Fast Hands', { rate: 1.1 }], ['⛏️', 'Sapper School', V(0.02)]],
    tactics: [['💡', 'Flashbangs', { stun: 0.1 }], ['🍳', 'Cook Off', { crit: 0.1 }], ['⛓️', 'Daisy Chain', { pzone: { kind: 'mine', name: 'a mine', every: 9, dur: 40, r: 0.07, dmg: 6, uses: 1 } }]], supply: ['🎽', 'Bandolier', { rate: 1.06 }] },
  mg: { gear: [['📦', 'Belt Box', { rate: 1.1 }], ['🦵', 'Tripod', { range: 0.05 }], ['✨', 'Tracer Mix', { crit: 0.06 }]],
    training: [['☝️', 'Trigger Discipline', { crit: 0.06 }], ['🔁', 'Barrel Swap', { dmgMul: 1.12 }], ['🐕', 'Old War Dog', V(0, 20, { rate: 0.015 })]],
    tactics: [['🎯', 'Beaten Zone', { splash: 0.015 }], ['🚶', 'Walking Fire', { targets: 1 }], ['⛔', 'Suppression', { slow: 0.12 }]], supply: ['⛓️', 'Linked Belts', { rate: 1.06 }] },
  drone: { gear: [['📷', 'HD Camera', { range: 0.05 }], ['🔋', 'Bigger Battery', { range: 0.06 }], ['🌀', 'Carbon Props', { rate: 1.1 }]],
    training: [['🎮', 'Sim Hours', { crit: 0.08 }], ['🧭', 'Autopilot', { targets: 1 }], ['📒', 'Flight Log', V(0.02)]],
    tactics: [['🔒', 'Target Lock', { mark: 0.08 }], ['🐝', 'Swarm Logic', { dmgMul: 1.12 }], ['📴', 'EMP Charge', { stun: 0.06 }]], supply: ['🔌', 'Hot-Swap Packs', { rate: 1.06 }] },
  rail: { gear: [['🧊', 'Superconductors', { rate: 1.1 }], ['🔩', 'Tungsten Slugs', { dmgMul: 1.12 }], ['🖥️', 'Targeting Computer', { crit: 0.1 }]],
    training: [['📏', 'Calibration', { range: 0.05 }], ['⚡', 'Power Management', { targets: 2 }], ['🧪', 'Field Trials', V(0.02)]],
    tactics: [['🧲', 'Magnetic Wake', { slow: 0.12 }], ['🔆', 'Overcharge Shot', { power: { every: 8, mult: 3 } }], ['💢', 'Spalling', { splash: 0.02 }]], supply: ['➰', 'Spare Coils', { rate: 1.06 }] },
  mortar: { gear: [['🧱', 'Base Plate', { rate: 1.1 }], ['📡', 'Proximity Fuse', { splash: 0.02 }], ['🎆', 'Illumination Rounds', { mark: 0.1 }]],
    training: [['📐', 'Fire Tables', { crit: 0.1 }], ['👥', 'Crew Drill', { rate: 1.08 }], ['🎯', 'Ranging Shots', V(0.02)]],
    tactics: [['☁️', 'Airburst', { targets: 2 }], ['🌫️', 'White Smoke', { slow: 0.15 }], ['🏚️', 'Bunker Buster', { bossDmg: 1.5 }]], supply: ['📦', 'Ammo Crate', { dmgMul: 1.1 }] },
  tesla: { gear: [['🔋', 'Bigger Capacitors', { dmgMul: 1.12 }], ['🧵', 'Copper Windings', { targets: 1 }], ['📍', 'Grounding Rod', { range: 0.05 }]],
    training: [['📓', 'Lab Notes', { rate: 1.1 }], ['⚡', 'Static Build-Up', { power: { every: 7, mult: 3 } }], ['🧑‍🔬', 'Mad Science', V(0.02)]],
    tactics: [['😬', 'Tingle', { slow: 0.12 }], ['💫', 'Short Circuit', { stun: 0.08 }], ['🔋', 'Capacitor Bank', { rate: 1.08 }]], supply: ['🥾', 'Rubber Boots', { rate: 1.06 }] },
  farmer: { gear: [['🪨', 'Whetstone', { dmgMul: 1.15 }], ['📏', 'Longer Handle', { range: 0.03 }], ['🥾', 'Steel-Toe Boots', { knock: 0.008 }]],
    training: [['🐓', 'Early Riser', { rate: 1.1 }], ['🏚️', 'Barn Raised', { targets: 1 }], ['🍂', 'Many Seasons', V(0.02, 20)]],
    tactics: [['🐀', 'Pest Control', { execute: 0.02 }], ['🎃', 'Scarecrow Stare', { slow: 0.12 }], ['🎪', 'Harvest Festival', { income: 25 }]], supply: ['🥚', 'Egg Money', { income: 10 }] },
  chemist: { gear: [['⚗️', 'Bigger Beakers', { splash: 0.02 }], ['🧪', 'Catalyst', { dmgMul: 1.15 }], ['🧤', 'Lab Gloves', { rate: 1.08 }]],
    training: [['🔬', 'Lab Technique', { rate: 1.1 }], ['💧', 'Titration', { crit: 0.1 }], ['📄', 'Peer Review', V(0.02)]],
    tactics: [['🤧', 'Irritant', { slow: 0.12 }], ['🏷️', 'Reagent Grade', { mark: 0.08 }], ['🪙', 'Lead into Gold', { bounty: 0.08 }]], supply: ['🧫', 'Bulk Glassware', { range: 0.04 }] },
  banker: { gear: [['🧮', 'Abacus', { income: 10 }], ['📒', 'Ledger', { income: 20 }], ['🔐', 'Safe', { income: 30 }]],
    training: [['🌙', 'Night School', { range: 0.05 }], ['🎓', 'Business Degree', { income: 25 }], ['👔', 'Tenure', V(0, 20, { income: 3 })]],
    tactics: [['🔍', 'Fine Print', { bounty: 0.05 }], ['⏰', 'Late Fees', { mark: 0.05 }], ['🤝', 'Golden Handshake', { income: 40 }]], supply: ['✂️', 'Coupons', { income: 10 }] },
  comms: { gear: [['📡', 'Longer Aerial', { range: 0.06 }], ['🔐', 'Encrypted Channel', { aura: { detect: true } }], ['📶', 'Signal Amp', { aura: { range: 0.04 } }]],
    training: [['🔤', 'Call Signs', { range: 0.04 }], ['📟', 'Morse Code', { aura: { rate: 1.14 } }], ['🎧', 'Veteran Operator', V(0, 20, { range: 0.004 })]],
    tactics: [['📝', 'Spot Reports', { mark: 0.06 }], ['🗼', 'Relay Station', { range: 0.05 }], ['🎯', 'Fire Control', { aura: { dmg: 1 } }]], supply: ['🔋', 'Spare Batteries', { range: 0.03 }] },
  engineer: { gear: [['🔨', 'Framing Nails', { dmgMul: 1.15 }], ['💨', 'Air Hose', { rate: 1.1 }], ['📏', 'Laser Level', { range: 0.05, crit: 0.05 }]],
    training: [['🧰', 'Apprenticeship', { targets: 1 }], ['📘', 'Blueprints', { range: 0.04 }], ['🏗️', 'Master Builder', V(0.02)]],
    tactics: [['📌', 'Nail Pouch', { pzone: { kind: 'trap', name: 'a scatter of nails', every: 8, dur: 30, r: 0.03, dmg: 3, stun: 0.3, uses: 3 } }], ['🪢', 'Tripwire', { stun: 0.08 }], ['🔩', 'Hardened Bits', { dmgMul: 1.1 }]], supply: ['🗑️', 'Scrap Bin', { income: 10 }] },
  zoo: { gear: [['🧤', 'Leather Gauntlet', { rate: 1.1 }], ['📯', 'Dog Whistle', { range: 0.06 }], ['🥩', 'Raw Steak', { dmgMul: 1.15 }]],
    training: [['🐾', 'Animal Handler', { crit: 0.08 }], ['🍖', 'Feeding Time', { rate: 1.08 }], ['❤️', 'Old Friends', V(0.02)]],
    tactics: [['🐺', 'Pack Tactics', { targets: 1 }], ['🦷', 'Pin the Prey', { stun: 0.08 }], ['👃', 'Keen Noses', { crit: 0.08 }]], supply: ['🎟️', 'Gift Shop', { income: 15 }] },
  heli: { gear: [['🔫', 'Door Gun Mount', { rate: 1.1 }], ['🔦', 'Searchlight Mount', { range: 0.05 }], ['🛡️', 'Armour Plating', { dmgMul: 1.1 }]],
    training: [['🎓', 'Flight School', { range: 0.04 }], ['🌲', 'Nap of the Earth', { crit: 0.08 }], ['⏱️', 'Combat Hours', V(0.02)]],
    tactics: [['🌪️', 'Rotor Wash', { knock: 0.006 }], ['🔄', 'Circle the Zone', { targets: 1 }], ['🎇', 'Flare Pods', { slow: 0.1 }]], supply: ['⛽', 'Fuel Bladder', { range: 0.03 }] },
  cryo: { gear: [['🧊', 'Insulated Tank', { targets: 2 }], ['❄️', 'Liquid Nitrogen', { dmgMul: 1.15 }], ['🌫️', 'Cold Snap', { slow: 0.1 }]],
    training: [['🧤', 'Cold Hands', { rate: 1.1 }], ['🎿', 'Arctic Survival', V(0.02)], ['🌬️', 'Steady Spray', { range: 0.04 }]],
    tactics: [['🧱', 'Black Ice', { mark: 0.1 }], ['💎', 'Ice Pick', { crit: 0.1 }], ['🏔️', 'Avalanche', { splash: 0.02 }]], supply: ['🧴', 'Spare Canister', { rate: 1.06 }] },
  plane: { gear: [['⚙️', 'Tuned Engine', { rate: 1.1 }], ['🎥', 'Gun Camera', { crit: 0.08 }], ['🛢️', 'Drop Tanks', { rate: 1.06 }]],
    training: [['🎪', 'Barnstorming', { targets: 1 }], ['🌀', 'Dogfighting', { dmgMul: 1.12 }], ['🏅', 'Squadron Ace', V(0.02)]],
    tactics: [['➖', 'Strafing Pass', { rate: 1.08 }], ['⤵️', 'Dive Bombing', { splash: 0.02 }], ['🎨', 'Nose Art', { crit: 0.05, critx: 1 }]], supply: ['🧑‍🔧', 'Ground Crew', { rate: 1.06 }] },
};
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
/** How strong unit perks are (owner 2026-12-01: maxed trees roughly doubled a soldier and made a few units carry every
 * map). Every number in a perk is scaled toward nothing by this much: a +15% damage perk gives +7.5%. */
export const PERK_POWER = 0.5;
function soften(m: Mods): Mods {
  const k = PERK_POWER, mul = (x?: number) => (x === undefined ? undefined : 1 + (x - 1) * k), add = (x?: number) => (x === undefined ? undefined : x * k);
  const o: Mods = { ...m, dmgMul: mul(m.dmgMul), rate: mul(m.rate), bossDmg: mul(m.bossDmg), range: add(m.range), crit: add(m.crit), critx: add(m.critx), splash: add(m.splash), slow: add(m.slow), stun: add(m.stun), burn: add(m.burn), mark: add(m.mark), execute: add(m.execute), knock: add(m.knock) };
  if (m.vet) o.vet = { ...m.vet, dmg: add(m.vet.dmg), rate: add(m.vet.rate), range: add(m.vet.range) };
  for (const key of Object.keys(o) as (keyof Mods)[]) if (o[key] === undefined) delete o[key];
  return o;
}
/** What a set of mods does, in words. */
export function describe(m: Mods): string {
  const o: string[] = [];
  if (m.dmg) o.push(`do +${m.dmg} damage`);
  if (m.dmgMul) o.push(`do ${pct(m.dmgMul - 1)} more damage`);
  if (m.rate) o.push(`attack ${pct(m.rate - 1)} faster`);
  if (m.range) o.push(`get +${pct(m.range)} range`);
  if (m.targets) o.push(`get +${m.targets} pierce`);
  if (m.crit) o.push(`get +${pct(m.crit)} crit chance`);
  if (m.critx) o.push(`crits hit ×${2 + m.critx}`);
  if (m.splash) o.push('hit the zombies around the target too');
  if (m.slow) o.push(`slow what they hit by ${pct(m.slow)}`);
  if (m.stun) o.push(`stun ${pct(m.stun)} of what they hit`);
  if (m.burn) o.push(`set zombies alight (${m.burn} a second)`);
  if (m.knock) o.push('shove zombies back');
  if (m.mark) o.push(`make zombies they hit take ${pct(m.mark)} more damage from everyone`);
  if (m.ap) o.push('break armour');
  if (m.execute) o.push(`kill ${pct(m.execute)} of what they hit outright`);
  if (m.bossDmg) o.push(`do ×${m.bossDmg} damage to big zombies and bosses`);
  if (m.bossStun) o.push(`stop a boss for ${m.bossStun} seconds`);
  if (m.detect) o.push('see stealth zombies');
  if (m.bounty) o.push(`make zombies pay ${pct(m.bounty)} more cash`);
  if (m.income) o.push(`earn $${m.income} more at the end of every wave`);
  if (m.burst) o.push(`fan off ${m.burst.shots} extra shots every ${m.burst.every} seconds`);
  if (m.spin) o.push(`spin up to ${pct(m.spin)} faster while firing`);
  if (m.interest) o.push(`earn ${pct(m.interest.pct)} interest on your cash each wave (up to $${m.interest.cap})`);
  if (m.zone) { const z = m.zone; o.push(`leave ${z.name} on the road every ${z.every} seconds${z.dps ? ` (${z.dps} hits a second)` : z.dmg ? ` (${z.dmg} hits)` : ''}`); }
  if (m.power) o.push(`land one attack at ×${m.power.mult} every ${m.power.every} seconds`);
  if (m.pzone) { const z = m.pzone; o.push(`leave ${z.name} where they're shooting every ${z.every} seconds (${z.dps ? `${z.dps} hits a second` : `${z.dmg} hits`})`); }
  if (m.aura) { const a = m.aura, x: string[] = []; if (a.detect) x.push('see stealth zombies'); if (a.rate) x.push(`fire ${pct(a.rate - 1)} faster`); if (a.range) x.push(`get +${pct(a.range)} range`); if (a.dmg) x.push(`do +${a.dmg} damage`); if (a.dmgx) x.push(`do ${pct(a.dmgx - 1)} more damage`); if (a.crit) x.push(`get +${pct(a.crit)} crit chance`); o.push(`soldiers in range ${x.join(' and ')}`); }
  if (m.vet) { const v = m.vet, x: string[] = []; if (v.dmg) x.push(`+${pct(v.dmg)} damage`); if (v.rate) x.push(`+${pct(v.rate)} attack speed`); if (v.range) x.push(`+${pct(v.range)} range`); if (v.income) x.push(`+$${v.income} pay`); o.push(`get stronger for every wave they stay on the field: ${x.join(', ')} a wave, for up to ${v.cap} waves (place them early)`); }
  return o.join(', ');
}
/** Reworked units (owner 2026-12-05, the Rifleman first): four branches of three, a General branch and one per upgrade
 * path, each powering that path's focus (path 1 armour breaking, path 2 attack speed, path 3 support). A perk is mods
 * every soldier of the type gets, or a discount (`price` on placing, `upgrade` on upgrades; never softened). */
type RPerk = [string, string, Mods | { price?: number; upgrade?: number }];
/** Reworked units (owner 2026-12-05): the branches are themed after the paths, but every perk works on every soldier of
 * that type, whatever its upgrades or Ultimate (`need` is always [0, 0, 0]). Other units will follow. */
/** The General branch every reworked unit starts with: stronger every wave it stays on the field, cheaper to place,
 * cheaper to upgrade. */
const GENERAL: RPerk[] = [['🎖️', 'Basic Training', V(0.02)], ['🏷️', 'Recruiting Deal', { price: 0.85 }], ['🧰', 'Spare Parts', { upgrade: 0.85 }]];
/** Units that never attack grow something else: the Banker its pay, the Comms Specialist its reach. */
const GENERAL_OF: Record<string, RPerk[]> = {
  banker: [['🎖️', 'Basic Training', V(0, 15, { income: 8 })], GENERAL[1], GENERAL[2]],
  comms: [['🎖️', 'Basic Training', V(0, 15, { range: 0.008 })], GENERAL[1], GENERAL[2]],
};
const REWORKED: Partial<Record<ClassId, { chains: string[]; perks: RPerk[][] }>> = Object.fromEntries(Object.entries(U).filter(([, u]) => u.know)
  .map(([c, u]) => [c, { chains: ['General', ...u.know!.chains], perks: [GENERAL_OF[c] ?? GENERAL, ...u.know!.perks] }]));
/** Rifle perks that also change the look (owner 2026-12-05): the scene draws a small aura ring for Rally Point. */
export const RALLY_PERK = 'rifle-r32';
/** The Night Vision Goggles perk: every Rifleman picture then wears goggles. */
export const NVG_PERK = 'rifle-r30';
export const isReworked = (c: string) => !!REWORKED[c as ClassId];
function reworkedTree(c: ClassId, nm: string, pl: string): KnowNode[] {
  const r = REWORKED[c]!, out: KnowNode[] = [];
  r.perks.forEach((chain, ch) => chain.forEach(([icon, name, m], i) => {
    const id = `${c}-r${ch}${i}`, step = i as 0 | 1 | 2;
    if ('price' in m || 'upgrade' in m) {
      const d = m as { price?: number; upgrade?: number };
      out.push({ id, cat: c, chain: ch, step, icon, name, desc: d.price ? `${pl} cost ${Math.round((1 - d.price) * 100)}% less to place.` : `${nm} upgrades cost ${Math.round((1 - (d.upgrade ?? 1)) * 100)}% less.`,
        apply: (e) => { if (d.price) mul(e.price, c, d.price); if (d.upgrade) mul(e.upgrade, c, d.upgrade); } });
    } else {
      const mod = soften(m as Mods);
      out.push({ id, cat: c, chain: ch, step, icon, name, desc: `${`${pl} ${describe(mod)}`.replace(/zombies they hit/g, (c === 'banker' || c === 'comms') ? 'zombies in their range' : 'zombies they hit').replace(`${pl} soldiers in range `, `Soldiers in range of any ${nm} `)}.${id === RALLY_PERK ? ` Every ${nm} has this small aura, even without Support upgrades.` : ''}`, apply: (e) => { (e.mods[c] ??= []).push({ need: [0, 0, 0], mod }); } });
    }
  }));
  return out;
}
function unitTree(c: ClassId): KnowNode[] {
  const nm = UNIT_NAMES[c], pl = nm.endsWith('man') ? `${nm.slice(0, -3)}men` : `${nm}s`, perks = UNIT_PERKS[c], out: KnowNode[] = [];
  if (REWORKED[c]) return reworkedTree(c, nm, pl);
  if (!perks) return out;
  const give = (mod: Mods) => (e: KnowEffects) => { (e.mods[c] ??= []).push({ need: [0, 0, 0], mod }); };
  const chain = (ch: number, key: string, list: Perk[]) => list.map(([icon, name, mod]) => [icon, name, soften(mod)] as Perk).forEach(([icon, name, mod], i) => out.push({ id: `${c}-${key}${i}`, cat: c, chain: ch, step: i as 0 | 1 | 2, icon, name, desc: `${pl} ${describe(mod)}.`, apply: give(mod) }));
  chain(0, 'g', perks.gear); chain(1, 't', perks.training); chain(2, 'k', perks.tactics);
  // Supply: the two discounts (one-offs), then one more perk of the soldier's own
  out.push({ id: `${c}-s0`, cat: c, chain: 3, step: 0, icon: '🏷️', name: 'Recruiting Deal', desc: `${pl} cost 15% less to place.`, apply: (e) => mul(e.price, c, 0.85) });
  out.push({ id: `${c}-s1`, cat: c, chain: 3, step: 1, icon: '🧰', name: 'Spare Parts', desc: `${nm} upgrades cost 15% less.`, apply: (e) => mul(e.upgrade, c, 0.85) });
  const [si, sn, sm0] = perks.supply, sm = soften(sm0);
  out.push({ id: `${c}-s2`, cat: c, chain: 3, step: 2, icon: si, name: sn, desc: `${pl} ${describe(sm)}.`, apply: give(sm) });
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
/** A soldier's chains. */
export const unitChains = (c: ClassId) => REWORKED[c]?.chains ?? ['Gear', 'Training', 'Tactics', 'Supply'];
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
