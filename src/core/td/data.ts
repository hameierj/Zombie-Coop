// Tower defense rules: zombie types with set health, difficulties, soldiers and their three upgrade paths.
// Everything here is plain data (no rendering), so the co-op host can run the same rules later. See docs/td-design.md.
import type { ClassId, ZombieId } from '../model.ts';
import { UNITS as U } from './units/index.ts';

// ---------- zombies ----------
// Zombies peel down: every point of damage knocks one level off. Greens are the basic levels (1–5 hits, the higher
// ones faster). Coloured zombies are a shell with a trait; when the shell breaks they split into the zombies under it.
// Big zombies (Brute, Juggernaut, Abomination) have a large pool of hits and burst into several of the tier below.
// Any zombie can also be stealthy (only soldiers with detection can target it) or regrowing (heals a level when left
// alone). Damage is in levels ("hits"); cash is $1 for every level knocked off; a zombie that gets through costs as
// many lives as it has hits left (its children included).
export interface ZChild { k: string; lvl?: number; n: number }
export interface ZType {
  id: string; name: string; look: ZombieId;
  /** Hits in this zombie's own shell (greens: its level). */
  hp: number;
  /** Walking speed (1 = a level-1 green). Greens use GREEN_SPEED by their current level. */
  speed: number;
  from: number;
  tint: number;
  scale?: number;
  children?: ZChild[];
  /** Only armour-piercing or explosive hits break it. */
  armour?: boolean;
  /** Burn, slows, stuns, knockback and marks do nothing. */
  immune?: boolean;
  /** Explosions do nothing. */
  blastProof?: boolean;
  /** Slows and freezing do nothing. */
  frostProof?: boolean;
  /** A big zombie: a large pool of hits; boss damage bonuses count; can't be knocked back or executed. */
  big?: boolean;
  /** One line for the zombie guide. */
  desc: string;
}
export const GREEN_SPEED = [1, 1, 1.25, 1.5, 1.85, 2.2];
export const GREEN_TINT = [0, 0xb8f0b0, 0x7ce07c, 0x3cb84a, 0x2a8a5a, 0x1e6a3a];
export const ZTYPES: ZType[] = [
  { id: 'green', name: 'Green', look: 'shambler', hp: 1, speed: 1, from: 1, tint: 0x7ce07c, desc: 'The basic zombie, levels 1–5: each hit knocks a level off, and the higher levels walk faster.' },
  { id: 'yellow', name: 'Yellow', look: 'runner', hp: 1, speed: 3, from: 9, tint: 0xffe04a, children: [{ k: 'green', lvl: 4, n: 1 }], desc: 'Very fast. Breaks into a level-4 green.' },
  { id: 'burrower', name: 'Burrower', look: 'shambler', hp: 2, speed: 1.3, from: 13, tint: 0xb08850, children: [{ k: 'green', lvl: 3, n: 1 }], desc: 'Digs under the road and comes up further along: nothing can hit it while it is underground. 2 hits, then a level-3 green.' },
  { id: 'red', name: 'Red', look: 'bouncer', hp: 1, speed: 1, from: 16, tint: 0xff6a5a, armour: true, children: [{ k: 'green', lvl: 4, n: 2 }], desc: 'Armoured: only armour-piercing or explosive hits break it. Breaks into 2 level-4 greens.' },
  { id: 'black', name: 'Black', look: 'sewer', hp: 1, speed: 1.6, from: 19, tint: 0x6a6a72, blastProof: true, children: [{ k: 'green', lvl: 5, n: 2 }], desc: 'Explosions do nothing to it. Breaks into 2 level-5 greens.' },
  { id: 'white', name: 'White', look: 'chef', hp: 1, speed: 1.8, from: 21, tint: 0xf0f4ff, frostProof: true, children: [{ k: 'green', lvl: 5, n: 2 }], desc: 'Slows and freezing do nothing to it. Breaks into 2 level-5 greens.' },
  { id: 'purple', name: 'Purple', look: 'plague', hp: 1, speed: 1.7, from: 23, tint: 0xc07aff, immune: true, children: [{ k: 'green', lvl: 5, n: 2 }], desc: 'Burn, slows, stuns, knockback and marks do nothing to it. Breaks into 2 level-5 greens.' },
  { id: 'grey', name: 'Grey', look: 'butcher', hp: 1, speed: 1.6, from: 27, tint: 0xa8a8b0, blastProof: true, frostProof: true, children: [{ k: 'black', n: 1 }, { k: 'white', n: 1 }], desc: 'Immune to explosions and slows. Breaks into a black and a white.' },
  { id: 'bloater', name: 'Bloater', look: 'bloater', hp: 10, speed: 2, from: 31, tint: 0xd8c890, children: [{ k: 'grey', n: 2 }], desc: 'A 10-hit shell. Bursts into 2 greys.' },
  { id: 'brute', name: 'Brute', look: 'brute', hp: 200, speed: 0.7, from: 42, tint: 0x9ab0ff, scale: 1.7, big: true, children: [{ k: 'bloater', n: 4 }], desc: 'Big zombie: 200 hits. Bursts into 4 Bloaters.' },
  { id: 'juggernaut', name: 'Juggernaut', look: 'juggernaut', hp: 700, speed: 0.4, from: 62, tint: 0xff9a7a, scale: 2, big: true, children: [{ k: 'brute', n: 4 }], desc: 'Big zombie: 700 hits. Bursts into 4 Brutes.' },
  { id: 'abomination', name: 'Abomination', look: 'abomination', hp: 4000, speed: 0.25, from: 85, tint: 0xb8ff7a, scale: 2.4, big: true, children: [{ k: 'juggernaut', n: 4 }], desc: 'Big zombie: 4,000 hits. Bursts into 4 Juggernauts.' },
];
export const ztype = (id: string) => ZTYPES.find((z) => z.id === id) ?? ZTYPES[0];
/** Total hits in a zombie (its shell plus everything inside it): what it pays and what it costs if it gets through. */
export function rbe(id: string, lvl = 1, hpMult = 1): number {
  const z = ztype(id);
  if (id === 'green') return lvl;
  return Math.round(z.hp * (z.big || id === 'bloater' ? hpMult : 1)) + (z.children ?? []).reduce((a, c) => a + c.n * rbe(c.k, c.lvl ?? 1, hpMult), 0);
}
/** Stealth from wave 18, regrowing from wave 15: chances rise with the wave. */
export const CAMO = { from: 18, chance: 0.08 }, REGROW = { from: 15, chance: 0.1 };

