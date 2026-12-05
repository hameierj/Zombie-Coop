// Tower defense rules: zombie types with set health, difficulties, soldiers and their three upgrade paths.
// Everything here is plain data (no rendering), so the co-op host can run the same rules later. See docs/td-design.md.
import type { ClassId, ZombieId } from '../model.ts';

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
 * chokes, a shock field stuns, a bomb is one blast. `aimed`: at a spot the player picks; otherwise where it's shooting. */
export type ZoneKind = 'fire' | 'frost' | 'trap' | 'mine' | 'gas' | 'shock' | 'bomb' | 'shredder';
/** Flying units: they fight from where they are in the air, not from where they were placed. They fly to a station
 * (a road spot the player picks; `Placed.aim`) at `speed` map units a second; `orbit` > 0 circles it at that radius. */
export const FLYERS: Partial<Record<ClassId, { orbit: number; speed: number }>> = { heli: { orbit: 0, speed: 320 }, plane: { orbit: 210, speed: 430 } };
export interface ZoneDef { kind: ZoneKind; name: string; every: number; dur: number; r: number; dps?: number; dmg?: number; slow?: number; stun?: number; uses?: number; aimed?: boolean }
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
const t = (name: string, cost: number, desc: string, mods: Mods): Tier => ({ name, cost, desc, mods });

