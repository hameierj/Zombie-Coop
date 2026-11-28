// Wave survival: the co-op game's core loop. Zombies come in numbered waves with a break between them; the wave number
// sets how tough they are (the player no longer turns zombie dials). Every 10th wave ends with a boss: the boss of the next
// horde you haven't beaten (its battleground and style too), and beating it unlocks what that horde always did (a
// recruit, a colour, a tree region). A boss that reaches the base comes back on the next boss wave. Zombies that reach the barricade damage the shared base; when its HP runs out the run is over.
import * as M from './model.ts';
import type { HordeKind, SquadEntry, ZombieId } from './model.ts';
import type { Fx } from './tree.ts';

export const BOSS_EVERY = 10;
export const BASE_HP = 100;
/** Base damage when a zombie reaches the barricade: by variety (normal, Feral, Alpha); specials ×1.5; a boss a lot. */
export const LEAK_DMG = [2, 4, 8] as const;
export const BOSS_LEAK = 35;
/** HP repaired for every wave cleared; a boss wave repairs the base fully. */
export const REPAIR_PER_WAVE = 6;
/** With War Drums the next wave starts by itself after this many seconds; without it the player starts each wave. */
export const DRUMS_BREAK_SEC = 8;
/** Every run starts with this much Green DNA, so there's a first upgrade to buy before wave 1. */
export const START_DNA = 60;
/** Kills in a wave pay this many times a stream kill (waves are short and come with breaks, the stream never stopped). */
export const WAVE_DNA = 0.4;

/** The effective zombie tier of a wave: up to wave 50, boss wave 10k sits at Horde k's tier, so the first recruits,
 * colours and regions arrive at the same toughness as in the idle game; between bosses the tier climbs evenly. From
 * wave 50 it climbs TAIL_SLOPE tiers a wave, a bit faster than a squad can grow, so every run ends somewhere. */
const ANCHORS = [0, 15, 30, 58, 84, 106];
const TAIL_SLOPE = 2.4;
export function waveTier(w: number) {
  const x = Math.max(0, w) / BOSS_EVERY, i = Math.floor(x), last = ANCHORS.length - 1;
  if (i >= last) return Math.round(ANCHORS[last] + (w - last * BOSS_EVERY) * TAIL_SLOPE);
  return Math.max(1, Math.round(ANCHORS[i] + (ANCHORS[i + 1] - ANCHORS[i]) * (x - i)));
}
export const isBossWave = (w: number) => w > 0 && w % BOSS_EVERY === 0;

/** Every 5th wave (between bosses) has a twist, taken from the horde styles in turn. */
const TWISTS: HordeKind[] = ['stampede', 'armoured', 'swarm', 'fog', 'hospital', 'waves'];