// ---------- maps ----------
/** A map is one of the battlegrounds; Tour moves to the next boss's battleground after every boss (the default). */
export type MapId = string;
export const MAPS: { id: MapId; name: string; desc: string; color: string; blurb: string; tags: string[]; mazeTags?: string[] }[] = [
  { id: "acres", name: "Sunny Acres", desc: "One long road with two big loops: the first map", blurb: "Wide open farmland with no obstacles. The road crosses itself twice, so a soldier by a crossing covers a lot of road.", color: "#6fbf4a", tags: ["✨ New", "Start here", "Two big loops", "No obstacles"], mazeTags: ["✨ New", "Start here", "Two big loops", "No obstacles"] },
  { id: "junction", name: "Hollow Hill Junction", desc: "Twin drawbridges, a tunnel under the hill and a train line", blurb: "The drawbridges take turns: watch which one is down. Zombies vanish into the hill, and the 22-second train flattens whatever is on the tracks.", color: "#7a9a4a", tags: ["✨ New", "Drawbridges switch", "Tunnel", "Train", "High ground"], mazeTags: ["✨ New", "Drawbridges switch", "Tunnel", "Train", "High ground"] },
  { id: 'tour', mazeTags: ['A different look every 10 waves', 'Loops back on itself'], name: 'City Tour', desc: 'A new battleground after every boss', color: '#ffd34d', tags: ['Changes every 10 waves', 'All 7 battlegrounds'],
    blurb: 'Hold one rooftop while the fight drags you across the whole city. Every boss you beat moves the battle to a new part of town, so you see every battleground in one game.' },
  { id: 'street', mazeTags: ['Long zig-zag', 'Beginner'], name: 'Main Street', desc: 'Dusk on the high street', color: '#8f96b4', tags: ['Classic', 'Dusk'],
    blurb: 'Shop fronts, a bus stop and abandoned cars under a purple dusk sky. The place it all started: a long straight road and nowhere to hide.' },
  { id: 'chem', mazeTags: ['Spiral into the plant', 'Intermediate'], name: 'Chem Works', desc: 'Toxic puddles everywhere', color: '#7ddc5a', tags: ['Industrial', 'Toxic green'],
    blurb: 'A chemical plant leaking glowing green sludge across the road. Spitters and Bloaters feel right at home here.' },
  { id: 'swamp', mazeTags: ['Winding bayou road', 'Beginner'], name: 'The Swamp', desc: 'Mud and murk', color: '#8fa088', tags: ['Bayou', 'Foggy'],
    blurb: 'A flooded backroad through the bayou: mud, reeds and murky water. The dead come up out of the muck one slow step at a time.' },
  { id: 'badlands', mazeTags: ['Switchbacks', 'Intermediate'], name: 'Badlands Quarry', desc: 'Sand and stone', color: '#d8b080', tags: ['Desert', 'Heat haze'],
    blurb: 'A sun-baked quarry road between stone cliffs, dust everywhere. Brutes and Runners pour out of the dig sites.' },
  { id: 'hive', mazeTags: ['The road crosses itself', 'Advanced'], name: 'The Hive', desc: 'Purple goo', color: '#b77bff', tags: ['Infested', 'Purple goo'],
    blurb: 'The streets where the infection nests, coated in pulsing purple goo. If anything is breeding them, it\'s here.' },
  { id: 'neon', mazeTags: ['City blocks', 'Intermediate'], name: 'Neon District', desc: 'Signs that never sleep', color: '#ff7ae0', tags: ['Nightlife', 'Neon'],
    blurb: 'The nightclub strip, still lit up after the end of the world. The music never stopped, and neither did the crowd.' },
  { id: "cemetery", name: "Cemetery Lawn", desc: "Rows of graves and a road that crosses itself", color: "#8fb07a", tags: ["Crosses itself twice", "Graves you can't build on"], mazeTags: ["Crosses itself twice", "Graves you can't build on"],
    blurb: "A slow walk round the old cemetery: the road loops back over itself twice, so a well-placed soldier gets two shots at everything." },
  { id: "oak", name: "Old Oak", desc: "A road spiralling round a giant stump", color: "#7aa860", tags: ["Spiral", "Crossings"], mazeTags: ["Spiral", "Crossings"],
    blurb: "The forest road winds round the stump of an enormous oak and doubles back across itself on the way out." },
  { id: "corn", name: "Corn Maze", desc: "Back and forth through the corn", color: "#c8b050", tags: ["Longest road", "Tight rows"], mazeTags: ["Longest road", "Tight rows"],
    blurb: "Eight long rows through the cornfield, back and forth. The longest road there is: lots of time to shoot." },
  { id: "beach", name: "Dead Man's Beach", desc: "A sandy road beside the sea", color: "#e0c890", tags: ["Sea on one side", "Winding"], mazeTags: ["Sea on one side", "Winding"],
    blurb: "The coast road snakes between the dunes; the sea along one side is no place to stand." },
  { id: "ring", name: "Ring Road", desc: "Round the fountain and away", color: "#9aa4b2", tags: ["A full loop", "Fountain in the middle"], mazeTags: ["A full loop", "Fountain in the middle"],
    blurb: "The road comes in, goes all the way round the town fountain and out the other side." },
  { id: "crevasse", name: "Frozen Crevasse", desc: "Ice, snow and open water", color: "#9ad0f0", tags: ["Icy pools", "Sweeping curves"], mazeTags: ["Icy pools", "Sweeping curves"],
    blurb: "A frozen pass with sweeping curves and patches of open water nobody can stand on." },
  { id: "carnival", name: "Carnival Row", desc: "Two parallel roads past the tents", color: "#ff7ae0", tags: ["Two roads", "Split your squad"], mazeTags: ["Two roads", "Split your squad"],
    blurb: "Two separate roads run side by side the length of the fairground. Cover both or something gets through." },
  { id: "clock", name: "The Clockworks", desc: "A spiral into the gears", color: "#c09070", tags: ["Spiral to the centre", "Tight gaps"], mazeTags: ["Spiral to the centre", "Tight gaps"],
    blurb: "The road spirals in toward the great gear at the centre of the works; room to stand between the rings is tight." },
  { id: "moon", name: "Moon Base", desc: "Craters and low gravity", color: "#b8b8c8", tags: ["Craters", "Wide S-bend"], mazeTags: ["Craters", "Wide S-bend"],
    blurb: "The road across the dead base curves round craters too deep to build in." },
  { id: "manor", name: "Midnight Manor", desc: "Two staircases down to one door", color: "#b77bff", tags: ["Two roads merge", "Wall down the middle"], mazeTags: ["Two roads merge", "Wall down the middle"],
    blurb: "Two roads zig-zag down either side of the manor wall and meet at the front door." },
  { id: "crossroads", name: "Crossroads", desc: "Four roads meet in the middle", color: "#d8b080", tags: ["Four roads", "Base in the centre"], mazeTags: ["Four roads", "Base in the centre"],
    blurb: "Zombies come from all four directions to the barricade in the middle. Short roads, nowhere to hide." },
  { id: "xmarks", name: "X Marks the Spot", desc: "Two roads cross on a sandbar", color: "#e8c870", tags: ["Two crossing roads", "Short"], mazeTags: ["Two crossing roads", "Short"],
    blurb: "Two short roads cut across a sandbar and cross in the middle. Fast and dangerous." },
  { id: "hellmouth", name: "Hellmouth", desc: "A short road through the lava", color: "#ff6a3a", tags: ["Lava everywhere", "Short"], mazeTags: ["Lava everywhere", "Short"],
    blurb: "A short, twisting road through a field of lava: hardly any ground to stand on." },
  { id: "puddles", name: "Blood Puddles", desc: "Three roads, one door", color: "#c84a4a", tags: ["Three roads merge", "Short"], mazeTags: ["Three roads merge", "Short"],
    blurb: "Three roads run together just before the barricade: every soldier in the middle sees everything, if they last." },
  { id: "killing", name: "Killing Floor", desc: "Concrete pillars and a short run", color: "#8a96a6", tags: ["Short", "Pillars block building"], mazeTags: ["Short", "Pillars block building"],
    blurb: "The shortest road in the city, through a hall full of concrete pillars. Bring your best." },
  { id: 'rooftop', name: 'Rooftop Classic', desc: 'The original: hold the roof, one long street', color: '#9aa4b2', tags: ['Straight road', 'Rooftop slots', 'Changes every 10 waves'],
    blurb: 'Where it started: your squad on a rooftop over one long straight street, the battleground changing after every boss. The only map with rooftop slots and the Watch Tower.' },
  { id: 'scrapyard', mazeTags: ['Short and fast', 'Expert'], name: 'The Scrapyard', desc: 'Rust and wrecks', color: '#c09070', tags: ['Junkyard', 'Rust'],
    blurb: 'Rusted cars, tyre stacks and scrap metal piled high on both sides of the road. Loud, ugly and full of things that used to be people.' },
];

