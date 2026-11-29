// Tower defense rules: zombie types with set health, difficulties, soldiers and their three upgrade paths.
// Everything here is plain data (no rendering), so the co-op host can run the same rules later. See docs/td-design.md.
import type { ClassId, ZombieId } from '../model.ts';

// ---------- zombies ----------
export interface ZType {
  id: string; name: string; look: ZombieId;
  hp: number; speed: number; cash: number; lives: number;
  from: number;                    // first wave it can appear in
  scale?: number;
  /** When killed it bursts into this many crawlers. */
  burst?: number;
}
export const ZTYPES: ZType[] = [
  { id: 'shambler', name: 'Shambler', look: 'shambler', hp: 6, speed: 1, cash: 3, lives: 1, from: 1 },
  { id: 'crawler', name: 'Crawler', look: 'crawler', hp: 4, speed: 0.75, cash: 3, lives: 1, from: 3, scale: 0.9 },
  { id: 'runner', name: 'Runner', look: 'runner', hp: 5, speed: 1.8, cash: 6, lives: 1, from: 5 },
  { id: 'office', name: 'Office Zombie', look: 'office', hp: 14, speed: 1, cash: 6, lives: 1, from: 8 },
  { id: 'brute', name: 'Brute', look: 'brute', hp: 40, speed: 0.7, cash: 15, lives: 4, from: 12 },
  { id: 'spitter', name: 'Spitter', look: 'spitter', hp: 20, speed: 1, cash: 12, lives: 2, from: 18 },
  { id: 'farmer', name: 'Farmer', look: 'farmer', hp: 30, speed: 0.9, cash: 9, lives: 2, from: 22 },
  { id: 'bloater', name: 'Bloater', look: 'bloater', hp: 90, speed: 0.55, cash: 24, lives: 8, from: 25, burst: 4 },
  { id: 'courier', name: 'Courier', look: 'courier', hp: 18, speed: 2.1, cash: 9, lives: 2, from: 28 },
  { id: 'bouncer', name: 'Bouncer', look: 'bouncer', hp: 120, speed: 0.8, cash: 30, lives: 6, from: 32 },
  { id: 'labtech', name: 'Lab Tech', look: 'labtech', hp: 60, speed: 1, cash: 18, lives: 3, from: 36 },
  { id: 'juggernaut', name: 'Juggernaut', look: 'juggernaut', hp: 400, speed: 0.5, cash: 75, lives: 15, from: 45 },
  { id: 'athlete', name: 'Athlete', look: 'athlete', hp: 80, speed: 2.4, cash: 24, lives: 4, from: 50 },
  { id: 'sumo', name: 'Sumo', look: 'sumo', hp: 700, speed: 0.5, cash: 120, lives: 20, from: 55 },
  { id: 'plague', name: 'Plague Doctor', look: 'plague', hp: 250, speed: 0.9, cash: 54, lives: 10, from: 60 },
  { id: 'mutant', name: 'Mutant', look: 'mutant', hp: 4000, speed: 0.55, cash: 450, lives: 60, from: 90 },
  { id: 'abomination', name: 'Abomination', look: 'abomination', hp: 2000, speed: 0.4, cash: 270, lives: 40, from: 70 },
];
export const ztype = (id: string) => ZTYPES.find((z) => z.id === id)!;
/** Armoured zombies (from wave 15): ×3 health; only armour-piercing hits do full damage, others a third. */
export const ARMOUR = { from: 15, chance: 0.05, hp: 3, cash: 3, nonAp: 1 / 3 };
/** Feral (from 30) and Alpha (from 50) zombies: tougher, richer, worth more lives. */
export const FERAL = { from: 30, chance: 0.12, mult: 2.5 };
export const ALPHA = { from: 50, chance: 0.06, mult: 6 };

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
  /** Boosts soldiers within AURA_SLOTS slots (this one included). */
  aura?: { rate?: number; range?: number; dmg?: number };
}
export interface Tier { name: string; desc: string; cost: number; mods: Mods }
export interface Path { name: string; tiers: [Tier, Tier, Tier, Tier, Tier] }
export interface SoldierDef {
  cls: ClassId;
  /** Account level that unlocks it (progression arrives with XP; until then, level 1 soldiers are open). */
  level: number;
  cost: number; dmg: number; rate: number; range: number; targets: number; crit: number;
  splash?: number; knock?: number; ap?: boolean; burn?: number;
  desc: string;
  /** Not playable yet (its paths come in a later update). */
  soon?: boolean;
  paths?: [Path, Path, Path];
}
/** Soldiers within this many slots of an aura soldier get its boost. */
export const AURA_SLOTS = 1.5;
const t = (name: string, cost: number, desc: string, mods: Mods): Tier => ({ name, cost, desc, mods });