/** How each twist reads in wave survival (the horde descriptions quote horde sizes). */
export const KIND_TEXT: Record<HordeKind, { name: string; desc: string }> = {
  classic: { name: 'March', desc: 'A steady march.' },
  stampede: { name: 'Stampede', desc: 'Everything charges in at 1.6× speed.' },
  armoured: { name: 'Armoured Column', desc: 'Fewer zombies, all armoured: slow and very tough.' },
  swarm: { name: 'Swarm', desc: 'Twice as many weak zombies, pouring in.' },
  waves: { name: 'Three Bursts', desc: 'Three bursts with a breather between them.' },
  fog: { name: 'Fog March', desc: 'Hidden in fog (and impossible to shoot) until halfway down the road.' },
  hospital: { name: 'Field Hospital', desc: 'Medics march with them and heal them.' },
};
export interface WaveSpec {
  n: number; tier: number; kind: HordeKind; count: number; perSec: number;
  /** Zombie types in the wave (each colour's first form). */
  mix: ZombieId[];
  /** Boss waves: the horde this boss stands for: the next one you haven't beaten (a boss that got away comes back). */
  horde?: number;
}
/** What wave `n` brings. `hordes` = bosses beaten this run (it decides which colours are out). */
export function waveSpec(n: number, hordes: number): WaveSpec {
  const tier = waveTier(n);
  const boss = isBossWave(n);
  const k = hordes + 1;
  const kind: HordeKind = boss ? M.hordeDef(k).kind : n % 5 === 0 ? TWISTS[(Math.floor(n / 10)) % TWISTS.length] : 'classic';
  const kd = M.HORDE_KINDS[kind];
  // the colours you've earned, plus (on a boss wave) the colour that boss brings, as a preview
  const mix = M.STRAINS.filter((s) => M.stageOf(s.id) === 0 && (!M.COLOUR_HORDE[s.id] || M.COLOUR_HORDE[s.id]! <= hordes || (boss && M.COLOUR_HORDE[s.id] === k))).map((s) => s.id);
  const base = Math.min(90, 8 + 1.5 * n) * (boss ? 1.2 : 1);
  const count = Math.max(4, Math.round(base * kd.count / 60));
  // a twist changes how a wave plays, not how long it takes to arrive: its zombies spawn over the same time as a plain wave's
  const perSec = Math.min(4.5, 1 + 0.04 * n) * count / Math.max(4, Math.round(base));
  return { n, tier, kind, count, perSec, mix, horde: boss ? k : undefined };
}
/** The boss of a boss wave: the toughest type in its mix, at the wave's tier. */
export const waveBoss = (spec: WaveSpec): ZombieId => spec.mix.reduce((a, b) => (M.strainById(b).hp > M.strainById(a).hp ? b : a));

/** Can the squad clear this wave without the base taking real damage? Like hordeOdds: the work of killing everything
 * against the time it takes the wave to arrive and walk in. ≥ 1: comfortably; below, zombies start getting through. */
export function waveOdds(squad: SquadEntry[], fx: Fx, spec: WaveSpec) {
  const kd = M.HORDE_KINDS[spec.kind];
  let secPerZombie = 0;
  for (const s of spec.mix) secPerZombie += Math.exp(Math.min(60, M.lnZombieHp(s, M.hordeDial(s, spec.tier), 0) - M.lnSquadDps(squad, fx, s))) / spec.mix.length;
  secPerZombie *= M.varietyAvg(spec.tier);
  let work = spec.count * kd.hp * kd.diff * secPerZombie;
  let time = spec.count / spec.perSec + (kd.waves ? (kd.waves - 1) * (kd.gap ?? 0) : 0) + M.CONFIG.walkSec * 0.5;
  if (spec.horde) {
    const bd = M.BOSSES[M.hordeDef(spec.horde).boss], b = waveBoss(spec);
    work += M.CONFIG.bossHpMult * bd.hp * Math.exp(Math.min(60, M.lnZombieHp(b, M.hordeDial(b, spec.tier), 0) - M.lnSquadDps(squad, fx, b))) + bd.work * secPerZombie;
    time = spec.count / spec.perSec + M.CONFIG.walkSec / (M.CONFIG.bossSpeed * bd.speed);
  }
  return time / work;
}
/** What one kill in this wave pays, as a multiple of a stream kill. Each colour pays as if the whole wave were its own
 * (in the idle game every colour had a stream of its own), and a twist's weaker zombies pay less. */
export const killDna = (spec: WaveSpec) => WAVE_DNA * spec.mix.length * M.HORDE_KINDS[spec.kind].hp;
/** DNA (ln) a wave pays if everything in it is killed, per colour, before combo. */
export function waveDna(spec: WaveSpec, fx: Fx, payColour: (z: ZombieId) => M.StrainId): Record<M.StrainId, number> {
  const kd = M.HORDE_KINDS[spec.kind];
  const out = Object.fromEntries(M.COLOURS.map((c) => [c, -Infinity])) as Record<M.StrainId, number>;
  for (const s of spec.mix) {
    const c = payColour(s);
    out[c] = M.logAdd(out[c], Math.log(spec.count / spec.mix.length * killDna(spec) * M.varietyAvg(spec.tier)) + M.lnDnaPerKill(s, M.hordeDial(s, spec.tier), fx));
  }
  return out;
}