// ---------- modes ----------
/** A mode changes the rules of a difficulty. Each (map, difficulty, mode) win is its own medal and pays Bounty. */
export type ModeId = 'standard' | 'sidearms' | 'bunker' | 'heavy' | 'rush' | 'tech' | 'thick' | 'half' | 'mutations' | 'laststand' | 'sandbox';
export interface ModeDef {
  id: ModeId; name: string; icon: string; desc: string;
  /** Difficulty whose ladder it's on (sandbox: any). */
  diff: DiffId | 'any';
  /** Only these soldiers can be placed. */
  only?: ClassId[];
  hp?: number; cash?: number; startCash?: number; noIncome?: boolean; lives?: number; noSell?: boolean; noGadgets?: boolean; rush?: boolean; mutations?: boolean;
  /** Sandbox: no medals, XP or Bounty. */
  sandbox?: boolean;
  bounty: number;
}
export const MODES: ModeDef[] = [
  { id: 'standard', name: 'Standard', icon: '▶️', desc: 'The normal game.', diff: 'any', bounty: 0 },
  { id: 'sidearms', name: 'Sidearms Only', icon: '🔫', desc: 'Only Pistoleers, Hunters, Shotgunners and Riflemen.', diff: 'easy', only: ['pistol', 'bow', 'shotgun', 'rifle'], bounty: 20 },
  { id: 'bunker', name: 'Bunker Down', icon: '🧱', desc: 'Start with $20,000 each. No income at all: spend it wisely.', diff: 'easy', startCash: 20000, noIncome: true, bounty: 30 },
  { id: 'heavy', name: 'Heavy Weapons Only', icon: '💣', desc: 'Only Snipers, Grenadiers, Machine Gunners, Railgunners and Mortars.', diff: 'medium', only: ['sniper', 'grenade', 'mg', 'rail', 'mortar'], bounty: 35 },
  { id: 'rush', name: 'Rush Hour', icon: '⏱️', desc: 'No breaks: every wave rolls straight into the next.', diff: 'medium', rush: true, bounty: 45 },
  { id: 'tech', name: 'Tech Only', icon: '⚡', desc: 'Only Pyros, Drone Operators, Teslas and Railgunners.', diff: 'hard', only: ['flamer', 'drone', 'tesla', 'rail'], bounty: 50 },
  { id: 'thick', name: 'Thick Skulls', icon: '💀', desc: 'Every zombie has double health.', diff: 'hard', hp: 2, bounty: 55 },
  { id: 'half', name: 'Half Cash', icon: '💸', desc: 'Everything pays half.', diff: 'hard', cash: 0.5, bounty: 60 },
  { id: 'mutations', name: 'Mutations', icon: '🧬', desc: 'Remixed waves: armour, Ferals and Alphas everywhere.', diff: 'hard', mutations: true, bounty: 65 },
  { id: 'laststand', name: 'Last Stand', icon: '🩸', desc: '1 life. No selling. No second chances.', diff: 'hard', lives: 1, noSell: true, bounty: 90 },
  { id: 'sandbox', name: 'Sandbox', icon: '🧪', desc: 'Unlimited cash and lives to try any build. No medals.', diff: 'any', startCash: 1e9, lives: 99999, sandbox: true, bounty: 0 },
];
export const modeDef = (id: ModeId | undefined) => MODES.find((m) => m.id === (id ?? 'standard'))!;
/** Bounty for a Standard win on each difficulty (modes have their own). */
export const DIFF_BOUNTY: Record<DiffId, number> = { easy: 15, medium: 25, hard: 40, harder: 60, hardest: 80, insane: 120 };
/** The modes on a difficulty's ladder (Standard first). */
export const modesFor = (d: DiffId) => MODES.filter((m) => m.id === 'standard' || m.diff === d);

