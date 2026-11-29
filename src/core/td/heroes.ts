// Heroes: one per player, placed on a rooftop slot like a soldier, levelling 1 → 20 during the game from every kill and
// every wave cleared. Each has two abilities (buttons with cooldowns) that open at set levels; level 20 powers one up.
// Rules only (no rendering): the scene carries out the abilities, the run keeps levels, cooldowns and souls.
import type { ClassId } from '../model.ts';
import type { Stats } from './rules.ts';

export type HeroId = 'chad' | 'kane' | 'ghost' | 'mercy';
export type HeroPath = 'heaven' | 'hell';
export interface Ability { name: string; icon: string; desc: string; at: number; cd: number }
export interface HeroDef {
  id: HeroId; name: string; icon: string; title: string;
  /** Which soldier sprite (and gun) the hero is drawn with. */
  look: ClassId; cost: number;
  /** Account level that unlocks the hero. */
  level: number;
  desc: string; passive: string; lv20: string;
  abilities: [Ability, Ability];
}
export const HEROES: HeroDef[] = [
  { id: 'kane', name: 'General Kane', icon: '🎖️', title: 'RPG and command aura', look: 'grenade', cost: 650, level: 1,
    desc: 'Fires an RPG that blasts a group of zombies. Soldiers next to him do extra damage.',
    passive: 'Command aura: soldiers near him do +1 damage, and more as he levels. His RPG is explosive.',
    lv20: 'Airstrike does double damage.',
    abilities: [
      { name: 'Rally', icon: '📣', desc: 'All your soldiers fire 50% faster for 8 seconds.', at: 3, cd: 35 },
      { name: 'Airstrike', icon: '✈️', desc: 'A carpet of explosions down the busiest lane.', at: 10, cd: 50 },
    ] },
  { id: 'chad', name: 'Chad from Finance', icon: '💼', title: "Doesn't shoot. Makes money.", look: 'pistol', cost: 550, level: 1,
    desc: "Never fires a shot. Sits at his laptop and makes your money work: interest on your cash after every wave.",
    passive: 'Interest: after every wave you get 3% of your cash (+0.2% a level), up to $150 + $60 a level.',
    lv20: 'Depreciation becomes Hostile Takeover: every kill pays double while it runs.',
    abilities: [
      { name: 'Paperwork Avalanche', icon: '📑', desc: 'Buries the zombies near the barricade in paperwork: stunned for 2 seconds.', at: 3, cd: 25 },
      { name: 'Depreciation', icon: '📉', desc: 'For 6 seconds, zombies in his range lose 8% of their health a second (bosses 1.5%) and their armour.', at: 10, cd: 45 },
    ] },
  { id: 'ghost', name: 'Ghost', icon: '🎯', title: 'Sniper hero, built for bosses', look: 'sniper', cost: 800, level: 4,
    desc: 'Covers the whole road with huge single shots that ignore armour and hit bosses extra hard.',
    passive: 'Boss hunter: more damage to bosses every level.',
    lv20: 'Overwatch lasts 12 seconds.',
    abilities: [
      { name: 'Mark for Death', icon: '☠️', desc: 'The toughest zombie (a boss first) takes triple damage from everyone for 10 seconds.', at: 3, cd: 20 },
      { name: 'Overwatch', icon: '🔭', desc: 'For 8 seconds Ghost fires three times as fast and every hit on a normal zombie is a kill.', at: 10, cd: 40 },
    ] },
  { id: 'mercy', name: 'Father Mercy', icon: '✝️', title: 'Collects souls. Heaven or Hell.', look: 'tesla', cost: 700, level: 7,
    desc: 'Holy light that jumps between zombies. Collects the souls of zombies that die near him. At level 3, choose Heaven or Hell.',
    passive: 'Heaven: every 8 souls restore 1 life. Hell: every 8 souls add 2% damage (up to +40%).',
    lv20: 'Heaven: Sanctuary also restores 10 lives. Hell: Hellfire burns twice as hot.',
    abilities: [
      { name: 'Rapture / Damnation', icon: '🕊️', desc: 'Heaven: lifts the weakest zombies off the road. Hell: opens a burning pit under the front of the horde.', at: 5, cd: 30 },
      { name: 'Sanctuary / Hellfire', icon: '🔥', desc: 'Heaven: slows every zombie by 50% for 5 seconds and restores 3 lives. Hell: sets every zombie on the road on fire.', at: 12, cd: 45 },
    ] },
];
export const heroDef = (id: HeroId) => HEROES.find((h) => h.id === id)!;
export const HERO_MAX = 20;
/** Hero XP needed for a level. */
export const heroXpFor = (lv: number) => 16 * (lv - 1) * (lv - 1);
export const heroLevelOf = (xp: number) => { let lv = 1; while (lv < HERO_MAX && xp >= heroXpFor(lv + 1)) lv++; return lv; };
/** Hero XP for a kill at wave n, and for clearing wave n. */
export const heroKillXp = (n: number) => 1 + Math.floor(n / 10);
export const heroWaveXp = (n: number) => 5 * n;
export const SOULS_PER = 8;

const S = (p: Partial<Stats>): Stats => ({ dmg: 0, rate: 0, range: 0.4, targets: 1, crit: 0, critx: 2, splash: 0, slow: 0, stun: 0, burn: 0, knock: 0, mark: 0, ap: false, execute: 0, bossDmg: 1, detect: false, blast: false, aura: null, ...p });
/** A hero's stats at a level (and, for Father Mercy, on a path; Hell's souls bonus is added by the scene). */
export function heroStats(id: HeroId, lv: number, path?: HeroPath): Stats {
  switch (id) {
    case 'kane': return S({ dmg: 1 + lv * 0.3, rate: 0.7 + lv * 0.02, range: 0.5, splash: 0.06 + lv * 0.002, blast: true, aura: { rate: 1, range: 0, dmg: 1 + Math.floor(lv / 6) } });
    case 'chad': return S({ range: 0.45 });
    case 'ghost': return S({ dmg: 3 + lv * 0.8, rate: 0.5 + lv * 0.02, range: 1, crit: 0.15 + lv * 0.01, critx: 2.5, ap: true, detect: true, bossDmg: 1.3 + lv * 0.03 });
    case 'mercy': return S({ dmg: 1 + lv * 0.1, rate: 1.2 + lv * 0.02, range: 0.45, targets: 3 + Math.floor(lv / 5), slow: path === 'heaven' ? 0.15 + lv * 0.005 : 0, burn: path === 'hell' ? 0.5 + lv * 0.2 : 0 });
  }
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