export const SOLDIERS: SoldierDef[] = [
  { cls: 'pistol', level: 1, cost: 200, dmg: 2, rate: 1.6, range: 0.42, targets: 1, crit: 0.05, desc: 'Cheap, quick and reliable.',
    paths: [
      { name: 'Rapid', tiers: [
        t('Hair Trigger', 150, 'Fires 40% faster.', { rate: 1.4 }),
        t('Extended Mags', 300, 'Fires 40% faster again.', { rate: 1.4 }),
        t('Akimbo', 750, 'A semi-auto pistol in each hand: twice the shots.', { rate: 2, evo: 1 }),
        t('Machine Pistols', 2800, 'Two full-auto machine pistols. ×2.5 fire rate, +1 damage.', { rate: 2.5, dmg: 1, evo: 1 }),
        t('Twin Auto Storm', 16000, 'Dual automatic machine pistols: a solid hose of lead. ×3 fire rate, +4 damage.', { rate: 3, dmg: 4, evo: 1 }),
      ] },
      { name: 'Heavy', tiers: [
        t('Hollow Points', 150, '+2 damage per shot.', { dmg: 2 }),
        t('Revolver', 400, 'Swaps to a revolver: +3 damage, punches through 1 more zombie, a bit slower.', { dmg: 3, targets: 1, rate: 0.75 }),
        t('.357 Magnum', 1200, 'Big hits (+6) that shove zombies back.', { dmg: 6, knock: 0.01 }),
        t('Desert Hawk .50', 4200, 'Huge single shots: +18 damage, pierces 2 more, ignores armour.', { dmg: 18, targets: 2, ap: true, evo: 0 }),
        t('Hand Cannon', 20000, 'One shot, one hole through the whole line: +80 damage, pierces 4 more.', { dmg: 80, targets: 4, knock: 0.025, evo: 0 }),
      ] },
      { name: 'Tactical', tiers: [
        t('Laser Sight', 120, '+8% range, +10% crit chance.', { range: 0.08, crit: 0.1 }),
        t('AP Rounds', 300, 'Armour-piercing: full damage to armoured zombies.', { ap: true }),
        t('Spotter', 1000, 'Calls targets: soldiers next to it get +8% range.', { aura: { range: 0.08 } }),
        t('Marked Target', 3500, 'Hit zombies are marked: they take 25% more damage from everyone.', { mark: 0.25 }),
        t('Quickdraw Legend', 15000, 'Soldiers next to it fire 40% faster; its own crits hit for ×4.', { aura: { rate: 1.4 }, crit: 0.25, critx: 2 }),
      ] },
    ] },
  { cls: 'bow', level: 1, cost: 320, dmg: 3, rate: 0.9, range: 0.75, targets: 2, crit: 0.15, desc: 'Long range; arrows pierce.',
    paths: [
      { name: 'Blast Bolts', tiers: [
        t('Broadheads', 150, '+2 damage.', { dmg: 2 }),
        t('Heavy Draw', 350, '+3 damage, +5% range.', { dmg: 3, range: 0.05 }),
        t('Explosive Tips', 1100, 'Bolts explode, hitting zombies around the target.', { splash: 0.08, evo: 0 }),
        t('Cluster Bolts', 4000, 'Bigger blasts, +8 damage.', { splash: 0.04, dmg: 8, evo: 0 }),
        t('Blast Bolts', 19000, 'Every bolt is a bomb: +40 damage, a much bigger blast.', { dmg: 40, splash: 0.06, evo: 0 }),
      ] },
      { name: 'Repeater', tiers: [
        t('Quick Nock', 150, 'Draws 30% faster.', { rate: 1.3 }),
        t('Speed Loader', 350, 'Draws 30% faster again.', { rate: 1.3 }),
        t('Repeater', 1100, 'A magazine-fed crossbow: ×2 fire rate, pierces 1 more.', { rate: 2, targets: 1, evo: 1 }),
        t('Auto Crossbow', 3800, '×1.8 fire rate, pierces 1 more.', { rate: 1.8, targets: 1, evo: 1 }),
        t('Bolt Storm', 18000, 'Bolts never stop: ×2.5 fire rate, +5 damage, pierces 3 more.', { rate: 2.5, dmg: 5, targets: 3, evo: 1 }),
      ] },
      { name: 'Trapper', tiers: [
        t('Barbed Arrows', 150, 'Hits slow zombies by 20%.', { slow: 0.2 }),
        t('Tracker', 300, '+8% range, +10% crit chance.', { range: 0.08, crit: 0.1 }),
        t('Snare Bolts', 1000, 'Hits slow zombies by 45%.', { slow: 0.45 }),
        t('Bear Traps', 3500, '15% chance to pin a zombie in place for a moment.', { stun: 0.15 }),
        t('Apex Trapper', 15000, 'Slows by 60%, pins 30% of the time, +20 damage.', { slow: 0.6, stun: 0.3, dmg: 20 }),
      ] },
    ] },
  { cls: 'shotgun', level: 1, cost: 380, dmg: 2, rate: 1, range: 0.2, targets: 3, crit: 0.05, knock: 0.005, desc: 'Short range; hits a crowd.',
    paths: [
      { name: "Dragon's Breath", tiers: [
        t('Incendiary Shells', 200, 'Sets zombies on fire (2 damage a second).', { burn: 2 }),
        t('Hotter Loads', 450, 'Fire does 4 a second, +1 damage.', { burn: 4, dmg: 1 }),
        t("Dragon's Breath", 1400, 'Fire does 8 a second and hits 1 more zombie; burning zombies take 20% more damage.', { burn: 8, targets: 1, mark: 0.2, evo: 0 }),
        t('Inferno Shells', 4800, 'Fire does 20 a second.', { burn: 20, evo: 0 }),
        t('Hellmouth', 22000, 'Fire does 80 a second and the blast hits 3 more zombies.', { burn: 80, targets: 3, evo: 0 }),
      ] },
      { name: 'Full Auto', tiers: [
        t('Pump Action', 180, 'Fires 30% faster.', { rate: 1.3 }),
        t('Drum Mag', 450, 'Fires 40% faster.', { rate: 1.4 }),
        t('Full Auto', 1300, 'A drum-fed auto shotgun: ×2 fire rate.', { rate: 2, evo: 1 }),
        t('Drum Fury', 4600, '×1.8 fire rate, +2 damage.', { rate: 1.8, dmg: 2, evo: 1 }),
        t('Street Sweeper', 21000, '×2.5 fire rate, +6 damage, hits 2 more zombies.', { rate: 2.5, dmg: 6, targets: 2, evo: 1 }),
      ] },
      { name: 'Breacher', tiers: [
        t('Slugs', 150, '+2 damage, a bigger shove.', { dmg: 2, knock: 0.01 }),
        t('Wide Choke', 350, 'Hits 2 more zombies.', { targets: 2 }),
        t('Breaching Rounds', 1100, 'Ignores armour; shoves zombies well back.', { ap: true, knock: 0.02 }),
        t('Concussion', 3800, '20% chance to stun.', { stun: 0.2 }),
        t('Door Kicker', 16000, 'Every blast hurls zombies back, stuns 40% of the time, +30 damage.', { knock: 0.045, stun: 0.4, dmg: 30 }),
      ] },
    ] },
  { cls: 'rifle', level: 1, cost: 500, dmg: 1, rate: 5, range: 0.6, targets: 1, crit: 0.08, desc: 'Fast fire at medium range.',
    paths: [
      { name: 'Battle Rifle', tiers: [
        t('Bigger Rounds', 150, '+1 damage.', { dmg: 1 }),
        t('Marksman Scope', 300, '+10% range.', { range: 0.1 }),
        t('Battle Rifle', 1300, 'Big rounds: +5 damage, pierces 1 more, slower.', { dmg: 5, targets: 1, rate: 0.55, evo: 0 }),
        t('DMR', 4400, '+12 damage, pierces 1 more, ignores armour.', { dmg: 12, targets: 1, ap: true, evo: 0 }),
        t('Line Breaker', 20000, '+50 damage, pierces 4 more.', { dmg: 50, targets: 4, evo: 0 }),
      ] },
      { name: 'Cryo', tiers: [
        t('Chilled Rounds', 200, 'Hits slow zombies by 15%.', { slow: 0.15 }),
        t('Frost Mag', 450, 'Slows by 25%, fires 20% faster.', { slow: 0.25, rate: 1.2 }),
        t('Cryo Rounds', 1400, 'Freezing rounds: slow by half.', { slow: 0.5, evo: 1 }),
        t('Flash Freeze', 4400, '10% chance to freeze a zombie solid for a moment, +1 damage.', { stun: 0.1, dmg: 1, evo: 1 }),
        t('Absolute Zero', 19000, 'Slows by 70%, freezes 25% of the time, +8 damage, ×1.5 fire rate.', { slow: 0.7, stun: 0.25, dmg: 8, rate: 1.5, evo: 1 }),
      ] },
      { name: 'Squad Leader', tiers: [
        t('Quick Reload', 150, 'Fires 25% faster.', { rate: 1.25 }),
        t('Comms', 350, 'Soldiers next to it get +6% range.', { aura: { range: 0.06 } }),
        t('Squad Leader', 1200, 'Soldiers next to it fire 15% faster.', { aura: { rate: 1.15 } }),
        t('Fire Discipline', 4000, 'Soldiers next to it get +1 damage.', { aura: { dmg: 1 } }),
        t('Legendary Sergeant', 17000, 'Soldiers next to it fire 35% faster and get +3 damage.', { aura: { rate: 1.35, dmg: 3 } }),
      ] },
    ] },
  { cls: 'sniper', level: 2, cost: 550, dmg: 12, rate: 0.45, range: 1, targets: 1, crit: 0.3, ap: true, desc: 'Covers the whole road; ignores armour.',
    paths: [
      { name: 'Anti-Materiel', tiers: [
        t('Full Metal Jacket', 250, '+8 damage.', { dmg: 8 }),
        t('Large Caliber', 600, '+15 damage.', { dmg: 15 }),
        t('Anti-Materiel', 2000, 'A .50 cal: +40 damage, passes through 2 more zombies and shoves them back.', { dmg: 40, targets: 2, knock: 0.02, evo: 0 }),
        t('Railbreaker Rounds', 6500, '+120 damage, pierces 1 more.', { dmg: 120, targets: 1, evo: 0 }),
        t('Mile-Long Shot', 24000, 'One shot, one street: +500 damage, pierces 3 more.', { dmg: 500, targets: 3, evo: 0 }),
      ] },
      { name: 'Marksman', tiers: [
        t('Bolt Polish', 200, 'Fires 30% faster.', { rate: 1.3 }),
        t('Semi-Auto', 600, 'Fires 60% faster.', { rate: 1.6 }),
        t('Designated Marksman', 2000, 'A semi-auto sniper: ×2.2 fire rate.', { rate: 2.2, evo: 1 }),
        t('Suppressor Kit', 6500, '×1.8 fire rate, +10 damage.', { rate: 1.8, dmg: 10, evo: 1 }),
        t('Ghost Squad', 23000, 'Three times the shots, +40 damage.', { rate: 3, dmg: 40, evo: 1 }),
      ] },
      { name: 'Overwatch', tiers: [
        t('Spotter Scope', 200, '+10% crit chance.', { crit: 0.1 }),
        t('Headshots', 700, '8% chance to kill any zombie outright (not bosses).', { execute: 0.08 }),
        t('Boss Hunter', 2200, 'Double damage to bosses.', { bossDmg: 2 }),
        t('Overwatch', 7000, '15% headshot chance; crits hit for ×3.', { execute: 0.15, critx: 1 }),
        t('Kill Confirmed', 22000, '25% headshot chance; ×4 damage to bosses.', { execute: 0.25, bossDmg: 4 }),
      ] },
    ] },
  { cls: 'flamer', level: 3, cost: 700, dmg: 1, rate: 8, range: 0.2, targets: 4, crit: 0, burn: 3, desc: 'Burns a crowd up close.',
    paths: [
      { name: 'Napalm', tiers: [
        t('Sticky Fuel', 250, 'Fire does 6 a second.', { burn: 6 }),
        t('Napalm', 700, 'Fire does 12 a second and splashes.', { burn: 12, splash: 0.05 }),
        t('Napalm Cannon', 2200, 'Lobs napalm further: fire does 25 a second, +10% range, bigger splash.', { burn: 25, splash: 0.03, range: 0.1, evo: 0 }),
        t('Firebomb', 7000, 'Fire does 60 a second.', { burn: 60, splash: 0.02, evo: 0 }),
        t('Inferno Lobber', 26000, 'Fire does 200 a second over a wide area.', { burn: 200, splash: 0.04, evo: 0 }),
      ] },
      { name: 'Plasma', tiers: [
        t('High Pressure', 250, '+5% range.', { range: 0.05 }),
        t('Wide Nozzle', 600, 'Reaches 2 more zombies.', { targets: 2 }),
        t('Plasma Torch', 2000, 'A blue jet: +3 damage, 2 more zombies.', { dmg: 3, targets: 2, evo: 1 }),
        t('Blue Flame', 6500, '+8 damage, fires 50% faster.', { dmg: 8, rate: 1.5, evo: 1 }),
        t('Sun Torch', 24000, '+30 damage, reaches 4 more zombies.', { dmg: 30, targets: 4, evo: 1 }),
      ] },
      { name: 'Firestarter', tiers: [
        t('Accelerant', 200, 'Burnt zombies take 15% more damage from everyone.', { mark: 0.15 }),
        t('Hot Coals', 600, 'Fire does 8 a second.', { burn: 8 }),
        t('Firestarter', 2000, 'Soldiers next to it get +2 damage.', { aura: { dmg: 2 } }),
        t('Scorched Earth', 6500, 'Fire does 20 a second and slows by 30%.', { burn: 20, slow: 0.3 }),
        t('Phoenix Squad', 22000, 'Soldiers next to it fire 30% faster and get +5 damage.', { aura: { rate: 1.3, dmg: 5 } }),
      ] },
    ] },
  { cls: 'grenade', level: 4, cost: 800, dmg: 8, rate: 0.7, range: 0.65, targets: 1, crit: 0.05, splash: 0.1, desc: 'Explosive splash.',
    paths: [
      { name: 'Thumper', tiers: [
        t('Bigger Shells', 300, '+6 damage.', { dmg: 6 }),
        t('Wide Blast', 700, 'Bigger blasts.', { splash: 0.03 }),
        t('Thumper', 2300, 'Heavy shells: +20 damage, throws zombies back.', { dmg: 20, knock: 0.02, evo: 0 }),
        t('HE Shells', 7500, '+60 damage, bigger blasts.', { dmg: 60, splash: 0.03, evo: 0 }),
        t('Earthshaker', 27000, '+250 damage, huge blasts that stun 30% of the time.', { dmg: 250, splash: 0.05, stun: 0.3, evo: 0 }),
      ] },
      { name: 'Auto Launcher', tiers: [
        t('Fast Reload', 300, 'Fires 40% faster.', { rate: 1.4 }),
        t('Drum', 700, 'Fires 40% faster again.', { rate: 1.4 }),
        t('Auto Launcher', 2300, 'A revolving drum: ×2 fire rate.', { rate: 2, evo: 1 }),
        t('Belt Fed', 7500, '×1.8 fire rate, +8 damage.', { rate: 1.8, dmg: 8, evo: 1 }),
        t('Grenade Storm', 26000, '×2.5 fire rate, +30 damage.', { rate: 2.5, dmg: 30, evo: 1 }),
      ] },
      { name: 'Demolition', tiers: [
        t('Cluster', 250, '+3 damage.', { dmg: 3 }),
        t('Sticky Grenades', 700, 'Blasts slow zombies by 30%.', { slow: 0.3 }),
        t('Concussion', 2200, '20% chance to stun.', { stun: 0.2 }),
        t('Shrapnel', 7000, 'Hit zombies take 20% more damage from everyone; bigger blasts.', { mark: 0.2, splash: 0.02 }),
        t('Carpet Bomber', 24000, '+80 damage, stuns 35% of the time, bigger blasts.', { dmg: 80, stun: 0.35, splash: 0.04 }),
      ] },
    ] },
  { cls: 'mg', level: 5, cost: 900, dmg: 1, rate: 12, range: 0.5, targets: 1, crit: 0.05, desc: 'A wall of lead.',
    paths: [
      { name: 'Minigun', tiers: [
        t('Oiled Belt', 300, 'Fires 30% faster.', { rate: 1.3 }),
        t('Spin-Up', 800, 'Fires 40% faster.', { rate: 1.4 }),
        t('Minigun', 2500, 'Six spinning barrels: ×2.5 fire rate.', { rate: 2.5, evo: 0 }),
        t('Twin Barrels', 8000, '×1.8 fire rate, +1 damage.', { rate: 1.8, dmg: 1, evo: 0 }),
        t('Bullet Hose', 28000, '×2.5 fire rate, +5 damage.', { rate: 2.5, dmg: 5, evo: 0 }),
      ] },
      { name: 'Heavy MG', tiers: [
        t('.30 Cal', 300, '+1 damage.', { dmg: 1 }),
        t('Tripod', 800, '+10% range, +1 damage.', { range: 0.1, dmg: 1 }),
        t('Heavy MG', 2500, 'Big rounds: +4 damage, pierce 1 more, shove the line back.', { dmg: 4, targets: 1, knock: 0.005, evo: 1 }),
        t('AP Belt', 8000, '+8 damage, ignores armour.', { dmg: 8, ap: true, evo: 1 }),
        t('Fifty Cal Fury', 28000, '+30 damage, pierces 2 more.', { dmg: 30, targets: 2, evo: 1 }),
      ] },
      { name: 'Suppression', tiers: [
        t('Tracers', 250, '+10% crit chance.', { crit: 0.1 }),
        t('Pinning Fire', 800, 'Hits slow by 20%.', { slow: 0.2 }),
        t('Suppression', 2500, 'Slows by 35%; soldiers next to it get +5% range.', { slow: 0.35, aura: { range: 0.05 } }),
        t('Beaten Zone', 8000, '10% chance to pin a zombie in place.', { stun: 0.1 }),
        t('Lockdown', 25000, 'Slows by 55%, pins 25% of the time, +4 damage.', { slow: 0.55, stun: 0.25, dmg: 4 }),
      ] },
    ] },
  { cls: 'drone', level: 6, cost: 1000, dmg: 4, rate: 1.6, range: 0.9, targets: 1, crit: 0.15, desc: 'Drones reach almost anywhere.',
    paths: [
      { name: 'Kamikaze', tiers: [
        t('Bigger Payload', 300, '+4 damage.', { dmg: 4 }),
        t('Splash Charges', 800, 'Drones explode on impact.', { splash: 0.06 }),
        t('Kamikaze Swarm', 2600, '+12 damage, bigger blasts.', { dmg: 12, splash: 0.03, evo: 0 }),
        t('Thermobaric', 8500, '+40 damage; blasts set zombies on fire (20 a second).', { dmg: 40, burn: 20, evo: 0 }),
        t('Doomsday Swarm', 30000, '+150 damage, huge blasts.', { dmg: 150, splash: 0.05, evo: 0 }),
      ] },
      { name: 'Laser', tiers: [
        t('Overclock', 300, 'Fires 30% faster.', { rate: 1.3 }),
        t('Twin Emitters', 800, 'Fires 50% faster.', { rate: 1.5 }),
        t('Laser Drones', 2600, 'Rapid laser bolts: ×2 fire rate, +2 damage.', { rate: 2, dmg: 2, evo: 1 }),
        t('Focus Lens', 8500, '+10 damage, +15% crit chance.', { dmg: 10, crit: 0.15, evo: 1 }),
        t('Death Ray Fleet', 30000, '×2 fire rate, +40 damage, hits 2 more zombies.', { rate: 2, dmg: 40, targets: 2, evo: 1 }),
      ] },
      { name: 'Recon', tiers: [
        t('Optics', 250, '+10% crit chance.', { crit: 0.1 }),
        t('Recon Link', 800, 'Soldiers next to it get +8% range.', { aura: { range: 0.08 } }),
        t('Target Painter', 2600, 'Hit zombies take 20% more damage from everyone.', { mark: 0.2 }),
        t('Sky Spotter', 8000, 'Soldiers next to it get +2 damage.', { aura: { dmg: 2 } }),
        t('Eye in the Sky', 25000, 'Soldiers next to it fire 30% faster, +10% range, +3 damage.', { aura: { rate: 1.3, range: 0.1, dmg: 3 } }),
      ] },
    ] },
  { cls: 'rail', level: 8, cost: 1200, dmg: 20, rate: 0.5, range: 0.8, targets: 4, crit: 0.25, ap: true, desc: 'A beam through a line; ignores armour.',
    paths: [
      { name: 'Gauss', tiers: [
        t('Capacitors', 400, '+15 damage.', { dmg: 15 }),
        t('Longer Rails', 900, 'Pierces 2 more.', { targets: 2 }),
        t('Gauss Cannon', 3000, 'A colossal slug: +60 damage, pierces 3 more.', { dmg: 60, targets: 3, evo: 0 }),
        t('Tungsten Slugs', 9500, '+200 damage.', { dmg: 200, evo: 0 }),
        t('Mass Driver', 34000, '+800 damage, pierces 6 more.', { dmg: 800, targets: 6, evo: 0 }),
      ] },
      { name: 'Pulse', tiers: [
        t('Quick Charge', 400, 'Fires 40% faster.', { rate: 1.4 }),
        t('Cooling Fins', 900, 'Fires 40% faster again.', { rate: 1.4 }),
        t('Pulse Rail', 3000, 'Rapid pulses: ×2.5 fire rate.', { rate: 2.5, evo: 1 }),
        t('Capacitor Bank', 9500, '×1.8 fire rate, +20 damage.', { rate: 1.8, dmg: 20, evo: 1 }),
        t('Pulse Storm', 32000, '×2.5 fire rate, +80 damage.', { rate: 2.5, dmg: 80, evo: 1 }),
      ] },
      { name: 'Overcharge', tiers: [
        t('Ion Trail', 350, 'Hits slow by 20%.', { slow: 0.2 }),
        t('Static', 900, '10% chance to stun.', { stun: 0.1 }),
        t('Overcharge', 3000, 'Double damage to bosses.', { bossDmg: 2 }),
        t('Ion Storm', 9500, 'Hit zombies take 25% more damage from everyone.', { mark: 0.25 }),
        t('Singularity', 30000, '×3 damage to bosses, stuns 30% of the time, +100 damage.', { bossDmg: 3, stun: 0.3, dmg: 100 }),
      ] },
    ] },
  { cls: 'mortar', level: 7, cost: 1100, dmg: 14, rate: 0.35, range: 0.85, targets: 1, crit: 0.05, splash: 0.12, desc: 'Shells anywhere on the road.',
    paths: [
      { name: 'Heavy Artillery', tiers: [
        t('Bigger Shells', 400, '+10 damage.', { dmg: 10 }),
        t('HE Fill', 900, 'Bigger blasts.', { splash: 0.03 }),
        t('Heavy Artillery', 3000, 'Massive shells: +40 damage, knock zombies back.', { dmg: 40, knock: 0.03, evo: 0 }),
        t('Bunker Buster', 9500, '+150 damage, ignores armour.', { dmg: 150, ap: true, evo: 0 }),
        t('Howitzer Battery', 34000, '+600 damage, huge blasts.', { dmg: 600, splash: 0.06, evo: 0 }),
      ] },
      { name: 'Rocket Barrage', tiers: [
        t('Quick Load', 400, 'Fires 40% faster.', { rate: 1.4 }),
        t('Twin Tubes', 900, 'Fires 50% faster.', { rate: 1.5 }),
        t('Rocket Barrage', 3000, 'Volleys of rockets: ×3 fire rate.', { rate: 3, evo: 1 }),
        t('Ripple Fire', 9500, '×1.8 fire rate, +15 damage.', { rate: 1.8, dmg: 15, evo: 1 }),
        t('Rocket Rain', 32000, '×2.5 fire rate, +60 damage, bigger blasts.', { rate: 2.5, dmg: 60, splash: 0.03, evo: 1 }),
      ] },
      { name: 'Gas Shells', tiers: [
        t('Smoke', 300, 'Blasts slow by 20%.', { slow: 0.2 }),
        t('Tear Gas', 900, 'Blasts slow by 35%.', { slow: 0.35 }),
        t('Gas Shells', 3000, 'Poison: 20 damage a second.', { burn: 20 }),
        t('Nerve Gas', 9500, 'Poison does 70 a second; 10% chance to stun.', { burn: 70, stun: 0.1 }),
        t('Plague Barrage', 30000, 'Poison does 250 a second and slows by half.', { burn: 250, slow: 0.5 }),
      ] },
    ] },
  { cls: 'tesla', level: 10, cost: 1300, dmg: 6, rate: 1.6, range: 0.3, targets: 3, crit: 0.1, desc: 'Lightning that chains between zombies.',
    paths: [
      { name: 'Storm Caller', tiers: [
        t('Bigger Coils', 400, '+4 damage.', { dmg: 4 }),
        t('Arc Length', 900, 'Chains to 1 more zombie, +5% range.', { targets: 1, range: 0.05 }),
        t('Storm Caller', 3000, 'Huge bolts: +15 damage, chain to 3 more.', { dmg: 15, targets: 3, evo: 0 }),
        t('Thunderhead', 9500, '+50 damage, chain to 2 more.', { dmg: 50, targets: 2, evo: 0 }),
        t('Wrath of Zeus', 34000, '+200 damage, chain to 5 more.', { dmg: 200, targets: 5, evo: 0 }),
      ] },
      { name: 'Arc Lancer', tiers: [
        t('Fast Discharge', 400, 'Fires 40% faster.', { rate: 1.4 }),
        t('Capacitors', 900, 'Fires 40% faster again.', { rate: 1.4 }),
        t('Arc Lancer', 3000, 'Rapid zaps that leave zombies crawling: ×2.2 fire rate, slow 60%.', { rate: 2.2, slow: 0.6, evo: 1 }),
        t('Overload', 9500, '20% chance to stun, +10 damage.', { stun: 0.2, dmg: 10, evo: 1 }),
        t('Lightning Lance', 32000, '×2.5 fire rate, +40 damage, stuns 30% of the time.', { rate: 2.5, dmg: 40, stun: 0.3, evo: 1 }),
      ] },
      { name: 'Power Grid', tiers: [
        t('Grounding', 300, 'Ignores armour.', { ap: true }),
        t('Conductive', 900, 'Hit zombies take 15% more damage from everyone.', { mark: 0.15 }),
        t('Power Grid', 3000, 'Soldiers next to it fire 20% faster.', { aura: { rate: 1.2 } }),
        t('Supercharge', 9500, 'Soldiers next to it get +3 damage.', { aura: { dmg: 3 } }),
        t('Tesla Network', 30000, 'Soldiers next to it fire 40% faster and get +6 damage.', { aura: { rate: 1.4, dmg: 6 } }),
      ] },
    ] },
];
export const soldierDef = (c: ClassId) => SOLDIERS.find((s) => s.cls === c)!;
/** Roster groups. */
export const CATEGORIES: { id: string; name: string; color: string; cls: ClassId[] }[] = [
  { id: 'infantry', name: 'Infantry', color: '#4fd27a', cls: ['pistol', 'bow', 'shotgun', 'rifle'] },
  { id: 'heavy', name: 'Heavy', color: '#ff8a3c', cls: ['sniper', 'grenade', 'mg', 'mortar'] },
  { id: 'tech', name: 'Tech', color: '#5ab4ff', cls: ['flamer', 'drone', 'rail', 'tesla'] },
];
/** Soldier XP to unlock tiers 3, 4 and 5 of a path (tiers 1–2 are always open), scaled up for pricier soldiers. */
export const unlockXp = (c: ClassId, tier: number) => Math.round([0, 0, 400, 1500, 6000][tier] * Math.max(1, (soldierDef(c).cost / 300) ** 0.4) / 10) * 10;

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