// ---------- difficulties ----------
export type DiffId = 'easy' | 'medium' | 'hard' | 'harder' | 'hardest' | 'insane';
export interface DiffDef { id: DiffId; name: string; waves: number; lives: number; price: number; hp: number; ready: boolean }
export const DIFFS: DiffDef[] = [
  { id: 'easy', name: 'Easy', waves: 40, lives: 200, price: 0.85, hp: 0.9, ready: true },
  { id: 'medium', name: 'Medium', waves: 60, lives: 150, price: 1, hp: 1, ready: true },
  { id: 'hard', name: 'Hard', waves: 80, lives: 100, price: 1.08, hp: 1.1, ready: true },
  { id: 'harder', name: 'Harder', waves: 100, lives: 75, price: 1.15, hp: 1.2, ready: true },
  { id: 'hardest', name: 'Hardest', waves: 120, lives: 50, price: 1.2, hp: 1.35, ready: true },
  { id: 'insane', name: 'Insane', waves: 120, lives: 1, price: 1.2, hp: 1.35, ready: true },
];
export const diffDef = (id: DiffId) => DIFFS.find((d) => d.id === id)!;
export const START_CASH = 650;
/** Cash for clearing wave n. */
export const waveBonus = (n: number) => 100 + n;
/** Selling refunds this share of everything spent on a soldier. */
export const SELL_BACK = 0.7;

// ---------- soldiers ----------
/** What an upgrade changes. Adds: dmg, range, targets, crit, splash. Multiplies: rate, dmgMul. Takes the max: slow, stun,
 * burn, knock, mark. Sets: ap, evo (the gun art and shot style of one of the two ultimate weapons). */
