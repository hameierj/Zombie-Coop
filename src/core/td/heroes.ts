// Heroes: one per player, placed like a soldier, levelling 1 → 20 during the game from every kill and every wave
// cleared. There is a hero for every kind of soldier (owner 2026-11-29), each drawn as that soldier and each with its
// own two abilities. Every level gives something: most make the hero a little stronger, two unlock its abilities, and
// levels 5, 10, 15 and 20 are major upgrades that also change how the hero looks.
// Rules only (no rendering): the scene carries out the abilities, the run keeps levels, cooldowns and souls.
import type { ClassId } from '../model.ts';
import type { Stats } from './rules.ts';
import type { Mods, ZoneKind } from './data.ts';
import { describe } from './knowledge.ts';

export type HeroId = string;
export type HeroPath = 'heaven' | 'hell';
/** What a generic ability does (the four original heroes have their own code in the scene instead). `per` values are
 * added for every hero level.
 *  frenzy: the hero attacks `mult`× as fast for `dur` s.     rally: all your soldiers fire 50% faster for `dur` s.
 *  nuke: `dmg` hits to every zombie in its range.            stun / slow: every zombie in range, for `dur` s.
 *  shove: knocks everything in range back up the road.       burn: sets every zombie in range alight.
 *  zone: leaves something on the road under the lead zombie in range.
 *  cash: pays out.                                           boom: doubles the cash from every kill for `dur` s.
 *  strike: a line of explosions down the busiest road. */
export type AbilityFx =
  | { type: 'frenzy'; mult: number; dur: number } | { type: 'rally'; dur: number }
  | { type: 'nuke'; dmg: number; per: number; stun?: number } | { type: 'stun'; dur: number } | { type: 'slow'; amt: number; dur: number }
  | { type: 'shove'; dmg: number; per: number } | { type: 'burn'; dps: number; per: number }
  | { type: 'zone'; kind: ZoneKind; name: string; r: number; dur: number; dps?: number; dmg?: number; per: number; n?: number }
  | { type: 'cash'; amt: number; per: number } | { type: 'boom'; dur: number } | { type: 'strike'; dmg: number; per: number };