export const SOLDIERS: SoldierDef[] = [
  // Pistoleer: cheap, short range, one hit per shot. Rapid = many weak shots; Heavy = few huge ones; Tactical = reach, stealth, crits.
  { cls: 'pistol', level: 1, cost: 200, dmg: 1, rate: 1.1, range: 0.36, targets: 2, crit: 0, desc: 'Cheap and quick: 1 hit a shot, pierces 2.',
    paths: [
      { name: 'Rapid', tiers: [
        t('Hair Trigger', 140, 'Fires 30% faster.', { rate: 1.3 }),
        t('Extended Mags', 220, 'Fires 30% faster again.', { rate: 1.3 }),
        t('Akimbo', 650, 'A pistol in each hand: ×1.8 shots. Every 7 s it fans off 6 extra shots at once.', { rate: 1.8, evo: 1, burst: { every: 7, shots: 6 } }),
        t('Machine Pistols', 2400, 'Two machine pistols: ×2.2 shots, +1 pierce. The fan is 12 shots.', { rate: 2.2, targets: 1, evo: 1, burst: { every: 7, shots: 12 } }),
        t('Bullet Storm', 32000, 'A hose of lead: ×2.6 shots, +1 damage, +3 pierce. The fan is 24 shots every 5 s.', { rate: 2.6, dmg: 1, targets: 3, evo: 1, burst: { every: 5, shots: 24 } }),
      ] },
      { name: 'Heavy', tiers: [
        t('Hollow Points', 160, '+1 damage a shot.', { dmg: 1 }),
        t('Revolver', 380, 'Swaps the pistol for a revolver: punches through 3 more zombies, a little slower.', { targets: 3, rate: 0.85, evo: 0 }),
        t('.357 Magnum', 1200, '+2 damage, breaks armour and shoves zombies back.', { dmg: 2, ap: true, knock: 0.008, evo: 0 }),
        t('Desert Hawk', 4000, '+4 damage, +4 pierce, double damage to bosses and big zombies.', { dmg: 4, targets: 4, bossDmg: 2, evo: 0 }),
        t('Hand Cannon', 40000, 'One shot through the whole line: +14 damage, +20 pierce, triple damage to big ones.', { dmg: 14, targets: 20, bossDmg: 3, knock: 0.02, evo: 0 }),
      ] },
      { name: 'Tactical', tiers: [
        t('Laser Sight', 100, '+6% range.', { range: 0.06 }),
        t('Night Vision', 200, 'Sees stealth zombies; +4% range.', { detect: true, range: 0.04 }),
        t('Ricochet', 700, '+3 pierce and 10% crits.', { targets: 3, crit: 0.1 }),
        t('Marked Target', 3000, 'Zombies it hits take 25% more damage from everyone.', { mark: 0.25 }),
        t('Quickdraw Legend', 28000, 'Soldiers in its range fire 30% faster; 30% crits that hit ×4.', { aura: { rate: 1.3 }, crit: 0.3, critx: 2 }),
      ] },
    ] },
  // Hunter: long range, arrows pierce a line. Blast bolts = explosive heavy bolts; Repeater = volleys; Trapper = stealth, bleeding, marks.
  { cls: 'bow', level: 1, cost: 320, dmg: 1, rate: 0.8, range: 0.68, targets: 4, crit: 0.1, desc: 'Long range; every arrow pierces 4.',
    paths: [
      { name: 'Blast Bolts', tiers: [
        t('Broadheads', 180, '+1 damage.', { dmg: 1 }),
        t('Heavy Draw', 380, '+5% range and +2 pierce.', { range: 0.05, targets: 2 }),
        t('Explosive Tips', 1200, 'Bolts explode around the target (explosions break armour).', { splash: 0.07, blast: true, evo: 0 }),
        t('Bunker Bolts', 4200, '+3 damage, bigger blasts, double damage to big zombies.', { dmg: 3, splash: 0.03, bossDmg: 2, evo: 0 }),
        t('Siege Ballista', 44000, '+12 damage, huge blasts, triple damage to big ones.', { dmg: 12, splash: 0.05, bossDmg: 3, evo: 0 }),
      ] },
      { name: 'Repeater', tiers: [
        t('Quick Nock', 180, 'Fires 25% faster.', { rate: 1.25 }),
        t('Double Shot', 400, '+3 pierce, 20% faster.', { targets: 3, rate: 1.2 }),
        t('Volley', 1300, 'Fires volleys: ×1.8 arrows, +2 pierce.', { rate: 1.8, targets: 2, evo: 1 }),
        t('Arrow Storm', 4500, '×2 arrows, +6 pierce.', { rate: 2, targets: 6, evo: 1 }),
        t('Thousand Arrows', 42000, '×2.5 arrows, +2 damage, +10 pierce.', { rate: 2.5, dmg: 2, targets: 10, evo: 1 }),
      ] },
      { name: 'Trapper', tiers: [
        t('Keen Eye', 150, 'Sees stealth zombies.', { detect: true }),
        t('Barbed Arrows', 400, 'Zombies bleed: 0.5 hits a second for a few seconds.', { burn: 0.5 }),
        t('Poison Arrows', 1500, 'Poison: 1.5 hits a second. Sets spike traps at a spot you pick: each one catches 4 zombies (6 hits and a stun).', { burn: 1.5, zone: { kind: 'trap', name: 'Spike trap', every: 7, dur: 40, r: 0.035, dmg: 6, stun: 1, uses: 4, aimed: true } }),
        t("Tracker's Mark", 4000, 'Marked zombies take 30% more damage; +10% range. Traps catch 6 zombies for 15 hits.', { mark: 0.3, range: 0.1, zone: { kind: 'trap', name: 'Bear trap', every: 6, dur: 40, r: 0.035, dmg: 15, stun: 1.5, uses: 6, aimed: true } }),
        t('Master Huntsman', 32000, '40% crits that hit ×4; soldiers in its range get +10% range. Traps catch 10 zombies for 40 hits.', { crit: 0.4, critx: 2, aura: { range: 0.1 }, zone: { kind: 'trap', name: 'Dead-fall', every: 5, dur: 40, r: 0.04, dmg: 40, stun: 2, uses: 10, aimed: true } }),
      ] },
    ] },
  // Shotgunner: very short range, a spread that hits a crowd. Incendiary = burning shells; Full Auto = rate; Breacher = slugs and stuns.
  { cls: 'shotgun', level: 1, cost: 300, dmg: 2, rate: 0.9, range: 0.38, targets: 5, crit: 0, knock: 0.004, desc: 'Short range; every blast hits up to 5 zombies.',
    paths: [
      { name: "Dragon's Breath", tiers: [
        t('Hot Shells', 200, 'Sets zombies on fire: 0.6 hits a second.', { burn: 0.6 }),
        t('Dragon Shells', 600, 'Hotter fire (1.2 a second), +3% range.', { burn: 1.2, range: 0.03 }),
        t("Dragon's Breath", 1700, 'Fire 2.5 a second, +3 pierce. Leaves the road burning where it shoots.', { burn: 2.5, targets: 3, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3, r: 0.05, dps: 2.5 } }),
        t('Phosphor Rounds', 4800, 'Fire 8 a second (5 on the road); burning zombies take 15% more damage.', { burn: 8, mark: 0.15, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3.5, r: 0.055, dps: 5 } }),
        t('Inferno Cannon', 38000, 'Fire 20 a second on the zombies (12 on the road), +3 damage, and the flames spread to zombies nearby.', { burn: 20, dmg: 3, splash: 0.06, evo: 0, zone: { kind: 'fire', name: 'Inferno', every: 3, dur: 4, r: 0.07, dps: 12 } }),
      ] },
      { name: 'Full Auto', tiers: [
        t('Wide Choke', 150, '+2 pierce.', { targets: 2 }),
        t('Pump Action', 350, 'Fires 30% faster.', { rate: 1.3 }),
        t('Auto Shotgun', 1000, '×1.8 fire rate.', { rate: 1.8, evo: 1 }),
        t('Drum Mag', 3800, '×2 fire rate, +3 pierce.', { rate: 2, targets: 3, evo: 1 }),
        t('Lead Hurricane', 36000, '×2.5 fire rate, +2 damage, +8 pierce.', { rate: 2.5, dmg: 2, targets: 8, evo: 1 }),
      ] },
      { name: 'Breacher', tiers: [
        t('Slugs', 160, '+1 damage and breaks armour.', { dmg: 1, ap: true }),
        t('Breaching Rounds', 450, '+1 damage, shoves zombies back.', { dmg: 1, knock: 0.01 }),
        t('Flechettes', 1400, '+4 pierce and +6% range.', { targets: 4, range: 0.06 }),
        t('Door Kicker', 4500, '+4 damage; stuns 20% of the zombies it hits.', { dmg: 4, stun: 0.2 }),
        t('Siege Breaker', 40000, '+14 damage, triple damage to big zombies, huge knockback.', { dmg: 14, bossDmg: 3, knock: 0.03 }),
      ] },
    ] },
  // Rifleman (rework, owner 2026-12-05; docs: "Unit Rework: Rifleman"): the all-rounder, a basic army man. Firepower =
  // damage and range (SCAR at tier 3); Attack speed = fire rate and crits (M4 at tier 3, a machine gun at 5); Support = an
  // aura of damage, range, fire rate and crits for every soldier in its range (it keeps the M1).
  { cls: 'rifle', level: 1, cost: 400, dmg: 1, rate: 1.6, range: 0.5, targets: 2, crit: 0.05, desc: 'Steady medium-range fire.',
    paths: [
      { name: 'Firepower', tiers: [
        t('Red Dot Sight', 180, '+1 damage, +3% range.', { dmg: 1, range: 0.03 }),
        t('Suppressor', 350, '+1 damage, +4% range.', { dmg: 1, range: 0.04 }),
        t('SCAR', 1100, 'A SCAR battle rifle: +2 damage, +5% range, +2 pierce, breaks armour.', { dmg: 2, range: 0.05, targets: 2, ap: true }),
        t('Laser Sight', 3600, '+3 damage, +5% range.', { dmg: 3, range: 0.05 }),
        t('Marksman Rifle', 36000, 'A heavy marksman rifle: +8 damage, +8% range, +6 pierce, double damage to big zombies. Red tracers.', { dmg: 8, range: 0.08, targets: 6, bossDmg: 2 }),
      ] },
      { name: 'Attack Speed', tiers: [
        t('Extended Mag', 200, 'Fires 15% faster, +5% crits.', { rate: 1.15, crit: 0.05 }),
        t('Drum Mag', 450, 'Fires 20% faster, +5% crits.', { rate: 1.2, crit: 0.05 }),
        t('M4 Carbine', 1300, 'An M4: fires 30% faster, +5% crits, +1 pierce.', { rate: 1.3, crit: 0.05, targets: 1 }),
        t('Bipod', 4000, 'Fires 30% faster, +10% crits.', { rate: 1.3, crit: 0.1 }),
        t('Machine Gun', 32000, 'A light machine gun: fires 50% faster, +15% crits, +1 damage, +2 pierce. Blue tracers.', { rate: 1.5, crit: 0.15, dmg: 1, targets: 2 }),
      ] },
      { name: 'Support', tiers: [
        t('Squad Aura', 150, 'Soldiers in its range (it too) do 5% more damage, fire 5% faster, get +3% range and +3% crits.', { aura: { dmgx: 1.05, rate: 1.05, range: 0.03, crit: 0.03 } }),
        t('Platoon Aura', 350, 'The aura: 10% more damage, 10% faster, +5% range, +5% crits.', { aura: { dmgx: 1.1, rate: 1.1, range: 0.05, crit: 0.05 } }),
        t('Command Aura', 1200, 'The aura: 15% more damage, 15% faster, +7% range, +8% crits; soldiers in it see stealth zombies.', { aura: { dmgx: 1.15, rate: 1.15, range: 0.07, crit: 0.08, detect: true }, detect: true }),
        t('Battalion Aura', 4500, 'The aura: 20% more damage, 20% faster, +9% range, +10% crits.', { aura: { dmgx: 1.2, rate: 1.2, range: 0.09, crit: 0.1 } }),
        t('Commander', 30000, 'The aura: 30% more damage, 30% faster, +12% range, +15% crits. Sparks float in the air around it.', { aura: { dmgx: 1.3, rate: 1.3, range: 0.12, crit: 0.15 } }),
      ] },
    ] },
  // Sniper: the whole map in range, one target at a time. Anti-Materiel = huge hits; Marksman = fire rate; Overwatch = shrapnel, crits.
  { cls: 'sniper', level: 2, cost: 450, dmg: 2, rate: 0.45, range: 1, targets: 1, crit: 0.1, desc: 'Covers the whole map; 2 hits a shot.',
    paths: [
      { name: 'Anti-Materiel', tiers: [
        t('Full Metal Jacket', 300, '+2 damage and breaks armour.', { dmg: 2, ap: true }),
        t('Large Calibre', 1000, '+3 damage.', { dmg: 3 }),
        t('Deadly Precision', 2600, '+8 damage, double damage to big zombies. Every 8 s a called shot hits ×4.', { dmg: 8, bossDmg: 2, evo: 0, power: { every: 8, mult: 4 } }),
        t('Maim', 5000, '+6 damage; knocks 25% of targets down (stunned), and stops even a boss for 1 second (then not again for 6). The called shot hits ×6.', { dmg: 6, stun: 0.25, bossStun: 1, evo: 0, power: { every: 8, mult: 6 } }),
        t('Cripple', 44000, '+25 damage, triple damage to big zombies, and marks them (+30% damage taken). Stops a boss for 2.5 seconds (then not again for 6). A ×8 called shot every 6 s.', { dmg: 25, bossDmg: 3, mark: 0.3, bossStun: 2.5, evo: 0, power: { every: 6, mult: 8 } }),
      ] },
      { name: 'Marksman', tiers: [
        t('Fast Cycle', 300, 'Fires 40% faster.', { rate: 1.4 }),
        t('Night Scope', 350, 'Sees stealth zombies; 10% more crits.', { detect: true, crit: 0.1 }),
        t('Semi-Auto', 2800, '×2.5 fire rate.', { rate: 2.5, evo: 1 }),
        t('Full Auto', 6000, '×2.2 fire rate.', { rate: 2.2, evo: 1 }),
        t('Elite Defender', 30000, '×2 fire rate; soldiers in its range fire 20% faster.', { rate: 2, aura: { rate: 1.2 }, evo: 1 }),
      ] },
      { name: 'Overwatch', tiers: [
        t('Shrapnel', 400, 'Each shot sprays shrapnel: +3 pierce.', { targets: 3 }),
        t('Bouncing Bullet', 1200, 'Bounces through 4 more zombies.', { targets: 4 }),
        t('Spotter', 3500, 'Soldiers in its range see stealth zombies.', { aura: { detect: true } }),
        t('Overwatch', 6500, '30% crits that hit ×4.', { crit: 0.3, critx: 2 }),
        t('Cerberus', 40000, '+10 damage, +10 pierce.', { dmg: 10, targets: 10 }),
      ] },
    ] },
  // Pyro: short range, sets everything on fire (purple zombies don't burn). Napalm = spreading fire; Plasma = cutting beam; Firestarter = crowd control.
  { cls: 'flamer', level: 3, cost: 550, dmg: 1, rate: 2.5, range: 0.22, targets: 4, crit: 0, burn: 1, desc: 'Short range; burns 4 at a time (1 hit a second).',
    paths: [
      { name: 'Napalm', tiers: [
        t('Bigger Tank', 250, '+4% range.', { range: 0.04 }),
        t('Sticky Fuel', 500, 'Burns 1 hit a second more.', { burn: 2 }),
        t('Napalm Lobber', 1600, 'Burning napalm splashes nearby zombies; fire 4 a second. Lobs napalm at a spot you pick on the road: the patch burns everything that steps on it.', { splash: 0.06, burn: 4, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 5, r: 0.07, dps: 4, aimed: true } }),
        t('Firebomb', 5000, 'Bigger splashes, fire 8 a second. A bigger napalm patch that burns 8 a second.', { splash: 0.03, burn: 8, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 6, r: 0.09, dps: 8, aimed: true } }),
        t('Hellstorm', 42000, 'Fire 20 a second over a wide area. The patch is a lake of fire that never goes out.', { burn: 20, splash: 0.05, evo: 0, zone: { kind: 'fire', name: 'Lake of fire', every: 5, dur: 6, r: 0.12, dps: 20, aimed: true } }),
      ] },
      { name: 'Plasma', tiers: [
        t('Hotter Flame', 300, '+1 damage.', { dmg: 1 }),
        t('Blue Flame', 700, '+1 damage, melts armour.', { dmg: 1, ap: true }),
        t('Plasma Torch', 2200, '×1.6 fire rate, +1 damage.', { rate: 1.6, dmg: 1, evo: 1 }),
        t('Cutting Beam', 6000, '+4 damage, +4 pierce, double damage to big zombies.', { dmg: 4, targets: 4, bossDmg: 2, evo: 1 }),
        t('Sun Lance', 46000, '+10 damage, +10 pierce, triple damage to big ones.', { dmg: 10, targets: 10, bossDmg: 3, evo: 1 }),
      ] },
      { name: 'Firestarter', tiers: [
        t('Wide Nozzle', 200, '+3 pierce.', { targets: 3 }),
        t('Heat Wave', 600, 'Pushes zombies back.', { knock: 0.006 }),
        t('Fire Wall', 1800, 'Burning zombies take 20% more damage.', { mark: 0.2 }),
        t('Smoke Screen', 3800, 'Smoke slows zombies by 20%.', { slow: 0.2 }),
        t('Wildfire', 32000, 'Fire 6 a second; soldiers in its range do +1 damage.', { burn: 6, aura: { dmg: 1 } }),
      ] },
    ] },
  // Grenadier: explosions (break armour, but black zombies shrug them off). Thumper = bigger blasts; Auto Launcher = rate; Demolition = stuns and big zombies.
  { cls: 'grenade', level: 4, cost: 525, dmg: 2, rate: 0.8, range: 0.42, targets: 1, crit: 0, splash: 0.07, blast: true, desc: 'Explosions hit a crowd and break armour (not black zombies).',
    paths: [
      { name: 'Thumper', tiers: [
        t('Bigger Bombs', 300, 'Bigger blasts.', { splash: 0.02 }),
        t('Heavy Payload', 500, '+2 damage.', { dmg: 2 }),
        t('Cluster Bombs', 1500, 'Each blast scatters bomblets: bigger blasts, +2 targets.', { splash: 0.03, targets: 2, evo: 0 }),
        t('Recursive Cluster', 4500, '+4 damage, even bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
        t('Bomb Blitz', 52000, '+20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.05, bossDmg: 2, evo: 0 }),
      ] },
      { name: 'Auto Launcher', tiers: [
        t('Quick Load', 200, 'Fires 20% faster.', { rate: 1.2 }),
        t('Longer Range', 300, '+8% range.', { range: 0.08 }),
        t('Auto Launcher', 1600, '×2 fire rate.', { rate: 2, evo: 1 }),
        t('Incendiary Shells', 4000, '+1 damage; blasts set zombies on fire: 4 hits a second.', { dmg: 1, burn: 4, evo: 1 }),
        t('Barrage', 34000, '×3 fire rate, +2 damage, bigger blasts.', { rate: 3, dmg: 2, splash: 0.03, evo: 1 }),
      ] },
      { name: 'Demolition', tiers: [
        t('Stun Grenades', 300, 'Stuns 15% of the zombies in a blast.', { stun: 0.15 }),
        t('Shockwave', 600, 'Blasts shove zombies back.', { knock: 0.01 }),
        t('Concussion Shells', 1800, 'Stuns 30% of the zombies in a blast. Tosses mines onto a spot you pick: 8 hits each to everything nearby.', { stun: 0.3, zone: { kind: 'mine', name: 'Minefield', every: 6, dur: 60, r: 0.08, dmg: 8, uses: 1, aimed: true } }),
        t('Tank Buster', 3500, '+3 damage, triple damage to big zombies. Mines hit for 20.', { dmg: 3, bossDmg: 3, zone: { kind: 'mine', name: 'Minefield', every: 5, dur: 60, r: 0.09, dmg: 20, uses: 1, aimed: true } }),
        t('Juggernaut Cracker', 44000, '+12 damage, six times the damage to big zombies. Mines hit for 60.', { dmg: 12, bossDmg: 6, zone: { kind: 'mine', name: 'Minefield', every: 4, dur: 60, r: 0.1, dmg: 60, uses: 1, aimed: true } }),
      ] },
    ] },
  // Machine Gunner: a stream of bullets. Minigun = rate; Heavy MG = armour-piercing and explosive rounds; Suppression = slows, spotting.
  { cls: 'mg', level: 5, cost: 800, dmg: 1, rate: 5, range: 0.5, targets: 1, crit: 0, desc: 'A stream of bullets: 5 shots a second.',
    paths: [
      { name: 'Minigun', tiers: [
        t('Faster Spin', 400, 'Fires 30% faster.', { rate: 1.3 }),
        t('Twin Barrels', 800, 'Fires 40% faster.', { rate: 1.4 }),
        t('Minigun', 3000, '×1.8 fire rate. Spins up: fires up to 50% faster the longer it keeps shooting.', { rate: 1.8, evo: 0, spin: 0.5 }),
        t('Bullet Hose', 6500, '×1.8 fire rate, +1 pierce. Spins up to 60% faster.', { rate: 1.8, targets: 1, evo: 0, spin: 0.6 }),
        t('Death Machine', 60000, '×1.8 fire rate, +2 damage, +2 pierce. Spins up to 75% faster.', { rate: 1.8, dmg: 2, targets: 2, evo: 0, spin: 0.75 }),
      ] },
      { name: 'Heavy MG', tiers: [
        t('AP Belt', 300, 'Breaks armour.', { ap: true }),
        t('Heavy Rounds', 900, '+1 damage.', { dmg: 1 }),
        t('Explosive Rounds', 3200, 'Rounds explode in small blasts.', { splash: 0.03, blast: true, evo: 1 }),
        t('Rocket Storm', 9000, '+3 damage, bigger blasts, double damage to big zombies.', { dmg: 3, splash: 0.03, bossDmg: 2, evo: 1 }),
        t('Annihilator', 76000, '+10 damage, +20 pierce, triple damage to big ones.', { dmg: 10, targets: 20, bossDmg: 3, evo: 1 }),
      ] },
      { name: 'Suppression', tiers: [
        t('Steady Tripod', 250, '+6% range.', { range: 0.06 }),
        t('Suppressive Fire', 700, 'Slows zombies by 15%.', { slow: 0.15 }),
        t('Tracer Belt', 2000, 'Sees stealth zombies; marks them (+10% damage taken).', { detect: true, mark: 0.1 }),
        t('Overheat', 5000, 'Hot rounds burn 2 hits a second.', { burn: 2 }),
        t('Bunker Gunner', 40000, '×1.5 fire rate; soldiers in its range fire 20% faster.', { rate: 1.5, aura: { rate: 1.2 } }),
      ] },
    ] },
  // Drone Op: long reach. Kamikaze = explosive strikes; Laser = rapid gunship; Recon = stealth detection, EMP, boosts.
  { cls: 'drone', level: 6, cost: 900, dmg: 1, rate: 2.2, range: 0.62, targets: 2, crit: 0, desc: 'A drone that hits anything in a wide area.',
    paths: [
      { name: 'Kamikaze', tiers: [
        t('Missiles', 500, 'Fires small explosive missiles.', { splash: 0.04, blast: true }),
        t('Hellfire', 1200, '+2 damage, 50% more to big zombies.', { dmg: 2, bossDmg: 1.5 }),
        t('Strike Drone', 3600, '+2 damage, bigger blasts. Every 5 s a bomb drops on a spot you pick (10 hits).', { dmg: 2, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.09, dmg: 10, aimed: true } }),
        t('Bunker Buster', 8000, '+4 damage, bigger blasts. The bombing run hits for 25.', { dmg: 4, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.1, dmg: 25, aimed: true } }),
        t('Carrier Wing', 60000, '+8 damage, triple damage to big zombies. A 70-hit bombing run every 4 s.', { dmg: 8, bossDmg: 3, evo: 0, zone: { kind: 'bomb', name: 'Carpet bombing', every: 4, dur: 0, r: 0.12, dmg: 70, aimed: true } }),
      ] },
      { name: 'Laser', tiers: [
        t('Faster Rotors', 350, 'Fires 30% faster.', { rate: 1.3 }),
        t('Twin Guns', 700, '+2 pierce.', { targets: 2 }),
        t('Gunship', 2400, '×1.8 fire rate, +1 damage.', { rate: 1.8, dmg: 1, evo: 1 }),
        t('Razor Rotors', 5500, '+4 pierce, 40% faster.', { targets: 4, rate: 1.4, evo: 1 }),
        t('Apache Prime', 56000, '+4 damage, ×2 fire rate, double damage to big zombies.', { dmg: 4, rate: 2, bossDmg: 2, evo: 1 }),
      ] },
      { name: 'Recon', tiers: [
        t('Thermal Camera', 300, 'Sees stealth zombies.', { detect: true }),
        t('Long Range', 600, '+15% range.', { range: 0.15 }),
        t('Spotter Link', 2000, 'Soldiers in its range see stealth zombies and get +5% range.', { aura: { detect: true, range: 0.05 } }),
        t('EMP', 6000, 'Stuns 20% of the zombies it hits.', { stun: 0.2 }),
        t('Recon Network', 36000, 'Marks zombies (+20% damage); soldiers in its range fire 25% faster.', { mark: 0.2, aura: { rate: 1.25 } }),
      ] },
    ] },
  // Railgunner: expensive, pierces a whole line and breaks armour. Gauss = damage; Pulse = rate; Overcharge = stuns, slows, boosts.
  { cls: 'rail', level: 8, cost: 1500, dmg: 2, rate: 1.5, range: 0.55, targets: 6, crit: 0, ap: true, desc: 'Slugs pierce 6 and break armour.',
    paths: [
      { name: 'Gauss', tiers: [
        t('Focusing Lens', 1000, '+8% range, 15% crits.', { range: 0.08, crit: 0.15 }),
        t('Heavy Slug', 2000, '+2 damage, shoves zombies back.', { dmg: 2, knock: 0.01 }),
        t('Gauss Lance', 7000, '+12 pierce.', { targets: 12, evo: 0 }),
        t('Anti-Matter', 18000, '+6 damage, triple damage to big zombies.', { dmg: 6, bossDmg: 3, evo: 0 }),
        t('Singularity', 140000, '+20 damage, stuns 30%, ×4 damage to big ones.', { dmg: 20, stun: 0.3, bossDmg: 4, evo: 0 }),
      ] },
      { name: 'Pulse', tiers: [
        t('Capacitor', 1500, 'Fires 40% faster.', { rate: 1.4 }),
        t('Twin Coils', 2500, 'Fires 50% faster.', { rate: 1.5 }),
        t('Plasma Rail', 9000, '+3 damage.', { dmg: 3, evo: 1 }),
        t('Sun Rail', 22000, '+8 damage, +10 pierce.', { dmg: 8, targets: 10, evo: 1 }),
        t('True Sun', 180000, '+25 damage, +40 pierce, ×2 fire rate, double to big zombies.', { dmg: 25, targets: 40, rate: 2, bossDmg: 2, evo: 1 }),
      ] },
      { name: 'Overcharge', tiers: [
        t('Arc Coils', 900, '+2 pierce.', { targets: 2 }),
        t('Static Field', 2000, 'Slows zombies by 20%.', { slow: 0.2 }),
        t('Ion Storm', 6000, 'Slugs burst in a small area and leave a crackling ion field that shocks and stuns.', { splash: 0.05, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3, r: 0.06, dps: 4, stun: 0.3 } }),
        t('Overload', 15000, 'Stuns 25% of the zombies it hits. The ion field shocks for 8 a second.', { stun: 0.25, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3.5, r: 0.07, dps: 8, stun: 0.5 } }),
        t('Storm God', 120000, '+5 damage; soldiers in its range fire 30% faster. The ion field shocks for 20 a second.', { dmg: 5, aura: { rate: 1.3 }, zone: { kind: 'shock', name: 'Ion storm', every: 4, dur: 4, r: 0.09, dps: 20, stun: 0.6 } }),
      ] },
    ] },
  // Mortar: huge reach, explosive shells. Heavy Artillery = bigger shells; Rocket Barrage = rate and fire; Gas Shells = spotting and marks.
  { cls: 'mortar', level: 7, cost: 750, dmg: 3, rate: 0.6, range: 0.9, targets: 1, crit: 0, splash: 0.09, blast: true, desc: 'Explosive shells from far away; break armour (not black zombies).',
    paths: [
      { name: 'Heavy Artillery', tiers: [
        t('Bigger Blast', 400, 'Bigger blasts.', { splash: 0.03 }),
        t('Heavy Shells', 600, '+2 damage.', { dmg: 2 }),
        t('Artillery', 2500, '+4 damage, bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
        t('Shell Shock', 8000, 'Stuns 30% of the zombies in a blast; bigger blasts.', { stun: 0.3, splash: 0.04, evo: 0 }),
        t('Big Bertha', 64000, '+20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.06, bossDmg: 2, evo: 0 }),
      ] },
      { name: 'Rocket Barrage', tiers: [
        t('Rapid Reload', 400, 'Fires 30% faster.', { rate: 1.3 }),
        t('Twin Tubes', 800, 'Fires 50% faster.', { rate: 1.5 }),
        t('Barrage', 3200, '×2 fire rate.', { rate: 2, evo: 1 }),
        t('Burning Shells', 6000, '+1 damage; shells set zombies on fire: 5 hits a second.', { dmg: 1, burn: 5, evo: 1 }),
        t('Rain of Fire', 48000, '×2.5 fire rate, +2 damage, fire 12 a second.', { rate: 2.5, dmg: 2, burn: 12, evo: 1 }),
      ] },
      { name: 'Gas Shells', tiers: [
        t('Signal Flare', 300, 'Sees stealth zombies.', { detect: true }),
        t('Spotter Team', 600, '15% crits.', { crit: 0.15 }),
        t('White Phosphorus', 2400, 'Fire 2 a second; marks zombies (+15% damage).', { burn: 2, mark: 0.15 }),
        t('Nerve Gas', 5000, 'Gas slows zombies by 30%. Every 9 s a gas shell lands on a spot you pick: the cloud slows and chokes (2 a second).', { slow: 0.3, zone: { kind: 'gas', name: 'Gas cloud', every: 9, dur: 6, r: 0.1, dps: 2, slow: 0.35, aimed: true } }),
        t('Fire Mission', 36000, 'Soldiers in its range see stealth zombies and do +1 damage. A bigger gas cloud that chokes 6 a second.', { aura: { detect: true, dmg: 1 }, zone: { kind: 'gas', name: 'Gas cloud', every: 8, dur: 7, r: 0.13, dps: 6, slow: 0.45, aimed: true } }),
      ] },
    ] },
  // Tesla: lightning that chains between zombies. Storm Caller = more chains; Arc Lancer = big bolts; Power Grid = slows, stuns, boosts.
  { cls: 'tesla', level: 10, cost: 1000, dmg: 2, rate: 1.2, range: 0.4, targets: 4, crit: 0, desc: 'Lightning chains through 4 zombies.',
    paths: [
      { name: 'Storm Caller', tiers: [
        t('Better Coils', 500, 'Chains to 2 more.', { targets: 2 }),
        t('Arc Lightning', 900, 'Chains to 3 more, 20% faster.', { targets: 3, rate: 1.2 }),
        t('Chain Storm', 3000, 'Chains to 6 more.', { targets: 6, evo: 0 }),
        t('Thunderhead', 9000, '+3 damage, chains to 8 more.', { dmg: 3, targets: 8, evo: 0 }),
        t('Zeus Engine', 60000, '+10 damage, chains to 20 more, ×2 fire rate.', { dmg: 10, targets: 20, rate: 2, evo: 0 }),
      ] },
      { name: 'Arc Lancer', tiers: [
        t('Higher Voltage', 600, '+1 damage.', { dmg: 1 }),
        t('Stun Arc', 1200, 'Stuns 20% of the zombies it hits.', { stun: 0.2 }),
        t('Tesla Cannon', 4000, '+5 damage, double damage to big zombies.', { dmg: 5, bossDmg: 2, evo: 1 }),
        t('Ball Lightning', 10000, 'Bolts burst in an area; +5 damage.', { splash: 0.06, dmg: 5, evo: 1 }),
        t('Wrath', 64000, '+24 damage, triple damage to big zombies, stuns 30%.', { dmg: 24, bossDmg: 3, stun: 0.3, evo: 1 }),
      ] },
      { name: 'Power Grid', tiers: [
        t('Static Charge', 400, 'Slows zombies by 15%.', { slow: 0.15 }),
        t('Ion Field', 1000, '+8% range.', { range: 0.08 }),
        t('Pulse', 3000, 'Soldiers in its range fire 20% faster. Charges a shock field on a spot you pick: it zaps and stuns what walks through.', { aura: { rate: 1.2 }, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4, r: 0.07, dps: 2, stun: 0.3, aimed: true } }),
        t('EMP Burst', 8000, 'Stuns 25%; marks zombies (+20% damage). The shock field zaps for 5 a second.', { stun: 0.25, mark: 0.2, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4.5, r: 0.08, dps: 5, stun: 0.5, aimed: true } }),
        t('Storm Tower', 40000, 'Soldiers in its range do +2 damage and fire 40% faster. A wide shock field zaps for 12 a second.', { aura: { dmg: 2, rate: 1.4 }, zone: { kind: 'shock', name: 'Storm field', every: 6, dur: 5, r: 0.1, dps: 12, stun: 0.6, aimed: true } }),
      ] },
    ] },
  // Farmer: melee. Reaper = huge sweeps; Machinery = a tractor that runs crowds over; Homestead = slows, sight and a little income.
  { cls: 'farmer', level: 1, cost: 250, dmg: 2, rate: 1, range: 0.16, targets: 3, crit: 0, knock: 0.004, desc: 'Melee: jabs everything within reach with a pitchfork. Cheap, and strong on a corner.',
    paths: [
      { name: 'Reaper', tiers: [
        t('Sharpened Tines', 150, '+1 damage.', { dmg: 1 }),
        t('Wide Sweep', 350, '+3 pierce.', { targets: 3 }),
        t('Scythe', 1300, '+3 damage, +4 pierce, cuts through armour.', { dmg: 3, targets: 4, ap: true, evo: 0 }),
        t('Harvest Moon', 4500, '+7 damage, double damage to big zombies, 15% crits that hit ×4.', { dmg: 7, bossDmg: 2, crit: 0.15, critx: 2, evo: 0 }),
        t('Grim Reaper', 40000, '+22 damage, +10 pierce; reaps 6% of what it hits outright.', { dmg: 22, targets: 10, execute: 0.06, evo: 0 }),
      ] },
      { name: 'Machinery', tiers: [
        t('Whetstone', 180, 'Attacks 25% faster.', { rate: 1.25 }),
        t('Cattle Prod', 420, 'Shoves zombies back and stuns 10% of them.', { knock: 0.01, stun: 0.1 }),
        t('Tractor', 1600, 'Climbs on a tractor: +6% reach, ×1.6 attack speed, and it runs over the zombies around its target.', { range: 0.06, rate: 1.6, splash: 0.05, evo: 1 }),
        t('Combine Harvester', 5000, '+3 damage, a wider swath, a hard shove.', { dmg: 3, splash: 0.03, knock: 0.015, evo: 1 }),
        t('Monster Harvester', 42000, '+10 damage, ×1.5 attack speed, double damage to big zombies.', { dmg: 10, rate: 1.5, bossDmg: 2, splash: 0.04, evo: 1 }),
      ] },
      { name: 'Homestead', tiers: [
        t('Scarecrow', 200, 'Zombies it hits lose their nerve: slowed by 20%.', { slow: 0.2 }),
        t('Farm Stand', 500, 'Sells produce: $50 at the end of every wave.', { income: 50 }),
        t('Guard Dogs', 2300, '$150 more a wave ($200). Sees stealth zombies, stuns 20%, +4% reach.', { income: 150, detect: true, stun: 0.2, range: 0.04 }),
        t('Market Garden', 5500, '$300 more a wave ($500); slows by 40%.', { income: 300, slow: 0.4 }),
        t('Agri-Empire', 23000, '$300 more a wave ($800); soldiers in its range do +1 damage.', { income: 300, aura: { dmg: 1 } }),
      ] },
    ] },
  // Chemist: splashing flasks, all utility. Corrosion = zombies take more damage; Gel = slows and freezes; Alchemy = more cash.
  { cls: 'chemist', level: 2, cost: 450, dmg: 1, rate: 0.8, range: 0.38, targets: 1, crit: 0, splash: 0.06, desc: 'Throws flasks that splash a crowd. Its paths make zombies weaker, slower, or worth more cash.',
    paths: [
      { name: 'Corrosion', tiers: [
        t('Acid Flask', 250, '+1 damage and eats through armour.', { dmg: 1, ap: true }),
        t('Weakening Brew', 500, 'Splashed zombies take 15% more damage from everyone.', { mark: 0.15 }),
        t('Corrosive Cloud', 1700, '+2 damage; zombies take 30% more damage; leaves an acid cloud where it lands (3 a second).', { dmg: 2, mark: 0.3, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4, r: 0.08, dps: 3, slow: 0.1 } }),
        t('Aqua Regia', 5200, '+4 damage, bigger splash, double damage to big zombies; the cloud burns 8 a second.', { dmg: 4, splash: 0.03, bossDmg: 2, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4.5, r: 0.09, dps: 8, slow: 0.1 } }),
        t('Universal Solvent', 44000, '+12 damage; zombies take 60% more damage; triple damage to big ones; the cloud burns 20 a second.', { dmg: 12, mark: 0.6, bossDmg: 3, evo: 0, zone: { kind: 'gas', name: 'Solvent cloud', every: 4, dur: 5, r: 0.11, dps: 20, slow: 0.15 } }),
      ] },
      { name: 'Gel', tiers: [
        t('Sticky Goo', 200, 'Slows zombies by 20%.', { slow: 0.2 }),
        t('Bigger Flasks', 450, 'Bigger splash; slows by 35%.', { splash: 0.03, slow: 0.35 }),
        t('Cryo Gel', 1500, 'Slows by 50%. Throws a gel puddle at a spot you pick: zombies wade through at a third of their speed.', { slow: 0.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.08, slow: 0.65, aimed: true } }),
        t('Flash Set', 4200, 'Freezes 20% solid; ×1.5 fire rate; the puddle freezes a fifth of what steps in it.', { stun: 0.2, rate: 1.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.09, slow: 0.7, stun: 0.2, aimed: true } }),
        t('Total Lockdown', 34000, 'Slows by 75%, freezes 40%, and a huge puddle that freezes half of what steps in it.', { slow: 0.75, stun: 0.4, splash: 0.04, evo: 1, zone: { kind: 'frost', name: 'Lockdown', every: 7, dur: 7, r: 0.12, slow: 0.85, stun: 0.5, aimed: true } }),
      ] },
      { name: 'Alchemy', tiers: [
        t('Gold Dust', 300, 'Splashed zombies pay 10% more cash for every hit they take.', { bounty: 0.1 }),
        t('Longer Arm', 400, '+8% range, throws 20% faster.', { range: 0.08, rate: 1.2 }),
        t('Transmutation', 1000, 'Splashed zombies pay 30% more.', { bounty: 0.3 }),
        t('Midas Flask', 2750, 'They pay double; +2 damage.', { bounty: 1, dmg: 2 }),
        t("Philosopher's Stone", 48000, 'They pay double; +8 damage, a bigger splash and 30% faster throws.', { bounty: 1, dmg: 8, splash: 0.03, rate: 1.3 }),
      ] },
    ] },
  // Banker: income, and it never fights. Savings = cash every wave; Interest = a share of what you hold; Loan Shark = zombies in its range pay more.
  // Banker: the economy unit. Its prices and payouts follow a well-known tower defense's farm economy (owner
  // 2026-12-01): a $1,250 unit paying $80 a wave, a production path (120 / 160 / 320 / 1,500 / 6,000 a wave), a bank
  // path ($230 a wave plus 15% interest up to a ceiling) and a market path (320 / 1,120 / 4,000 a wave, with bounties).
  { cls: 'banker', level: 3, cost: 1250, dmg: 0, rate: 1, range: 0.3, targets: 0, crit: 0, income: 80, passive: true, desc: "Pays you $80 at the end of every wave. Doesn't fight.",
    paths: [
      { name: 'Savings', tiers: [
        t('Piggy Bank', 500, '$40 more a wave ($120).', { income: 40 }),
        t('Savings Account', 600, '$40 more a wave ($160).', { income: 40 }),
        t('Branch Office', 3000, '$160 more a wave ($320).', { income: 160, evo: 0 }),
        t('Investment Bank', 19000, '$1,180 more a wave ($1,500).', { income: 1180, evo: 0 }),
        t('Central Bank', 100000, '$4,500 more a wave ($6,000).', { income: 4500, evo: 0 }),
      ] },
      { name: 'Interest', tiers: [
        t('Interest', 300, 'Pays 5% of your cash every wave (up to $50).', { interest: { pct: 0.05, cap: 50 } }),
        t('Compound Interest', 800, '$20 more a wave; 8% of your cash, up to $150.', { income: 20, interest: { pct: 0.08, cap: 150 } }),
        t('Hedge Fund', 3500, '$130 more a wave ($230); 15% of your cash, up to $1,050.', { income: 130, interest: { pct: 0.15, cap: 1050 }, evo: 1 }),
        t('Offshore Accounts', 7500, '15% of your cash, up to $1,500.', { interest: { pct: 0.15, cap: 1500 }, evo: 1 }),
        t('Too Big to Fail', 100000, '15% of your cash, up to $6,000.', { interest: { pct: 0.15, cap: 6000 }, evo: 1 }),
      ] },
      { name: 'Loan Shark', tiers: [
        t('Protection Money', 250, 'Zombies in its range pay 10% more cash for every hit they take.', { bounty: 0.1 }),
        t('Bigger Territory', 200, '+8% range.', { range: 0.08 }),
        t('Debt Collector', 2700, '$240 more a wave ($320); zombies pay 20% more.', { income: 240, bounty: 0.2 }),
        t('Hostile Audit', 15000, '$800 more a wave ($1,120); zombies pay 30% more and take 15% more damage from everyone.', { income: 800, bounty: 0.3, mark: 0.15 }),
        t('Golden Parachute', 60000, '$2,880 more a wave ($4,000); zombies pay 50% more; +10% range.', { income: 2880, bounty: 0.5, range: 0.1 }),
      ] },
    ] },
  // Comms Specialist: never fights; makes everyone in its range better. Recon = sight, range, marked zombies; Tempo = fire rate; Firepower = damage.
  { cls: 'comms', level: 4, cost: 500, dmg: 0, rate: 1, range: 0.4, targets: 0, crit: 0, passive: true, aura: { rate: 1.1 }, desc: "A radio operator. Doesn't fight: every soldier in its range fires 10% faster.",
    paths: [
      { name: 'Recon', tiers: [
        t('Spotter Scope', 250, 'Soldiers in its range see stealth zombies.', { detect: true, aura: { detect: true } }),
        t('Field Antenna', 450, 'They get +6% range.', { aura: { range: 0.06, detect: true } }),
        t('Target Designator', 1800, 'Zombies in its range take 15% more damage from everyone; soldiers get +10% range.', { mark: 0.15, aura: { range: 0.1, detect: true }, evo: 0 }),
        t('Satellite Uplink', 5000, 'Zombies take 25% more damage; soldiers get +15% range.', { mark: 0.25, aura: { range: 0.15, detect: true }, evo: 0 }),
        t('Eye in the Sky', 36000, 'Zombies take 40% more damage; soldiers get +22% range; its own range grows by 20%.', { mark: 0.4, range: 0.2, aura: { range: 0.22, detect: true }, evo: 0 }),
      ] },
      { name: 'Tempo', tiers: [
        t('Clear Channel', 300, 'Soldiers in its range fire 18% faster.', { aura: { rate: 1.18 } }),
        t('Fire Orders', 700, 'They fire 26% faster.', { aura: { rate: 1.26 } }),
        t('Battle Rhythm', 2400, 'They fire 36% faster.', { aura: { rate: 1.36 }, evo: 1 }),
        t('Rapid Dispatch', 7000, 'They fire 50% faster.', { aura: { rate: 1.5 }, evo: 1 }),
        t('War Drums', 48000, 'They fire 70% faster.', { aura: { rate: 1.7 }, evo: 1 }),
      ] },
      { name: 'Firepower', tiers: [
        t('Ammo Runner', 500, 'Soldiers in its range do 10% more damage.', { aura: { dmgx: 1.1 } }),
        t('Signal Booster', 600, '+8% range.', { range: 0.08 }),
        t('Fire Direction', 2600, 'They do 25% more damage.', { aura: { dmgx: 1.25 } }),
        t('Heavy Ordnance', 7500, 'They do 40% more damage.', { aura: { dmgx: 1.4 } }),
        t('Supreme Command', 52000, 'They do 60% more damage and fire 20% faster.', { aura: { dmgx: 1.6, rate: 1.2 } }),
      ] },
    ] },
  // Engineer: builds things on the road. Traps = spike traps; Shredder = a grinder that drags zombies in; Sentry = a fast gun of its own.
  { cls: 'engineer', level: 3, cost: 500, dmg: 1, rate: 1.4, range: 0.32, targets: 1, crit: 0, desc: 'Fires a nail gun, and builds things on the road: traps, a shredder that drags zombies in, or a sentry gun.',
    paths: [
      { name: 'Traps', tiers: [
        t('Caltrops', 250, 'Builds caltrops at a spot you pick: each patch cuts 3 zombies (3 hits).', { zone: { kind: 'trap', name: 'Caltrops', every: 8, dur: 40, r: 0.035, dmg: 3, stun: 0.3, uses: 3, aimed: true } }),
        t('Spike Strip', 600, 'Each trap catches 5 zombies for 6 hits.', { zone: { kind: 'trap', name: 'Spike strip', every: 7, dur: 40, r: 0.035, dmg: 6, stun: 0.6, uses: 5, aimed: true } }),
        t('Bear Traps', 1800, 'Traps hold what they catch: 8 zombies, 16 hits, a long stun.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 6, dur: 40, r: 0.035, dmg: 16, stun: 1.6, uses: 8, aimed: true } }),
        t('Trap Factory', 5200, 'A trap every 4 s: 12 zombies, 40 hits.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 4, dur: 40, r: 0.04, dmg: 40, stun: 2, uses: 12, aimed: true } }),
        t('Death Trap', 42000, 'A trap every 3 s: 20 zombies, 120 hits.', { evo: 0, zone: { kind: 'trap', name: 'Death trap', every: 3, dur: 40, r: 0.045, dmg: 120, stun: 2.5, uses: 20, aimed: true } }),
      ] },
      { name: 'Shredder', tiers: [
        t('Rivet Gun', 200, '+1 damage and punches through armour.', { dmg: 1, ap: true }),
        t('Compressor', 450, 'Fires 30% faster; shoves zombies back.', { rate: 1.3, knock: 0.008 }),
        t('Shredder', 2200, 'Builds a shredder at a spot you pick: it drags zombies in and grinds them (6 a second).', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 9, dur: 5, r: 0.07, dps: 6, aimed: true } }),
        t('Industrial Shredder', 6500, 'A bigger shredder that grinds 16 a second.', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 8, dur: 6, r: 0.09, dps: 16, aimed: true } }),
        t('The Maw', 52000, 'It never stops: a huge shredder that grinds 50 a second.', { evo: 1, zone: { kind: 'shredder', name: 'The Maw', every: 7, dur: 7, r: 0.12, dps: 50, aimed: true } }),
      ] },
      { name: 'Sentry', tiers: [
        t('Tool Belt', 180, 'Fires 25% faster.', { rate: 1.25 }),
        t('Scrap Collector', 500, 'Sells scrap: $20 at the end of every wave.', { income: 20 }),
        t('Sentry Gun', 1700, 'Sets up a sentry gun: ×2 fire rate, +1 pierce, sees stealth zombies.', { rate: 2, targets: 1, detect: true }),
        t('Twin Sentry', 5000, '×1.8 fire rate, +2 damage.', { rate: 1.8, dmg: 2 }),
        t('Sentry Nest', 38000, '+6 damage, ×1.5 fire rate; soldiers in its range fire 20% faster.', { dmg: 6, rate: 1.5, aura: { rate: 1.2 } }),
      ] },
    ] },
  // Zoo Keeper: its attacks are animals. Birds = reach and many targets; Primates = heavy hits and stuns; Big Cats = crits and pounces.
  { cls: 'zoo', level: 4, cost: 600, dmg: 2, rate: 0.9, range: 0.42, targets: 1, crit: 0, desc: 'Sends trained animals at the zombies: birds for reach, apes for muscle, big cats for the kill.',
    paths: [
      { name: 'Birds', tiers: [
        t('Falcon', 250, 'A falcon: +8% range and it spots stealth zombies.', { range: 0.08, detect: true }),
        t('Hawk Pair', 600, 'Two hawks: +2 targets, 20% faster.', { targets: 2, rate: 1.2 }),
        t('Eagles', 2000, 'Eagles: +3 damage, +10% range.', { dmg: 3, range: 0.1, evo: 0 }),
        t('Condor Flock', 6000, 'A flock: +6 targets, ×1.5 attack speed.', { targets: 6, rate: 1.5, evo: 0 }),
        t('Thunderbird', 48000, '+12 damage; its strikes burst and stun 30%.', { dmg: 12, splash: 0.05, stun: 0.3, evo: 0 }),
      ] },
      { name: 'Primates', tiers: [
        t('Monkey', 250, 'A monkey: attacks 30% faster.', { rate: 1.3 }),
        t('Coconuts', 550, '+1 damage and a shove.', { dmg: 1, knock: 0.008 }),
        t('Gorilla', 2200, 'A gorilla: +5 damage, stuns 20%, breaks armour.', { dmg: 5, stun: 0.2, ap: true, evo: 1 }),
        t('Silverback', 6500, '+10 damage, a ground slam around the target, double damage to big zombies.', { dmg: 10, splash: 0.05, bossDmg: 2, evo: 1 }),
        t('King of the Jungle', 54000, '+30 damage, stuns 40%, four times the damage to big zombies.', { dmg: 30, stun: 0.4, bossDmg: 4, evo: 1 }),
      ] },
      { name: 'Big Cats', tiers: [
        t('Bobcat', 300, 'A bobcat: 15% crits.', { crit: 0.15 }),
        t('Lynx', 650, '+2 damage.', { dmg: 2 }),
        t('Tiger', 2400, 'A tiger: every 6 s it pounces for ×4.', { power: { every: 6, mult: 4 }, dmg: 2 }),
        t('Lion Pride', 7000, '+5 damage, +4 targets; the roar gives soldiers in its range +1 damage.', { dmg: 5, targets: 4, aura: { dmg: 1 } }),
        t('Sabretooth', 50000, '+20 damage, 30% more crits, kills 8% of what it hits outright; the pounce hits ×8.', { dmg: 20, crit: 0.3, execute: 0.08, power: { every: 5, mult: 8 } }),
      ] },
    ] },
  // Helicopter: hovers over a spot you pick and fights from there. Gunship = firepower; Support = boosts and supplies; Pursuit = speed and reach.
  { cls: 'heli', level: 5, cost: 1400, dmg: 1, rate: 3, range: 0.3, targets: 2, crit: 0, desc: 'You place its helipad; the helicopter itself flies anywhere on the map, chasing the zombies its targeting picks.',
    paths: [
      { name: 'Gunship', tiers: [
        t('Door Gunner', 500, 'Fires 30% faster.', { rate: 1.3 }),
        t('Rocket Pods', 1100, 'Small rockets: explosions around the target.', { splash: 0.04, blast: true }),
        t('Attack Chopper', 3800, 'A gunship: +2 damage, ×1.5 fire rate.', { dmg: 2, rate: 1.5, evo: 0 }),
        t('Tank Killer', 9500, '+5 damage, bigger blasts, double damage to big zombies.', { dmg: 5, splash: 0.03, bossDmg: 2, evo: 0 }),
        t('Sky Reaper', 72000, '+14 damage, ×1.6 fire rate, triple damage to big ones.', { dmg: 14, rate: 1.6, bossDmg: 3, evo: 0 }),
      ] },
      { name: 'Support', tiers: [
        t('Searchlight', 400, 'Sees stealth zombies.', { detect: true }),
        t('Supply Drop', 900, 'Drops a crate worth $40 at the end of every wave.', { income: 40 }),
        t('Command Chopper', 3000, 'A big twin-rotor: soldiers in range of its pad fire 20% faster with +8% range.', { aura: { rate: 1.2, range: 0.08, detect: true }, evo: 1 }),
        t('Air Lift', 9500, 'A supply crate every wave: $1,510 more ($1,550); soldiers in range of its pad do +1 damage.', { income: 1510, aura: { dmg: 1 }, evo: 1 }),
        t('Sky Fortress', 30000, 'A bigger crate: $2,950 more a wave ($4,500); they fire 40% faster and do +2 damage.', { income: 2950, aura: { rate: 1.4, dmg: 2 }, evo: 1 }),
      ] },
      { name: 'Pursuit', tiers: [
        t('Bigger Fuel Tank', 350, '+6% range.', { range: 0.06 }),
        t('Twin Guns', 800, '+2 pierce.', { targets: 2 }),
        t('Downdraft', 2600, 'The rotor wash shoves zombies back and slows them 20%.', { knock: 0.01, slow: 0.2 }),
        t('Razor Rotors', 7000, '+3 damage, +4 pierce.', { dmg: 3, targets: 4 }),
        t('Night Stalker', 52000, '+10 damage, 25% crits that hit ×4, kills 5% of what it hits outright.', { dmg: 10, crit: 0.25, critx: 2, execute: 0.05 }),
      ] },
    ] },
  // Plane: circles the spot you pick, strafing what it passes. Fighter = guns; Bomber = bombs; Cargo = a flying gun platform that pays.
  { cls: 'plane', level: 6, cost: 1200, dmg: 2, rate: 2, range: 0.24, targets: 2, crit: 0, desc: 'You place its hangar; the plane flies a route you choose (round its base, round the map, or a figure of eight), firing on zombies anywhere on the map.',
    paths: [
      { name: 'Fighter', tiers: [
        t('Twin Guns', 450, 'Fires 40% faster.', { rate: 1.4 }),
        t('Tracer Rounds', 900, '+1 damage; sees stealth zombies.', { dmg: 1, detect: true }),
        t('Jet Fighter', 3600, 'A jet: +3 damage, ×1.5 fire rate, and it flies much faster.', { dmg: 3, rate: 1.5, evo: 0 }),
        t('Homing Missiles', 9000, '+4 damage, explosions, double damage to big zombies.', { dmg: 4, splash: 0.05, blast: true, bossDmg: 2, evo: 0 }),
        t('Air Superiority', 68000, '+15 damage, ×1.5 fire rate, triple damage to big ones.', { dmg: 15, rate: 1.5, bossDmg: 3, evo: 0 }),
      ] },
      { name: 'Bomber', tiers: [
        t('Bomb Bay', 500, 'Small bombs: explosions around the target.', { splash: 0.05, blast: true }),
        t('Heavy Bombs', 1000, '+2 damage.', { dmg: 2 }),
        t('Heavy Bomber', 3800, 'A four-engine bomber: every 5 s a 15-hit bomb falls on what it is shooting.', { evo: 1, zone: { kind: 'bomb', name: 'Bomb run', every: 5, dur: 0, r: 0.1, dmg: 15 } }),
        t('Carpet Bombing', 9500, 'A 40-hit bomb every 4 s.', { evo: 1, zone: { kind: 'bomb', name: 'Carpet bombing', every: 4, dur: 0, r: 0.11, dmg: 40 } }),
        t('Flying Fortress', 72000, 'A 120-hit bomb every 3 s; +6 damage.', { dmg: 6, evo: 1, zone: { kind: 'bomb', name: 'Fortress raid', every: 3, dur: 0, r: 0.13, dmg: 120 } }),
      ] },
      { name: 'Cargo', tiers: [
        t('Wider Circuit', 350, 'Fires 10% faster.', { rate: 1.1 }),
        t('Air Drop', 900, 'Drops a crate worth $50 at the end of every wave.', { income: 50 }),
        t('Cargo Gunship', 3200, 'A fat cargo plane with guns out of the side: +2 damage, +4 pierce.', { dmg: 2, targets: 4 }),
        t('Supply Line', 7600, 'A supply drop every wave: $1,050 more ($1,100); ×1.5 fire rate.', { income: 1050, rate: 1.5 }),
        t('Sky Battleship', 60000, '+10 damage, ×2 fire rate, +6 pierce; $1,900 more a wave ($3,000).', { dmg: 10, rate: 2, targets: 6, income: 1900 }),
      ] },
    ] },
  // Cryo Trooper (owner 2026-12-01): the freeze unit. A short-range spray that slows everything it reaches and freezes
  // some of it solid. Deep Freeze locks a crowd down, Shatter makes frozen zombies take more damage (and hits hard
  // itself), Blizzard freezes a patch of road you pick. White, Grey and Purple zombies don't slow or freeze.
  { cls: 'cryo', level: 4, cost: 500, dmg: 1, rate: 0.6, range: 0.3, targets: 6, crit: 0, slow: 0.3, stun: 0.1, desc: 'Sprays freezing mist over up to 6 zombies: slows them by 30% and freezes one in ten solid for a moment.',
    paths: [
      { name: 'Deep Freeze', tiers: [
        t('Colder Mist', 300, 'Slows by 45%.', { slow: 0.45 }),
        t('Flash Freeze', 650, 'Freezes a quarter of what it hits.', { stun: 0.25 }),
        t('Cryo Cannon', 2200, 'Freezes 40%, +4 pierce, fires 30% faster.', { stun: 0.4, targets: 4, rate: 1.3, evo: 0 }),
        t('Whiteout', 7500, 'Slows by 65%, freezes 55%, +6 pierce.', { slow: 0.65, stun: 0.55, targets: 6, evo: 0 }),
        t('Ice Age', 45000, 'Slows by 80%, freezes 75%, +12 pierce, and stops even a boss for 1.5 seconds (then not again for 6).', { slow: 0.8, stun: 0.75, targets: 12, bossStun: 1.5, evo: 0 }),
      ] },
      { name: 'Shatter', tiers: [
        t('Ice Shards', 350, '+1 damage.', { dmg: 1 }),
        t('Brittle', 700, 'Chilled zombies take 15% more damage from everyone.', { mark: 0.15 }),
        t('Icicle Lance', 2600, '+3 damage and breaks armour.', { dmg: 3, ap: true, evo: 1 }),
        t('Shatter', 8500, '+6 damage; they take 30% more damage; double damage to big zombies.', { dmg: 6, mark: 0.3, bossDmg: 2, evo: 1 }),
        t('Glacier Breaker', 50000, '+25 damage, triple damage to big zombies; they take 50% more damage.', { dmg: 25, bossDmg: 3, mark: 0.5, evo: 1 }),
      ] },
      { name: 'Blizzard', tiers: [
        t('Wide Nozzle', 300, '+3 pierce.', { targets: 3 }),
        t('Long Hose', 500, '+8% range.', { range: 0.08 }),
        t('Ice Patch', 2400, 'Freezes a patch of road at a spot you pick: zombies crawl across it.', { zone: { kind: 'frost', name: 'Ice patch', every: 8, dur: 6, r: 0.08, slow: 0.6, aimed: true } }),
        t('Blizzard', 8000, 'A bigger patch that freezes a third of what steps on it; +6% range.', { range: 0.06, zone: { kind: 'frost', name: 'Blizzard', every: 7, dur: 6, r: 0.1, slow: 0.7, stun: 0.35, aimed: true } }),
        t('Permafrost', 40000, 'A huge patch that never thaws: slows by 85% and freezes half of what steps on it.', { zone: { kind: 'frost', name: 'Permafrost', every: 6, dur: 6, r: 0.13, slow: 0.85, stun: 0.5, aimed: true } }),
      ] },
    ] },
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
  cryo: { name: 'The Winter King', line: 'Ice age, glacier breaker and permafrost at once.' },
  plane: { name: 'The Ace of Aces', line: 'Air superiority, a flying fortress and a sky battleship.' },
};
export const ULT_MODS: Mods = { dmgMul: 2.5, rate: 1.25, range: 0.08 };
/** Reworked units (owner 2026-12-05, the Rifleman first): one Ultimate per path. It keeps the soldier's own build (the
 * path at 5 and the second path) and its look and gun, and adds that path's power instead of every path at 5. A player
 * can have one of each, so up to three of the same unit at Ultimate. Units not reworked yet also get one per path (the
 * path that reached 5), each with the old all-paths-at-5 power. Numbers are starting points. */
export const PATH_ULTS: Partial<Record<ClassId, { name: string; line: string; mods: Mods }[]>> = {
  rifle: [
    { name: 'Spec Ops', line: 'All-black special operations kit and the skull half mask. Keeps the marksman rifle and red tracers, and hits far harder.',
      mods: { dmgMul: 3, range: 0.06, targets: 2, crit: 0.1 } },
    { name: 'Army Ranger', line: 'Ranger kit, the machine gun and blue tracers, firing faster than ever.',
      mods: { rate: 1.8, dmgMul: 1.6, crit: 0.15, targets: 1 } },
    { name: 'The General', line: 'A commander’s uniform and the trusty rifle, with a huge aura that drives every soldier nearby.',
      mods: { dmgMul: 1.6, rate: 1.2, range: 0.08, aura: { dmgx: 1.5, rate: 1.4, range: 0.18, crit: 0.25, detect: true } } },
  ],
};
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