export interface Mods {
  dmg?: number; dmgMul?: number; rate?: number; range?: number; targets?: number; crit?: number; critx?: number;
  splash?: number; slow?: number; stun?: number; burn?: number; knock?: number; mark?: number; ap?: boolean; evo?: 0 | 1;
  /** Chance per hit to kill a zombie outright (never a boss); damage multiplier against bosses. Both take the max. */
  execute?: number; bossDmg?: number;
  /** Seconds a hit stops a boss for (takes the max). The boss then can't be stopped this way for BOSS_STUN_REST seconds. */
  bossStun?: number;
  /** Sees stealth zombies. Explosive (breaks armour; black zombies ignore it). */
  detect?: boolean; blast?: boolean;
  /** Boosts soldiers within AURA_SLOTS slots (this one included). */
  aura?: { rate?: number; range?: number; dmg?: number; detect?: boolean; dmgx?: number; crit?: number };
  /** Signature moves (the highest tier's wins). zone: something left on the road. burst: extra shots fired all at once
   * every few seconds. power: one much harder shot every few seconds. spin: fires up to this much faster the longer it
   * keeps firing. */
  zone?: ZoneDef; burst?: { every: number; shots: number }; power?: { every: number; mult: number }; spin?: number;
  /** Money: zombies it hits pay this much more per hit (takes the max); cash paid at the end of every wave (adds up);
   * a share of the owner's cash paid every wave, up to a cap (the best one counts). */
  bounty?: number; income?: number; interest?: { pct: number; cap: number };
  /** Knowledge perks only. vet: gets this much stronger (as a share; income in $) for every wave it has been on the
   * field, for up to `cap` waves. pzone: something it leaves where it's shooting, on top of any zone from its tiers. */
  vet?: { dmg?: number; rate?: number; range?: number; income?: number; cap: number }; pzone?: ZoneDef;
}
/** Something a soldier leaves on the road every `every` seconds, for `dur` seconds, `r` across (like splash).
 * fire burns (dps), frost slows, a trap or mine goes off under the zombies that step on it (`uses` times), gas slows and
 * chokes, a shock field stuns, a bomb is one blast, water (the Handyman's burst pipe) pushes zombies back at `push` times
 * their walking speed, up to `pushMax` of the road each, and slows when the spray freezes.
 * `aimed`: at a spot the player picks; otherwise where it's shooting. */
export type ZoneKind = 'fire' | 'frost' | 'trap' | 'mine' | 'gas' | 'shock' | 'bomb' | 'shredder' | 'water';
/** Flying units: they fight from where they are in the air, not from where they were placed. They fly to a station
 * (a road spot the player picks; `Placed.aim`) at `speed` map units a second; `orbit` > 0 circles it at that radius. */
export const FLYERS: Partial<Record<ClassId, { orbit: number; speed: number }>> = { heli: { orbit: 0, speed: 320 }, plane: { orbit: 210, speed: 430 } };
export interface ZoneDef { kind: ZoneKind; name: string; every: number; dur: number; r: number; dps?: number; dmg?: number; slow?: number; stun?: number; uses?: number; aimed?: boolean; push?: number; pushMax?: number }
/** How far from the soldier an aimed spot can be, as a multiple of its range (never less than MIN_AIM of the map). */
export const AIM_REACH = 1.6, MIN_AIM = 0.45;
/** After a boss stun (`Mods.bossStun`) wears off, the boss can't be stunned that way again for this long. */
export const BOSS_STUN_REST = 6;
export interface Tier { name: string; desc: string; cost: number; mods: Mods }
export interface Path { name: string; tiers: [Tier, Tier, Tier, Tier, Tier] }
export interface SoldierDef {
  cls: ClassId;
  /** Account level that unlocks it (progression arrives with XP; until then, level 1 soldiers are open). */
  level: number;
  cost: number; dmg: number; rate: number; range: number; targets: number; crit: number;
  splash?: number; knock?: number; ap?: boolean; burn?: number; blast?: boolean; detect?: boolean; income?: number; slow?: number; stun?: number;
  /** Never attacks: its marks and bounties apply to every zombie in its range instead. A boost it gives from the start. */
  passive?: boolean; aura?: { rate?: number; range?: number; dmg?: number; detect?: boolean; dmgx?: number; crit?: number };
  desc: string;
  /** Not playable yet (its paths come in a later update). */
  soon?: boolean;
  paths?: [Path, Path, Path];
}
/** Rooftop Classic: soldiers within this many slots of an aura soldier get its boost. On maze maps a boost reaches as
 * far as the soldier's own range, uncapped (owner 2026-11-29; cap removed 2026-12-05). */
export const AURA_SLOTS = 1.5;