export interface Ability { name: string; icon: string; desc: string; at: number; cd: number; fx?: AbilityFx }
/** A major upgrade (levels 5, 10, 15, 20): [name, what it adds]. */
export type Major = [string, Mods];
export interface HeroDef {
  id: HeroId; name: string; icon: string; title: string;
  /** Which soldier sprite (and gun) the hero is drawn with, and which of that soldier's costumes it grows into. */
  look: ClassId; fit: 0 | 1 | 2; cost: number;
  /** Account level that unlocks the hero. */
  level: number;
  desc: string; passive: string; lv20: string;
  abilities: [Ability, Ability];
  majors: [Major, Major, Major, Major];
  /** Stats at level 0 and what each level adds (the four original heroes are worked out in heroStats instead). */
  base?: Partial<Stats>; per?: { dmg?: number; rate?: number; range?: number; burn?: number; income?: number; aura?: number };
}
export const HEROES: HeroDef[] = [
  { id: 'kane', name: 'General Kane', icon: '🎖️', title: 'RPG and command aura', look: 'grenade', fit: 2, cost: 650, level: 1,
    desc: 'Fires an RPG that blasts a group of zombies. Soldiers in his range do extra damage.',
    passive: 'Command aura: soldiers in his range do +1 damage, and more as he levels. His RPG is explosive.',
    lv20: 'Airstrike does double damage.',
    abilities: [
      { name: 'Rally', icon: '📣', desc: 'All your soldiers fire 50% faster for 8 seconds.', at: 3, cd: 35 },
      { name: 'Airstrike', icon: '✈️', desc: 'A carpet of explosions down the busiest lane.', at: 10, cd: 50 },
    ], majors: [['Bigger Warhead', { splash: 0.02 }], ['Field Promotion', { range: 0.05 }], ['Rapid Reload', { rate: 1.3 }], ['Supreme Commander', { dmg: 3 }]] },
  { id: 'chad', name: 'Chad from Finance', icon: '💼', title: "Doesn't shoot. Makes money.", look: 'pistol', fit: 0, cost: 550, level: 1,
    desc: "Never fires a shot. Sits at his laptop and makes your money work: interest on your cash after every wave.",
    passive: 'Interest: after every wave you get 3% of your cash (+0.2% a level), up to $150 + $60 a level.',
    lv20: 'Depreciation becomes Hostile Takeover: every kill pays double while it runs.',
    abilities: [
      { name: 'Paperwork Avalanche', icon: '📑', desc: 'Buries the zombies in his range in paperwork: stunned for 2 seconds.', at: 3, cd: 25 },
      { name: 'Depreciation', icon: '📉', desc: 'For 6 seconds, zombies in his range lose 8% of their health a second (bosses 1.5%) and their armour.', at: 10, cd: 45 },
    ], majors: [['Expense Account', { income: 60 }], ['Bonus Season', { income: 150 }], ['Stock Options', { income: 400 }], ['Golden Parachute', { income: 1000 }]] },
  { id: 'ghost', name: 'Ghost', icon: '🎯', title: 'Sniper hero, built for bosses', look: 'sniper', fit: 0, cost: 800, level: 4,
    desc: 'Covers the whole road with huge single shots that ignore armour and hit bosses extra hard.',
    passive: 'Boss hunter: more damage to bosses every level.',
    lv20: 'Overwatch lasts 12 seconds.',
    abilities: [
      { name: 'Mark for Death', icon: '☠️', desc: 'The toughest zombie (a boss first) takes triple damage from everyone for 10 seconds.', at: 3, cd: 20 },
      { name: 'Overwatch', icon: '🔭', desc: 'For 8 seconds Ghost fires three times as fast and every hit on a normal zombie is a kill.', at: 10, cd: 40 },
    ], majors: [['Hollow Tips', { dmg: 3 }], ['Spotter', { mark: 0.15 }], ['Semi-Auto', { rate: 1.4 }], ['Phantom', { dmg: 10, execute: 0.05 }]] },
  { id: 'mercy', name: 'Father Mercy', icon: '✝️', title: 'Collects souls. Heaven or Hell.', look: 'tesla', fit: 0, cost: 700, level: 7,
    desc: 'Holy light that jumps between zombies. Collects the souls of zombies that die near him. At level 3, choose Heaven or Hell.',
    passive: 'Heaven: every 8 souls restore 1 life. Hell: every 8 souls add 2% damage (up to +40%).',
    lv20: 'Heaven: Sanctuary also restores 10 lives. Hell: Hellfire burns twice as hot.',
    abilities: [
      { name: 'Rapture / Damnation', icon: '🕊️', desc: 'Heaven: lifts the weakest zombies off the road. Hell: opens a burning pit under the front of the horde.', at: 5, cd: 30 },
      { name: 'Sanctuary / Hellfire', icon: '🔥', desc: 'Heaven: slows every zombie by 50% for 5 seconds and restores 3 lives. Hell: sets every zombie on the road on fire.', at: 12, cd: 45 },
    ], majors: [['Blessed Rounds', { dmg: 1 }], ['Congregation', { targets: 3 }], ['Fervour', { rate: 1.3 }], ['Ascension', { dmg: 3, range: 0.08 }]] },
  // ---- one for every other kind of soldier ----
  { id: 'hale', name: 'Robin Hale', icon: '🏹', title: 'Huntress: pins and poisons', look: 'bow', fit: 2, cost: 600, level: 2,
    desc: 'A huntress whose arrows go through a whole line. She pins crowds in place and calls down a rain of arrows.',
    passive: 'Every arrow pierces 4 and crits often.', lv20: 'Legend of the Wood: crits far more often and for more, and pierces 6 more.',
    base: { dmg: 2, rate: 0.9, range: 0.7, targets: 4, crit: 0.15 }, per: { dmg: 0.25, rate: 0.02 },
    abilities: [
      { name: 'Pinning Volley', icon: '📌', desc: 'Pins every zombie in her range to the road: stunned for 1.5 seconds.', at: 3, cd: 25, fx: { type: 'stun', dur: 1.5 } },
      { name: 'Rain of Arrows', icon: '🌧️', desc: 'Arrows fall on every zombie in her range.', at: 10, cd: 45, fx: { type: 'nuke', dmg: 6, per: 2 } },
    ], majors: [['Barbed Heads', { burn: 1 }], ['Eagle Eye', { detect: true, range: 0.1 }], ['Twin Shot', { rate: 1.4 }], ['Legend of the Wood', { crit: 0.25, critx: 1, targets: 6 }]] },
  { id: 'jo', name: 'Big Mama Jo', icon: '🍳', title: 'Shotgun and no patience', look: 'shotgun', fit: 0, cost: 600, level: 2,
    desc: 'A shotgun that hits a crowd and shoves it back. She clears her porch, then empties both barrels.',
    passive: 'Every blast hits up to 6 zombies and shoves them back.', lv20: 'Matriarch: half again as much damage, and soldiers in her range do +1.',
    base: { dmg: 2, rate: 0.9, range: 0.28, targets: 6, knock: 0.006 }, per: { dmg: 0.3, rate: 0.01 },
    abilities: [
      { name: 'Get Off My Lawn', icon: '🪧', desc: 'Blasts every zombie in her range back up the road.', at: 3, cd: 22, fx: { type: 'shove', dmg: 3, per: 1 } },
      { name: 'Both Barrels', icon: '💥', desc: 'Fires three times as fast for 6 seconds.', at: 10, cd: 40, fx: { type: 'frenzy', mult: 3, dur: 6 } },
    ], majors: [['Buck and Ball', { targets: 4 }], ['Dragon Shells', { burn: 2 }], ['Sawn-Off', { rate: 1.4 }], ['Matriarch', { dmgMul: 1.5, aura: { dmg: 1 } }]] },
  { id: 'brick', name: 'Sergeant Brick', icon: '🪖', title: 'Rifle, discipline, a loud voice', look: 'rifle', fit: 2, cost: 650, level: 3,
    desc: 'Steady rifle fire at a good range. He pins zombies down, then gets the whole squad firing faster.',
    passive: 'An all-rounder that gets a little better at everything each level.', lv20: 'War Hero: half again as fast, and soldiers in his range do +2 damage.',
    base: { dmg: 2, rate: 1.8, range: 0.5, targets: 2, crit: 0.05 }, per: { dmg: 0.25, rate: 0.03 },
    abilities: [
      { name: 'Suppressing Fire', icon: '⛔', desc: 'Every zombie in his range is slowed by 60% for 5 seconds.', at: 3, cd: 25, fx: { type: 'slow', amt: 0.6, dur: 5 } },
      { name: 'Fire Team', icon: '📣', desc: 'All your soldiers fire 50% faster for 10 seconds.', at: 10, cd: 50, fx: { type: 'rally', dur: 10 } },
    ], majors: [['AP Rounds', { ap: true }], ['Night Vision', { detect: true, range: 0.05 }], ['Squad Leader', { aura: { rate: 1.2 } }], ['War Hero', { rate: 1.5, aura: { dmg: 2 } }]] },
  { id: 'cinder', name: 'Cinder', icon: '🔥', title: 'Everything burns', look: 'flamer', fit: 0, cost: 700, level: 4,
    desc: 'A flamethrower that sets a crowd alight. Throws a fireball that leaves the road burning, then lights the whole map.',
    passive: 'Her fire burns hotter every level.', lv20: 'Phoenix: fire burns 12 a second and she sprays a third faster.',
    base: { dmg: 1, rate: 3, range: 0.24, targets: 5, burn: 2 }, per: { dmg: 0.1, burn: 0.3 },
    abilities: [
      { name: 'Fireball', icon: '☄️', desc: 'Leaves a wide patch of fire under the lead zombie in her range for 6 seconds.', at: 3, cd: 20, fx: { type: 'zone', kind: 'fire', name: 'Fireball', r: 0.1, dur: 6, dps: 2, per: 0.5 } },
      { name: 'Inferno', icon: '🌋', desc: 'Sets every zombie in her range on fire.', at: 10, cd: 45, fx: { type: 'burn', dps: 1, per: 0.4 } },
    ], majors: [['Blue Flame', { ap: true, dmg: 1 }], ['Napalm', { splash: 0.05 }], ['Heat Wave', { knock: 0.008, range: 0.05 }], ['Phoenix', { burn: 12, rate: 1.3 }]] },
  { id: 'vera', name: 'Vera Kowalski', icon: '⛓️', title: 'A wall of lead', look: 'mg', fit: 0, cost: 800, level: 5,
    desc: 'A machine gun that never stops. She doubles her fire for a burst, then locks a whole crowd down.',
    passive: 'Fires faster every level.', lv20: 'Meat Grinder: +2 damage and 2 more pierce on every round.',
    base: { dmg: 1, rate: 6, range: 0.5, targets: 1 }, per: { dmg: 0.08, rate: 0.15 },
    abilities: [
      { name: 'Lead Wall', icon: '🧱', desc: 'Fires twice as fast for 6 seconds.', at: 3, cd: 25, fx: { type: 'frenzy', mult: 2, dur: 6 } },
      { name: 'Lockdown', icon: '🔒', desc: 'Every zombie in her range is stunned for 1.5 seconds.', at: 10, cd: 45, fx: { type: 'stun', dur: 1.5 } },
    ], majors: [['AP Belt', { ap: true }], ['Tracers', { detect: true, mark: 0.1 }], ['Twin Guns', { rate: 1.5 }], ['Meat Grinder', { dmg: 2, targets: 2 }]] },
  { id: 'pixel', name: 'Pixel', icon: '🎮', title: 'Drones, plural', look: 'drone', fit: 1, cost: 850, level: 6,
    desc: 'Flies a drone that sees stealth zombies and reaches a long way. Overclocks it, then shuts a crowd down with an EMP.',
    passive: 'Sees stealth zombies from the start.', lv20: 'Skynet: +2 damage and 4 more pierce.',
    base: { dmg: 1, rate: 2.5, range: 0.62, targets: 2, detect: true }, per: { dmg: 0.15, rate: 0.04 },
    abilities: [
      { name: 'Overclock', icon: '⚙️', desc: 'The drone fires two and a half times as fast for 6 seconds.', at: 3, cd: 25, fx: { type: 'frenzy', mult: 2.5, dur: 6 } },
      { name: 'EMP', icon: '📴', desc: 'Every zombie in range is stunned for 3 seconds.', at: 10, cd: 45, fx: { type: 'stun', dur: 3 } },
    ], majors: [['Missiles', { splash: 0.04, blast: true }], ['Thermal Lock', { mark: 0.15 }], ['Second Drone', { rate: 1.5 }], ['Skynet', { dmg: 2, targets: 4 }]] },
  { id: 'nova', name: 'Commander Nova', icon: '🔷', title: 'One line, straight through', look: 'rail', fit: 0, cost: 1200, level: 8,
    desc: 'A railgun that pierces a whole line and breaks armour. Overcharges it, then calls a lance down on everything in range.',
    passive: 'Breaks armour; pierces 6.', lv20: 'Singularity: +10 damage and stuns a fifth of what it hits.',
    base: { dmg: 3, rate: 1.2, range: 0.55, targets: 6, ap: true }, per: { dmg: 0.4, rate: 0.01 },
    abilities: [
      { name: 'Overcharge', icon: '⚡', desc: 'Fires twice as fast for 5 seconds.', at: 3, cd: 25, fx: { type: 'frenzy', mult: 2, dur: 5 } },
      { name: 'Orbital Lance', icon: '🛰️', desc: 'A beam from above hits every zombie in her range.', at: 10, cd: 50, fx: { type: 'nuke', dmg: 15, per: 5 } },
    ], majors: [['Focus Lens', { crit: 0.2 }], ['Ion Wake', { slow: 0.2 }], ['Twin Rails', { rate: 1.5 }], ['Singularity', { dmg: 10, stun: 0.2 }]] },
  { id: 'bertha', name: 'Old Bertha', icon: '💣', title: 'Shells from the far side of the map', look: 'mortar', fit: 0, cost: 750, level: 7,
    desc: 'A mortar with huge reach. Smokes the road to slow it, then calls a barrage onto the busiest stretch.',
    passive: 'Explosive shells from almost anywhere.', lv20: 'Doomsday Shell: +8 damage, double to big zombies and bosses.',
    base: { dmg: 2, rate: 0.6, range: 0.9, splash: 0.09, blast: true }, per: { dmg: 0.3, rate: 0.005 },
    abilities: [
      { name: 'Smoke Screen', icon: '🌫️', desc: 'Every zombie in her range is slowed by 50% for 6 seconds.', at: 3, cd: 25, fx: { type: 'slow', amt: 0.5, dur: 6 } },
      { name: 'Fire for Effect', icon: '🎇', desc: 'A line of shells down the busiest road.', at: 10, cd: 50, fx: { type: 'strike', dmg: 8, per: 3 } },
    ], majors: [['Bigger Shells', { splash: 0.03 }], ['Spotter', { detect: true, crit: 0.15 }], ['Rapid Reload', { rate: 1.5 }], ['Doomsday Shell', { dmg: 8, bossDmg: 2 }]] },
  { id: 'fizz', name: 'Professor Fizz', icon: '🧪', title: 'Better killing through chemistry', look: 'chemist', fit: 0, cost: 650, level: 4,
    desc: 'Flasks that splash a crowd and leave it taking more damage from everyone. Brews an acid cloud, then a gold rush.',
    passive: 'Zombies he splashes take 10% more damage from everyone.', lv20: 'Elixir: half again as fast, and splashed zombies take 40% more.',
    base: { dmg: 1, rate: 0.9, range: 0.4, splash: 0.07, mark: 0.1 }, per: { dmg: 0.15, rate: 0.01 },
    abilities: [
      { name: 'Acid Rain', icon: '☣️', desc: 'Leaves a wide acid cloud under the lead zombie in his range for 6 seconds.', at: 3, cd: 25, fx: { type: 'zone', kind: 'gas', name: 'Acid rain', r: 0.12, dur: 6, dps: 2, per: 0.4 } },
      { name: 'Gold Fever', icon: '🪙', desc: 'Every kill pays double for 8 seconds.', at: 10, cd: 50, fx: { type: 'boom', dur: 8 } },
    ], majors: [['Sticky Mix', { slow: 0.25 }], ['Volatile', { splash: 0.03, dmg: 1 }], ['Transmutation', { bounty: 0.25 }], ['Elixir', { rate: 1.5, mark: 0.4 }]] },
  { id: 'static', name: 'Major Static', icon: '📡', title: "Doesn't shoot. Runs the war.", look: 'comms', fit: 1, cost: 700, level: 5,
    desc: 'Never fires a shot. Every soldier in his range fires faster, and faster still as he levels. Jams the horde, then orders everyone to open up.',
    passive: 'Soldiers in his range fire 15% faster (+1% a level), see stealth zombies and get +5% range.', lv20: 'Supreme HQ: soldiers in his range do +3 damage.',
    base: { range: 0.45, aura: { rate: 1.15, range: 0.05, dmg: 0, detect: true } }, per: { aura: 0.01 },
    abilities: [
      { name: 'Jamming', icon: '📶', desc: 'Every zombie in his range is slowed by 50% for 5 seconds.', at: 3, cd: 25, fx: { type: 'slow', amt: 0.5, dur: 5 } },
      { name: 'All Units Fire', icon: '📣', desc: 'All your soldiers fire 50% faster for 10 seconds.', at: 10, cd: 50, fx: { type: 'rally', dur: 10 } },
    ], majors: [['Relay Mast', { range: 0.1 }], ['Fire Control', { aura: { dmg: 1 } }], ['Encrypted Net', { aura: { range: 0.12 } }], ['Supreme HQ', { aura: { dmg: 3 } }]] },
  { id: 'baroness', name: 'The Baroness', icon: '👑', title: 'Old money', look: 'banker', fit: 0, cost: 750, level: 6,
    desc: 'Never fires a shot. Pays you at the end of every wave, more each level. Calls in a tax break, then crashes the market in your favour.',
    passive: 'Pays $60 a wave, +$10 a level.', lv20: 'Tycoon: $1,000 more a wave.',
    base: { range: 0.35, income: 60 }, per: { income: 10 },
    abilities: [
      { name: 'Tax Break', icon: '🧾', desc: 'Pays out cash on the spot (more each level).', at: 3, cd: 30, fx: { type: 'cash', amt: 100, per: 40 } },
      { name: 'Market Crash', icon: '📉', desc: 'Every kill pays double for 10 seconds.', at: 10, cd: 50, fx: { type: 'boom', dur: 10 } },
    ], majors: [['Dividend', { income: 100 }], ['Bounties', { bounty: 0.2 }], ['Monopoly', { income: 300 }], ['Tycoon', { income: 1000 }]] },
  { id: 'giles', name: 'Farmer Giles', icon: '🌾', title: 'A pitchfork and a grudge', look: 'farmer', fit: 0, cost: 500, level: 3,
    desc: 'Melee: sweeps everything within reach. Shoves the herd back, then reaps for all he is worth.',
    passive: 'Hits 4 at a time and shoves them back.', lv20: 'Grim Harvest: +10 damage and reaps 8% of what he hits outright.',
    base: { dmg: 4, rate: 1.2, range: 0.18, targets: 4, knock: 0.006 }, per: { dmg: 0.5, rate: 0.01 },
    abilities: [
      { name: 'Stampede', icon: '🐂', desc: 'Drives every zombie in his reach back up the road.', at: 3, cd: 25, fx: { type: 'shove', dmg: 4, per: 1.5 } },
      { name: 'Harvest Time', icon: '🌙', desc: 'Swings three times as fast for 6 seconds.', at: 10, cd: 45, fx: { type: 'frenzy', mult: 3, dur: 6 } },
    ], majors: [['Scythe', { targets: 4, ap: true }], ['Guard Dog', { detect: true, stun: 0.15 }], ['Long Reach', { rate: 1.3, range: 0.05 }], ['Grim Harvest', { dmg: 10, execute: 0.08 }]] },
  { id: 'wrench', name: 'Wrench', icon: '🔧', title: 'Builds first, asks later', look: 'engineer', fit: 2, cost: 700, level: 5,
    desc: 'A nail gun, and a head full of plans. Scatters mines on the road, then builds a shredder that drags the horde in.',
    passive: 'Fires faster every level.', lv20: 'Fortress: half again as fast, 3 more pierce, and soldiers in range fire 20% faster.',
    base: { dmg: 1, rate: 2, range: 0.36, targets: 1 }, per: { dmg: 0.12, rate: 0.04 },
    abilities: [
      { name: 'Minefield', icon: '💣', desc: 'Scatters 4 mines around the lead zombie in range.', at: 3, cd: 25, fx: { type: 'zone', kind: 'mine', name: 'Mine', r: 0.08, dur: 60, dmg: 8, per: 2, n: 4 } },
      { name: 'The Grinder', icon: '⚙️', desc: 'Builds a big shredder under the lead zombie in range for 8 seconds.', at: 10, cd: 50, fx: { type: 'zone', kind: 'shredder', name: 'The Grinder', r: 0.12, dur: 8, dps: 6, per: 1 } },
    ], majors: [['Rivets', { ap: true, dmg: 1 }], ['Sentry Gun', { rate: 1.6, detect: true }], ['Shock Trap', { stun: 0.15 }], ['Fortress', { rate: 1.5, targets: 3, aura: { rate: 1.2 } }]] },
  { id: 'wilde', name: 'Dr. Jane Wilde', icon: '🦁', title: 'The animals do the work', look: 'zoo', fit: 2, cost: 750, level: 6,
    desc: 'Her animals go for anything in her range. Sends them into a frenzy, then calls in something very large.',
    passive: 'Her animals hit harder every level.', lv20: 'The Ark: 6 more targets and 40% faster.',
    base: { dmg: 3, rate: 1, range: 0.45, targets: 2 }, per: { dmg: 0.35, rate: 0.015 },
    abilities: [
      { name: 'Call of the Wild', icon: '🐾', desc: 'Her animals attack two and a half times as fast for 6 seconds.', at: 3, cd: 25, fx: { type: 'frenzy', mult: 2.5, dur: 6 } },
      { name: 'Elephant Charge', icon: '🐘', desc: 'Tramples every zombie in her range and leaves them stunned.', at: 10, cd: 50, fx: { type: 'nuke', dmg: 10, per: 4, stun: 1.5 } },
    ], majors: [['Hawk', { detect: true, range: 0.08 }], ['Gorilla', { dmg: 4, stun: 0.15 }], ['Tiger', { crit: 0.25, critx: 1 }], ['The Ark', { targets: 6, rate: 1.4 }]] },
  { id: 'hawk', name: 'Captain Hawk', icon: '🚁', title: 'Death from just above', look: 'heli', fit: 0, cost: 1400, level: 7,
    desc: 'A helicopter that hunts across the whole map. Fires a rocket salvo at what is under it, then brings the cavalry.',
    passive: 'Flies anywhere, chasing what its targeting picks.', lv20: 'Angel of Death: +8 damage, double to big zombies and bosses.',
    base: { dmg: 2, rate: 3.5, range: 0.32, targets: 2 }, per: { dmg: 0.15, rate: 0.05 },
    abilities: [
      { name: 'Rocket Run', icon: '🚀', desc: 'A salvo of rockets on every zombie in range of the helicopter.', at: 3, cd: 22, fx: { type: 'nuke', dmg: 6, per: 2 } },
      { name: 'Air Cavalry', icon: '📣', desc: 'All your soldiers fire 50% faster for 8 seconds.', at: 10, cd: 50, fx: { type: 'rally', dur: 8 } },
    ], majors: [['Searchlight', { detect: true }], ['Rocket Pods', { splash: 0.05, blast: true }], ['Gunship', { rate: 1.5, dmg: 2 }], ['Angel of Death', { dmg: 8, bossDmg: 2 }]] },
  { id: 'ace', name: 'Ace McCloud', icon: '✈️', title: 'Never met a road he could not strafe', look: 'plane', fit: 0, cost: 1300, level: 8,
    desc: 'A plane that flies the route you choose. Opens up with everything on a strafing run, then carpet-bombs the busiest road.',
    passive: 'Strafes whatever it flies over; pick its route in its panel.', lv20: 'Flying Fortress: +10 damage and 4 more pierce.',
    base: { dmg: 3, rate: 2.4, range: 0.26, targets: 3 }, per: { dmg: 0.2, rate: 0.03 },
    abilities: [
      { name: 'Strafing Run', icon: '🔫', desc: 'Fires three times as fast for 4 seconds.', at: 3, cd: 20, fx: { type: 'frenzy', mult: 3, dur: 4 } },
      { name: 'Carpet Bomb', icon: '💣', desc: 'A line of bombs down the busiest road.', at: 10, cd: 50, fx: { type: 'strike', dmg: 10, per: 4 } },
    ], majors: [['Tracers', { detect: true }], ['Bomb Bay', { splash: 0.05, blast: true }], ['Jet Engine', { rate: 1.5 }], ['Flying Fortress', { dmg: 10, targets: 4 }]] },
];
export const heroDef = (id: HeroId) => HEROES.find((h) => h.id === id) ?? HEROES[0];
export const HERO_MAX = 20;
export const MAJOR_LEVELS = [5, 10, 15, 20];
/** Hero XP needed for a level (owner 2026-11-29: somewhat slower than it was, 16 → 24). */
export const heroXpFor = (lv: number) => 24 * (lv - 1) * (lv - 1);
export const heroLevelOf = (xp: number) => { let lv = 1; while (lv < HERO_MAX && xp >= heroXpFor(lv + 1)) lv++; return lv; };
/** Hero XP for a kill at wave n, and for clearing wave n. */
export const heroKillXp = (n: number) => 1 + Math.floor(n / 10);
export const heroWaveXp = (n: number) => 5 * n;
export const SOULS_PER = 8;
/** The costume tiers a hero wears at a level: it starts one step up from a plain soldier and takes the next step of
 * its costume at each major level (5, 10, 15, 20). */