export const SOLDIERS: SoldierDef[] = [
  // Pistoleer: cheap, short range, one hit per shot. Rapid = many weak shots; Heavy = few huge ones; Tactical = reach, stealth, crits.
  { cls: 'pistol', level: 1, cost: 200, dmg: 1, rate: 1.1, range: 0.36, targets: 2, crit: 0, desc: 'Cheap and quick: 1 hit a shot, pierces 2.',
    paths: U.pistol.paths },
  // Hunter: long range, arrows pierce a line. Blast bolts = explosive heavy bolts; Repeater = volleys; Trapper = stealth, bleeding, marks.
  { cls: 'bow', level: 1, cost: 320, dmg: 1, rate: 0.8, range: 0.68, targets: 4, crit: 0.1, desc: 'Long range; every arrow pierces 4.',
    paths: U.bow.paths },
  // Shotgunner: very short range, a spread that hits a crowd. Incendiary = burning shells; Full Auto = rate; Breacher = slugs and stuns.
  { cls: 'shotgun', level: 1, cost: 300, dmg: 2, rate: 0.9, range: 0.38, targets: 5, crit: 0, knock: 0.004, desc: 'Short range; every blast hits up to 5 zombies.',
    paths: U.shotgun.paths },
  // Rifleman (rework, owner 2026-12-05; docs: "Unit Rework: Rifleman"): the all-rounder, a basic army man. Firepower =
  // damage and range (SCAR at tier 3); Attack speed = fire rate and crits (M4 at tier 3, a machine gun at 5); Support = an
  // aura of damage, range, fire rate and crits for every soldier in its range (it keeps the M1).
  { cls: 'rifle', level: 1, cost: 400, dmg: 1, rate: 1.6, range: 0.5, targets: 2, crit: 0.05, desc: 'Steady medium-range fire.',
    paths: U.rifle.paths },
  // Sniper: the whole map in range, one target at a time. Anti-Materiel = huge hits; Marksman = fire rate; Overwatch = shrapnel, crits.
  { cls: 'sniper', level: 2, cost: 450, dmg: 2, rate: 0.45, range: 1, targets: 1, crit: 0.1, desc: 'Covers the whole map; 2 hits a shot.',
    paths: U.sniper.paths },
  // Pyro: short range, sets everything on fire (purple zombies don't burn). Napalm = spreading fire; Plasma = cutting beam; Firestarter = crowd control.
  { cls: 'flamer', level: 3, cost: 550, dmg: 1, rate: 2.5, range: 0.22, targets: 4, crit: 0, burn: 1, desc: 'Short range; burns 4 at a time (1 hit a second).',
    paths: U.flamer.paths },
  // Grenadier: explosions (break armour, but black zombies shrug them off). Thumper = bigger blasts; Auto Launcher = rate; Demolition = stuns and big zombies.
  { cls: 'grenade', level: 4, cost: 525, dmg: 2, rate: 0.8, range: 0.42, targets: 1, crit: 0, splash: 0.07, blast: true, desc: 'Explosions hit a crowd and break armour (not black zombies).',
    paths: U.grenade.paths },
  // Machine Gunner: a stream of bullets. Minigun = rate; Heavy MG = armour-piercing and explosive rounds; Suppression = slows, spotting.
  { cls: 'mg', level: 5, cost: 800, dmg: 1, rate: 5, range: 0.5, targets: 1, crit: 0, desc: 'A stream of bullets: 5 shots a second.',
    paths: U.mg.paths },
  // Drone Op: long reach. Kamikaze = explosive strikes; Laser = rapid gunship; Recon = stealth detection, EMP, boosts.
  { cls: 'drone', level: 6, cost: 900, dmg: 1, rate: 2.2, range: 0.62, targets: 2, crit: 0, desc: 'A drone that hits anything in a wide area.',
    paths: U.drone.paths },
  // Railgunner: expensive, pierces a whole line and breaks armour. Gauss = damage; Pulse = rate; Overcharge = stuns, slows, boosts.
  { cls: 'rail', level: 8, cost: 1500, dmg: 2, rate: 1.5, range: 0.55, targets: 6, crit: 0, ap: true, desc: 'Slugs pierce 6 and break armour.',
    paths: U.rail.paths },
  // Mortar: huge reach, explosive shells. Heavy Artillery = bigger shells; Rocket Barrage = rate and fire; Gas Shells = spotting and marks.
  { cls: 'mortar', level: 7, cost: 750, dmg: 3, rate: 0.6, range: 0.9, targets: 1, crit: 0, splash: 0.09, blast: true, desc: 'Explosive shells from far away; break armour (not black zombies).',
    paths: U.mortar.paths },
  // Tesla: lightning that chains between zombies. Storm Caller = more chains; Arc Lancer = big bolts; Power Grid = slows, stuns, boosts.
  { cls: 'tesla', level: 10, cost: 1000, dmg: 2, rate: 1.2, range: 0.4, targets: 4, crit: 0, desc: 'Lightning chains through 4 zombies.',
    paths: U.tesla.paths },
  // Farmer: melee. Reaper = huge sweeps; Machinery = a tractor that runs crowds over; Homestead = slows, sight and a little income.
  { cls: 'farmer', level: 1, cost: 250, dmg: 2, rate: 1, range: 0.16, targets: 3, crit: 0, knock: 0.004, desc: 'Melee: jabs everything within reach with a pitchfork. Cheap, and strong on a corner.',
    paths: U.farmer.paths },
  // Chemist: splashing flasks, all utility. Corrosion = zombies take more damage; Gel = slows and freezes; Alchemy = more cash.
  { cls: 'chemist', level: 2, cost: 450, dmg: 1, rate: 0.8, range: 0.38, targets: 1, crit: 0, splash: 0.06, desc: 'Throws flasks that splash a crowd. Its paths make zombies weaker, slower, or worth more cash.',
    paths: U.chemist.paths },
  // Banker: income, and it never fights. Savings = cash every wave; Interest = a share of what you hold; Loan Shark = zombies in its range pay more.
  // Banker: the economy unit. Its prices and payouts follow a well-known tower defense's farm economy (owner
  // 2026-12-01): a $1,250 unit paying $80 a wave, a production path (120 / 160 / 320 / 1,500 / 6,000 a wave), a bank
  // path ($230 a wave plus 15% interest up to a ceiling) and a market path (320 / 1,120 / 4,000 a wave, with bounties).
  { cls: 'banker', level: 3, cost: 1250, dmg: 0, rate: 1, range: 0.3, targets: 0, crit: 0, income: 80, passive: true, desc: "Pays you $80 at the end of every wave. Doesn't fight.",
    paths: U.banker.paths },
  // Comms Specialist: never fights; makes everyone in its range better. Recon = sight, range, marked zombies; Tempo = fire rate; Firepower = damage.
  { cls: 'comms', level: 4, cost: 500, dmg: 0, rate: 1, range: 0.4, targets: 0, crit: 0, passive: true, aura: { rate: 1.1 }, desc: "A radio operator. Doesn't fight: every soldier in its range fires 10% faster.",
    paths: U.comms.paths },
  // Engineer: builds things on the road. Traps = spike traps; Shredder = a grinder that drags zombies in; Sentry = a fast gun of its own.
  { cls: 'engineer', level: 3, cost: 500, dmg: 1, rate: 1.4, range: 0.32, targets: 1, crit: 0, desc: 'Fires a nail gun, and builds things on the road: traps, a shredder that drags zombies in, or a sentry gun.',
    paths: U.engineer.paths },
  // Zoo Keeper: its attacks are animals. Birds = reach and many targets; Primates = heavy hits and stuns; Big Cats = crits and pounces.
  { cls: 'zoo', level: 4, cost: 600, dmg: 2, rate: 0.9, range: 0.42, targets: 1, crit: 0, desc: 'Sends trained animals at the zombies: birds for reach, apes for muscle, big cats for the kill.',
    paths: U.zoo.paths },
  // Helicopter: hovers over a spot you pick and fights from there. Gunship = firepower; Support = boosts and supplies; Pursuit = speed and reach.
  { cls: 'heli', level: 5, cost: 1400, dmg: 1, rate: 3, range: 0.3, targets: 2, crit: 0, desc: 'You place its helipad; the helicopter itself flies anywhere on the map, chasing the zombies its targeting picks.',
    paths: U.heli.paths },
  // Plane: circles the spot you pick, strafing what it passes. Fighter = guns; Bomber = bombs; Cargo = a flying gun platform that pays.
  { cls: 'plane', level: 6, cost: 1200, dmg: 2, rate: 2, range: 0.24, targets: 2, crit: 0, desc: 'You place its hangar; the plane flies a route you choose (round its base, round the map, or a figure of eight), firing on zombies anywhere on the map.',
    paths: U.plane.paths },
  // Handyman (owner 2026-12-07; replaced the Cryo Trooper under the same id): melee with a wrench. Handyman = bigger
  // tools and raw damage, Electrician = speed and live wires on the road, Plumber = a burst pipe that pushes zombies back
  // and then freezes into an icy patch.
  { cls: 'cryo', level: 4, cost: 450, dmg: 2, rate: 1, range: 0.17, targets: 2, crit: 0, desc: 'Melee: whacks the zombies within reach with a big wrench, two at a time.',
    paths: U.cryo.paths },
];
export const soldierDef = (c: ClassId) => SOLDIERS.find((s) => s.cls === c)!;
/** Roster groups. */
export const CATEGORIES: { id: string; name: string; color: string; cls: ClassId[] }[] = [
  { id: 'infantry', name: 'Infantry', color: '#4fd27a', cls: ['pistol', 'bow', 'shotgun', 'rifle'] },
  { id: 'heavy', name: 'Heavy', color: '#ff8a3c', cls: ['sniper', 'grenade', 'mg', 'mortar'] },
  { id: 'tech', name: 'Tech', color: '#5ab4ff', cls: ['flamer', 'drone', 'rail', 'tesla', 'cryo'] },
  { id: 'support', name: 'Support', color: '#ffd23f', cls: ['farmer', 'chemist', 'banker', 'comms', 'engineer', 'zoo'] },
  { id: 'air', name: 'Air', color: '#8ad0ff', cls: ['heli', 'plane'] },
];
/** Soldier XP to unlock tiers 3, 4 and 5 of a path (tiers 1–2 are always open), scaled up for pricier soldiers. */
export const unlockXp = (c: ClassId, tier: number) => Math.round([0, 0, 400, 1500, 6000][tier] * Math.max(1, (soldierDef(c).cost / 300) ** 0.4) / 10) * 10;

// ---------- ultimates (owner 2026-12-01) ----------
/** Every soldier has one Ultimate: a last step for a fully upgraded soldier (one path at tier 5, a second at tier 2).
 * It is unlocked once per soldier type with a great deal of that soldier's XP, costs a great deal of cash, and a
 * player can have only one of each type on the map. The soldier then has all three paths at tier 5 at once, with
 * ULT_MODS on top. */
export const ULTIMATES: Record<string, { name: string; line: string }> = {
  pistol: { name: 'The Last Gunslinger', line: 'Fan fire, hand cannons and a marked target, all at once.' },
  bow: { name: 'The Wild Hunt', line: 'Siege bolts, a thousand arrows and the master huntsman in one bow.' },
  shotgun: { name: 'Judgement Day', line: 'An inferno, a lead hurricane and a siege breaker in one barrel.' },
  rifle: { name: 'The Old Guard', line: 'Line breaker, absolute zero and the legendary sergeant together.' },
  sniper: { name: 'Deadeye Omega', line: 'Cripples, never stops firing, and watches the whole map.' },
  flamer: { name: 'The Phoenix', line: 'Hellstorm, sun lance and wildfire from one nozzle.' },
  grenade: { name: 'The Demolisher King', line: 'Bomb blitz, barrage and the juggernaut cracker.' },
  mg: { name: 'The Iron Storm', line: 'A death machine firing annihilator rounds from a bunker.' },
  drone: { name: 'Swarm Lord', line: 'A carrier wing, Apache Prime and the recon network.' },
  rail: { name: 'The Singularity Cannon', line: 'Singularity, true sun and storm god in one rail.' },
  mortar: { name: 'The Earthshaker', line: 'Big Bertha raining fire on a fire mission.' },
  tesla: { name: 'The Storm Heart', line: 'Zeus engine, wrath and the storm tower.' },
  farmer: { name: 'The Harvest King', line: 'The grim reaper on a monster harvester, lord of an agri-empire.' },
  chemist: { name: 'The Grand Alchemist', line: 'Universal solvent, total lockdown and the philosopher\'s stone.' },
  banker: { name: 'The Tycoon', line: 'A central bank that is too big to fail, with a golden parachute.' },
  comms: { name: 'Supreme Commander', line: 'Eye in the sky, war drums and supreme command together.' },
  engineer: { name: 'The Master Builder', line: 'Death traps, The Maw and a sentry nest.' },
  zoo: { name: 'Lord of Beasts', line: 'Thunderbirds, the king of the jungle and sabretooths.' },
  heli: { name: 'The Sky Dreadnought', line: 'Sky reaper, sky fortress and night stalker.' },
  cryo: { name: 'Master Tradesman', line: 'Chainsaw, power grid and commercial freezer at once.' },
  plane: { name: 'The Ace of Aces', line: 'Air superiority, a flying fortress and a sky battleship.' },
};
/** The unit rework (owner 2026-12-06: path 1 damage, path 2 speed, path 3 utility) put these units' paths in a new
 * order: the new path i is the old path PATH_MOVE[cls][i]. Saves from before it (`pv` < 2) are moved on load. */