export function heroTiers(id: HeroId, lv: number): [number, number, number] {
  const t: [number, number, number] = [0, 0, 0];
  t[heroDef(id).fit] = 1 + MAJOR_LEVELS.filter((m) => lv >= m).length;
  return t;
}

const S = (p: Partial<Stats>): Stats => ({ dmg: 0, rate: 0, range: 0.4, targets: 1, crit: 0, critx: 2, splash: 0, slow: 0, stun: 0, burn: 0, knock: 0, mark: 0, ap: false, execute: 0, bossDmg: 1, detect: false, blast: false, aura: null, ...p });
/** Add a major upgrade to a hero's stats. */
function addMods(s: Stats, m: Mods) {
  s.dmg = (s.dmg + (m.dmg ?? 0)) * (m.dmgMul ?? 1); s.rate *= m.rate ?? 1; s.range += m.range ?? 0; s.targets += m.targets ?? 0; s.crit += m.crit ?? 0; s.critx += m.critx ?? 0; s.splash += m.splash ?? 0;
  s.slow = Math.max(s.slow, m.slow ?? 0); s.stun = Math.max(s.stun, m.stun ?? 0); s.burn = Math.max(s.burn, m.burn ?? 0); s.knock = Math.max(s.knock, m.knock ?? 0); s.mark = Math.max(s.mark, m.mark ?? 0);
  s.execute = Math.max(s.execute, m.execute ?? 0); s.bossDmg = Math.max(s.bossDmg, m.bossDmg ?? 1); if (m.ap) s.ap = true; if (m.detect) s.detect = true; if (m.blast) s.blast = true;
  if (m.bounty) s.bounty = Math.max(s.bounty ?? 0, m.bounty); if (m.income) s.income = (s.income ?? 0) + m.income;
  if (m.aura) s.aura = { rate: Math.max(s.aura?.rate ?? 1, m.aura.rate ?? 1), range: Math.max(s.aura?.range ?? 0, m.aura.range ?? 0), dmg: Math.max(s.aura?.dmg ?? 0, m.aura.dmg ?? 0), detect: !!(s.aura?.detect || m.aura.detect) };
}
/** A hero's stats at a level (and, for Father Mercy, on a path; Hell's souls bonus is added by the run). */
/** How many times harder a level-20 hero hits than its levels and major upgrades alone would give. */
export const HERO_POWER = 4;
export function heroStats(id: HeroId, lv: number, path?: HeroPath): Stats {
  const d = heroDef(id);
  let s: Stats;
  switch (id) {
    case 'kane': s = S({ dmg: 1 + lv * 0.3, rate: 0.7 + lv * 0.02, range: 0.5, splash: 0.06 + lv * 0.002, blast: true, aura: { rate: 1, range: 0, dmg: 1 + Math.floor(lv / 6) } }); break;
    case 'chad': s = S({ range: 0.45 }); break;
    case 'ghost': s = S({ dmg: 3 + lv * 0.8, rate: 0.5 + lv * 0.02, range: 1, crit: 0.15 + lv * 0.01, critx: 2.5, ap: true, detect: true, bossDmg: 1.3 + lv * 0.03 }); break;
    case 'mercy': s = S({ dmg: 1 + lv * 0.1, rate: 1.2 + lv * 0.02, range: 0.45, targets: 3 + Math.floor(lv / 5), slow: path === 'heaven' ? 0.15 + lv * 0.005 : 0, burn: path === 'hell' ? 0.5 + lv * 0.2 : 0 }); break;
    default: {
      const b = d.base ?? {}, p = d.per ?? {};
      s = S({ ...b, aura: b.aura ? { ...b.aura } : null });
      s.dmg += (p.dmg ?? 0) * lv; s.rate += (p.rate ?? 0) * lv; s.range += (p.range ?? 0) * lv; s.burn += (p.burn ?? 0) * lv;
      if (p.income) s.income = (s.income ?? 0) + p.income * lv;
      if (p.aura && s.aura) s.aura.rate += p.aura * lv;
    }
  }
  MAJOR_LEVELS.forEach((m, i) => { if (lv >= m) addMods(s, d.majors[i][1]); });
  // a hero keeps up with fully upgraded soldiers (owner 2026-12-01): its damage and fire grow by up to HERO_POWER× by
  // level 20, slowly at first and fastest at the end
  const power = 1 + (HERO_POWER - 1) * ((Math.max(1, lv) - 1) / (HERO_MAX - 1)) ** 1.5;
  s.dmg *= power; s.burn *= power;
  s.range = Math.min(id === 'ghost' ? 1 : 0.95, s.range); s.crit = Math.min(0.9, s.crit);
  return s;
}
/** What a hero gets at every level from 2 to 20, for its page: abilities, major upgrades, and the steady growth. */
export function heroTrack(id: HeroId): { lv: number; icon: string; text: string; major: boolean }[] {
  const d = heroDef(id), p = d.per, out: { lv: number; icon: string; text: string; major: boolean }[] = [];
  const grow: string[] = [];
  if (p?.dmg) grow.push(`+${p.dmg} damage`); if (p?.rate) grow.push(`+${p.rate} attacks a second`); if (p?.burn) grow.push(`fire +${p.burn} a second`); if (p?.income) grow.push(`+$${p.income} a wave`); if (p?.aura) grow.push(`soldiers in range +${Math.round(p.aura * 100)}% fire rate`);
  const minor = grow.length ? `Stronger: ${grow.join(', ')}.` : id === 'chad' ? 'Interest: +0.2% of your cash, and a higher cap.' : 'Stronger: more damage and a faster attack.';
  for (let lv = 2; lv <= HERO_MAX; lv++) {
    const ab = d.abilities.find((a) => a.at === lv), mi = MAJOR_LEVELS.indexOf(lv);
    if (ab) out.push({ lv, icon: ab.icon, text: `New ability, ${ab.name}: ${ab.desc}`, major: false });
    if (mi >= 0) out.push({ lv, icon: mi === 3 ? '👑' : '⭐', text: `Major upgrade, ${d.majors[mi][0]}: ${describe(d.majors[mi][1])}. A new look.${mi === 3 && d.lv20 ? ` ${d.lv20}` : ''}`, major: true });
    if (!ab && mi < 0) out.push({ lv, icon: '▲', text: minor, major: false });
  }
  return out;
}
/** Is ability k open at this level (Father Mercy also needs a path)? */
export const abilityOpen = (id: HeroId, lv: number, k: 0 | 1, path?: HeroPath) => lv >= heroDef(id).abilities[k].at && (id !== 'mercy' || !!path);
/** The ability's name as the player sees it (Father Mercy's depend on his path; Chad's second changes at level 20). */
export function abilityName(id: HeroId, k: 0 | 1, lv: number, path?: HeroPath) {
  if (id === 'mercy') return path === 'hell' ? (k ? 'Hellfire' : 'Damnation') : path === 'heaven' ? (k ? 'Sanctuary' : 'Rapture') : heroDef(id).abilities[k].name;
  if (id === 'chad' && k === 1 && lv >= HERO_MAX) return 'Hostile Takeover';
  return heroDef(id).abilities[k].name;
}
export function abilityIcon(id: HeroId, k: 0 | 1, path?: HeroPath) {
  if (id === 'mercy') return path === 'hell' ? (k ? '🔥' : '🕳️') : (k ? '⛪' : '🕊️');
  return heroDef(id).abilities[k].icon;
}