export const PATH_MOVE: Partial<Record<ClassId, [number, number, number]>> = { pistol: [1, 0, 2], flamer: [1, 2, 0], mg: [1, 0, 2], tesla: [1, 0, 2], comms: [2, 1, 0], zoo: [2, 0, 1], heli: [0, 2, 1], plane: [1, 0, 2], cryo: [1, 0, 2] };
export const PATH_V = 2;
export const ULT_MODS: Mods = { dmgMul: 2.5, rate: 1.25, range: 0.08 };
/** Reworked units (owner 2026-12-05, the Rifleman first): one Ultimate per path. It keeps the soldier's own build (the
 * path at 5 and the second path) and its look and gun, and adds that path's power instead of every path at 5. A player
 * can have one of each, so up to three of the same unit at Ultimate. Units not reworked yet also get one per path (the
 * path that reached 5), each with the old all-paths-at-5 power. Numbers are starting points. */
export const PATH_ULTS: Partial<Record<ClassId, { name: string; line: string; mods: Mods }[]>> = Object.fromEntries(Object.entries(U).filter(([, u]) => u.ults).map(([c, u]) => [c, u.ults!]));
/** An Ultimate's name and line for path `p` (a reworked unit's own, or the unit's shared one with the path's name). */
export function ultInfo(c: ClassId, p: number): { name: string; line: string; own: boolean } {
  const r = PATH_ULTS[c]?.[p];
  if (r) return { name: r.name, line: r.line, own: true };
  const u = ULTIMATES[c], pn = soldierDef(c).paths?.[p]?.name;
  return { name: pn ? `${u.name} · ${pn}` : u.name, line: u.line, own: false };
}
/** An Ultimate's price before the difficulty's multiplier: three times the soldier's dearest tier 5, at least $150,000. */
export const ultCost = (c: ClassId) => Math.max(150000, 3 * Math.max(...soldierDef(c).paths!.map((p) => p.tiers[4].cost)));
/** The soldier XP that unlocks its Ultimate (once, for good): six times a tier 5 unlock. */
export const ultXp = (c: ClassId) => unlockXp(c, 4) * 6;

// ---------- street gadgets (the Gadgets tab) ----------
export type GadgetId = 'wire' | 'mine' | 'oil' | 'light' | 'sandbag' | 'junk' | 'tower';
export interface GadgetDef {
  id: GadgetId; name: string; icon: string; desc: string; cost: number; level: number;
  /** Reach on the road: along it (fraction of the road) and across it (lanes run −1…1). */
  rp: number; rl: number;
  /** How many one player can have on the street at once. */
  max: number;
}
export const GADGETS: GadgetDef[] = [
  { id: 'wire', name: 'Barbed Wire', icon: '🪢', desc: 'Slows zombies by 40% and cuts them as they push through. Wears out after 40 zombies.', cost: 150, level: 1, rp: 0.035, rl: 0.3, max: 4 },
  { id: 'mine', name: 'Landmine', icon: '💣', desc: 'One big blast when a zombie steps on it. Bigger every wave.', cost: 100, level: 2, rp: 0.03, rl: 0.12, max: 6 },
  { id: 'oil', name: 'Oil Slick', icon: '🛢️', desc: 'Slows by 30%. Anything burning that walks in sets it alight: a fire strip for 6 seconds, ready again 8 seconds later.', cost: 120, level: 3, rp: 0.06, rl: 0.22, max: 3 },
  { id: 'light', name: 'Floodlight', icon: '🔦', desc: 'Zombies in its light take 20% more damage from everyone.', cost: 300, level: 5, rp: 0.12, rl: 0.4, max: 2 },
  { id: 'junk', name: 'Junk Pile', icon: '🗑️', desc: 'Blocks part of the road: zombies have to squeeze round it, bunching up for blasts. Brutes and bosses smash through and wear it down.', cost: 180, level: 4, rp: 0.04, rl: 0.3, max: 3 },
  { id: 'tower', name: 'Watch Tower', icon: '🗼', desc: 'A platform out on the road with 2 soldier slots. Soldiers on it cover the stretch of road around the tower, with a little extra range from the height.', cost: 900, level: 9, rp: 0.04, rl: 0.3, max: 1 },
  { id: 'sandbag', name: 'Sandbag Wall', icon: '🧱', desc: 'Soaks up the first 5 leaks of every wave (not bosses) instead of your lives.', cost: 400, level: 7, rp: 0.03, rl: 1, max: 1 },
];
export const gadgetDef = (id: GadgetId) => GADGETS.find((g) => g.id === id)!;
/** Wire wears out after this many zombies; sandbags soak this many leaks a wave. */
export const WIRE_USES = 40, SANDBAG_LEAKS = 5, JUNK_HP = 30;
