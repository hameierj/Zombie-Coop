// The battlefield, drawn with generated 16-bit pixel art (see art.ts). Everything is laid out on an "art pixel"
// grid: 1 art pixel = `px` device pixels, chosen from the field size, so sprites stay crisp on a laptop, an iPhone,
// or an iPhone Duo folded or unfolded. Resizing (rotate/fold) re-maps every unit mid-fight.
//
// Wave survival (WAVES, see waves.ts): zombies come in numbered waves with a break between them, at the wave's tier.
// Every 10th wave ends with a boss. Zombies that reach the barricade damage the base; when it falls the run is over.
// (The idle game's endless stream and optional hordes are still here, unused while WAVES is on.)
import { showRanges, skipAnims } from '../core/prefs';
import { titleUp } from '../ui/title.ts';
import { overlayUp } from '../ui/unlocks.ts';
import { coachUp } from '../ui/tutorial.ts';
import Phaser from 'phaser';
import * as M from '../core/model.ts';
import type { ClassId, Gun, SpecialId, VarietyId, ZombieId } from '../core/model.ts';
import { game, WAVES } from '../core/state.ts';
import * as W from '../core/waves.ts';
import { log } from '../core/log.ts';
import { run, TD, COLS, ROWS, SLOTS, AUTO_DELAY, PLAYER_COLORS, type Placed , slotDist , TOWER_SLOT, towerOf, towerSlots , AURA_UNIT, auraUnits } from '../core/td/run.ts';
/** Most spike traps one soldier can have out (they stay until used up). */
const TRAP_MAX = 28;
import { BOSS_STUN_REST, ztype, rbe, GREEN_SPEED, GREEN_TINT, gadgetDef , AURA_SLOTS , JUNK_HP, AIM_REACH, MIN_AIM, FLYERS, soldierDef, type ZoneDef } from '../core/td/data.ts';
import { heroDef, abilityName, heroTiers } from '../core/td/heroes.ts';
import { NVG_PERK } from '../core/td/knowledge.ts';
import { MW, MH, ROAD_HW, SPOT_R, RANGE_UNITS, DIST_UNITS, isSpot, slotSpot, spotSlot, roadPoint, nearest, along, zoneRects, mazeDef, inTunnel, openRoads, HIGH_RANGE, paceAt, fogAt, sightClear, clearAt, clearList, setWideArt, shapeMid, inShapes, flooded, inFlood, onHigh, highOf, tallOf, SEARCH_LEN, SEARCH_HALF, SEARCH_SPIN, STORM_EVERY, STORM_R, STORM_DMG, STORM_BIG, STORM_STUN_R, STORM_STUN, ROD_R, GRAVE_SHARE, type Maze, type Pt } from '../core/td/maze.ts';
import { drawMaze, mazeArtReady } from './mazeart.ts';
import { gearBody, gearGun, gearVehicle } from './gear.ts';
import { artCanvas, artImg, artMeta, onArt, preloadArt, unitArt, heroArt, zombieArt, refHeight, type ArtMeta } from './artlib.ts';
import { BOSS_CASH, cashRate, waveDef, type Stats, type WaveDef } from '../core/td/rules.ts';

/** Every zombie gets an id, so co-op guests can match the host's snapshots to the zombies they draw. */
let zidSeq = 0;
const BOSS_KINDS = Object.keys(M.BOSSES) as M.BossKind[];
/** One zombie in a co-op snapshot: id, look, road position (×1000), lane (×100), health left (×1000), flags
 * (1 boss, 2 armoured, 4/8 Feral/Alpha, 16 fog), full health, boss kind (index) or -1. */
export type SnapZ = [number, string, number, number, number, number, number, number];
/** Tower defense Iron Juggernaut: its health as a share of a normal boss's, and its armour pool as a share of that health
 * (armour takes half damage, so the fight is TD_JUG_HP × (1 + 2 × TD_JUG_ARMOUR) = 1.05 normal bosses long). */
/** The train (map features): warning seconds before it comes, seconds to run the line, its length and height in map
 * units, levels it knocks off an ordinary zombie, and the share of a big one's health. Bosses shrug it off. */
const TRAIN_WARN = 3, TRAIN_SECS = 2.6, TRAIN_LEN = 600, TRAIN_H = 92, TRAIN_DMG = 40, TRAIN_BIG = 0.2;
const TD_JUG_HP = 0.7, TD_JUG_ARMOUR = 0.25;
/** The least time a boss with speed factor 1 spends walking a maze road (see `tdBossPace`). */
const TD_BOSS_SECONDS = 90;
export interface Snap { ph: string; sp: number; w: { n: number; i: number; t: number; bo: boolean; bd: boolean }; z: SnapZ[]; ar?: [number, number][] }
import { fmtInt, fmtLn } from '../core/format.ts';
import * as sfx from '../audio/sfx.ts';
import { drawCity } from './city.ts';
import { fxTextures } from './fxtex.ts';
import { buildArt, type GroundTheme, GUN_H, GUN_W, HERO_GRIP, HERO_H, HERO_W, RARITY_TRIM, RES, VEH_W, ZOMBIE_FRAMES, ZOMBIE_H, TD_ZOMBIE_FRAMES, tdZombie } from './art.ts';

const C = M.CONFIG;
const FONT = '"Lilita One", system-ui, sans-serif';
const ART_SHORT_SIDE = 400;  // art pixels across the field's short side (bigger = more zoomed out)
const MAX_AMBIENT = 110;     // cap on stream zombies alive at once
const MAX_TEXTS = 36;
const NUM_FONT = '"Saira Condensed", "Arial Narrow", sans-serif';
/** A Sniper headshot on a boss (which can't be killed outright) hits for this many times the shot's damage. */
const BOSS_HEADSHOT = 10;
/** Painted soldiers and zombies are drawn this much taller than the code-drawn ones were (the art reads better a bit bigger). */
const ART_SOLDIER = 1.45, ART_ZOMBIE = 1.12;
/** At most this many zombies walk on a bending mesh at once; any more use the plain picture (crowded late waves). */
const ZWALK_MAX = 150;
/** Every zombie and boss picture, loaded when the battle starts so nothing pops in mid-wave. */
const ZOMBIE_ART = [1, 2, 3, 4, 5].map((l) => `z/green${l}`).concat(['yellow', 'burrower', 'red', 'black', 'white', 'purple', 'grey', 'bloater', 'brute', 'juggernaut', 'abomination'].map((k) => `z/${k}`),
  ['exploder', 'leaper', 'titan', 'brood', 'screamer', 'juggernaut'].map((k) => `boss/${k}`));
/** Shared textures re-skinned with painted art: texture key → [art, how much of the canvas it fills]. */
const SKINS: Record<string, [string, number]> = {
  muzzle: ['fx/muzzle', 1.1], boom: ['fx/boom', 1], arrow: ['p/arrow', 1], grenade: ['p/grenade', 1], shell: ['p/shell', 1], coin: ['p/coin', 1.2],
  'drone-bot': ['p/drone', 1.1], 'pet-bird': ['p/eagle', 1.15], 'pet-ape': ['p/ape', 1.15], 'pet-cat': ['p/tiger', 1.15], shard: ['p/shard', 1],
  'fx-fire1': ['fx/flame', 1], 'fx-fire2': ['fx/flame', 0.9], 'fx-fire3': ['fx/flame', 0.8], 'fx-spark': ['fx/spark', 1],
  'fx-smoke0': ['fx/smoke', 1], 'fx-smoke1': ['fx/smoke', 1], 'fx-smoke2': ['fx/smoke', 1], 'fx-gas': ['fx/gas', 1],
};
const MAX_PARTS = 700;
/** Safety caps for soft lights and flame puffs (drawn at half resolution, so these are generous). */
const MAX_GLOWS = 90;
const MAX_FIRE = 420;
/** Soft additive effects (lights, fire, flames) are drawn into a buffer at 1/LO_DIV resolution, then added over the scene in one
 * pass: they're blurry glows anyway, so they look the same at a quarter of the drawing cost. */
const LO_DIV = 2;
/** FPS Stability (Settings): 0 = every effect, 1–3 = progressively fewer particles, lights, gore, floating numbers and
 * tracers, and no screen shake from 2. Purely cosmetic: damage, kills and DNA are unaffected. Set from main.ts. */
let fxLevel = 0;
export const setFxLevel = (l: number) => { fxLevel = Math.max(0, Math.min(3, l)); };
export const getFxLevel = () => fxLevel;
const FX_KEEP = [1, 0.6, 0.35, 0.15];      // share of cosmetic puffs (smoke, gas, debris, blood, sparks) still drawn
const FX_CAP = [1, 0.5, 0.28, 0.14];       // particle / tracer / text caps
const FX_GLOW = [1, 0.6, 0.3, 0];          // soft lights
const FX_STAMP = [1, 1, 0.5, 0.2];         // gore decals left on the street
// From level 1 the little one-off animations go static: headshot skulls and loot crates just appear and vanish in place,
// damage numbers skip their pop-in; from 2 killed / shredded zombies vanish instead of toppling. Damage numbers thin out:
const FX_TEXT_GAP = [0.2, 0.35, 0.6, Infinity];   // seconds between normal hit numbers (none at level 3)
const FX_CRIT_GAP = [0.12, 0.15, 0.25, 0.4];      // seconds between crit numbers
const isLo = (k: string) => k === 'glow' || k === 'fire' || k === 'flame';
/** The dusk grade per battleground (multiplied over the scene; lights are added on top). */
const GRADE: Record<GroundTheme, number> = { street: 0x8f96b4, chem: 0x8fae9c, swamp: 0x8fa088, badlands: 0xb4a088, hive: 0xa090b8, neon: 0x948cc4, scrapyard: 0xa89888 };
const INTRO_SEC = 1.4;
const STUCK_SEC = 20;
/** Wave kills drop items this many times as often as stream kills did (waves are short; the stream never stopped). */
const WAVE_LOOT = 3;
/** A boss pays like this many of its wave's zombies. */
const BOSS_PAY = 10;          // seconds of a swamped shredder before offering a roll-back

type Phase = 'stream' | 'intro' | 'horde' | 'end' | 'break' | 'wave' | 'over';
interface Zombie {
  /** Painted zombies walk on a bendable mesh (`zWalkMesh`): legs step, the body bobs and lurches (owner 2026-12-05). */
  mesh?: Phaser.GameObjects.Mesh; meshKey?: string; feetGap?: number; dang?: number; wx?: number; wy?: number; wd?: number; wzp?: string; wdi?: number; wright?: boolean; wzH?: number; lvLook?: number;   // (wzp...: the 3D walk last shown, for its death)
  rest?: Float32Array; gait?: number; meshA?: number;
  /** The walk: last screen spot, speed in body heights a second (smoothed), and the stride's phase. */
  lx?: number; ly?: number; vh?: number; wph?: number;
  /** Maze maps: walking toward the right of the screen (which way it faces). */
  goRight?: boolean;
  strain: ZombieId; variety: VarietyId; special: SpecialId | null; announced: boolean; tier: number; lnHp: number; hp: number; p: number; l: number; speed: number; horde: boolean; boss: boolean; atWall: boolean; slow: number; burn: number; vuln?: number; ult?: boolean;
  shredded?: boolean;  // killed by the shredder: no DNA (only the squad's kills pay)
  flash: number; phase: number; alive: boolean; sprite?: Phaser.GameObjects.Sprite;
  /** Burrowers: underground right now (can't be hit), and seconds until it dives or surfaces. Chemist: extra cash share. */
  under?: boolean; /** in a tunnel (out of sight, can't be hit) */ tun?: boolean; /** the train pass that last hit it */ trainHit?: number; digT?: number; bounty?: number; bountyBy?: number;
  back?: number;       // drawing only: art px pushed back up the road so a pile at the shredder forms a visible queue
  bossKind?: M.BossKind; look?: ZombieId; scale?: number; tint?: number;
  armour?: number;     // Iron Juggernaut: armour left (in HP units); it takes half damage until it breaks
  armourMax?: number;  // what it started with (for the armour bar)
  fog?: boolean;       // Fog March: hidden (and can't be shot) until halfway down the road
  air?: number;        // Leaper: >0 while in the air (can't be hit); hop timer and lift
  hopT?: number; spawnT?: number; stepT?: number;
  wave?: boolean;      // part of the current wave: it pays `pay`× a stream kill, and does `leak` damage if it reaches the base
  pay?: number; leak?: number;
  // tower defense: set health (hpMax; `hp` stays a 0–1 fraction), cash and lives, armour, who hit it last, status effects
  zid?: number;
  hpMax?: number; slowT?: number; litT?: number; /** in a map's fog bank */ mist?: boolean; pushLeft?: number; pushCap?: number; doomT?: number; pitT?: number;
  /** Maze maps with several roads: which road this zombie walks. */
  path?: number; cash?: number; lives?: number; armoured?: boolean; by?: number; burnDps?: number; burnBy?: number; stun?: number; stunRest?: number; mark?: number; share?: number;
  /** Zombie type id (data.ts ZTYPES); greens keep their level as health (hpMax levels, `hp` the share left). */
  kind?: string; camo?: boolean; regrow?: boolean; regrowT?: number; big?: boolean; mult?: number;
  /** Hits left over from the killing blow, passed to the first zombie it breaks into. */
  over?: number; gLv?: number;
}
interface Shooter { body: Phaser.GameObjects.Sprite; gun: Phaser.GameObjects.Image; /** the painted gun and hands, cut from the picture so only they kick back */ gunArt?: Phaser.GameObjects.Image; flash: Phaser.GameObjects.Image; cls: ClassId; cd: number; recoil: number; flashT: number; aim: number;
  /** Tower defense: which way it faces (1 right, -1 left), seconds since its last shot, and the size of its muzzle flash. */
  face?: 1 | -1; idle?: number; flashK?: number;
  /** 3D firing and reload frames: shots since the last reload, and seconds into a reload that is playing. */
  shots?: number; rl?: number; /** this shot's flash twist and size (it flickers shot to shot) */ flashJ?: number; flashS?: number;
  /** Signature moves: spin-up (0…1), seconds to the next fan of shots / called shot / thing left on the road, shots left in a fan. */
  spinUp?: number; burstT?: number; burstLeft?: number; powerT?: number; zoneT?: number; pzT?: number;
  /** Flying units: the aircraft's shadow on the ground. */
  shade?: Phaser.GameObjects.Image; craft?: Phaser.GameObjects.Image;
  /** Attack moves: the weapon swinging through an arc (radians, relative to its aim), and a lunge toward the target (1 → 0). */
  swing?: { t: number; dur: number; from: number; to: number }; dash?: number; dashK?: number;
  /** Where its stream or beam is pointed, which of two guns fires next, and a shot counter. */
  tx?: number; ty?: number; alt?: boolean; n?: number;
  /** A new hire: waits `wait` s, then runs in from the left edge (`run` 0→1) before taking position and firing. */
  wait?: number; run?: number; hop?: number;
  /** Painted soldiers are drawn on a bendable mesh (owner 2026-12-05: they looked like stiff cardboard cut-outs). `bend` is
   * how far the top of the picture leans forward (a share of its height), `sq` the squash (-) or stretch (+); both ride
   * springs (`bv`, `sqv`) so a shot snaps them and they wobble back. `rest` holds each vertex's [x, y-up, height share]. */
  mesh?: Phaser.GameObjects.Mesh; meshKey?: string; rest?: Float32Array; bend?: number; bv?: number; sq?: number; sqv?: number;
  /** The picture it is changing from (owner 2026-12-05: pose changes popped): the old pose stays under the new one, at its
   * own scale `k0`, until the new one has faded in, then fades out. `kCur` is the current picture's scale. */
  mesh0?: Phaser.GameObjects.Mesh; meshKey0?: string; rest0?: Float32Array; k0?: number; kCur?: number; fadeT?: number; fadeDur?: number;
  /** Painted art: where the gun's tip is on screen this frame (shots and flashes start there). */
  tip?: [number, number];
  /** Where the recoil pose's barrel is (feet, and offset facing right): a shot starts there, where its flash shows next
   * frame, not at the aiming picture's barrel (owner 2026-12-05: a glow at one barrel then a flash at another, a frame
   * apart, looked like two shots). */
  kickFeet?: [number, number]; kickOff?: [number, number];
  /** Where the last shot left the gun: its flash stays there, with the streak, glow and smoke, as the soldier recoils. */
  flashAt?: [number, number];
  /** The laser sight's lens on screen and the way its beam points (owner 2026-12-05: a short beam always shows). */
  lens?: [number, number]; lensAng?: number }
/** The light a coloured fire throws. */
const HUE_LIGHT: Record<string, number> = { '': 0xff9a40, b: 0x4a9aff, w: 0xbfe0ff, g: 0x8aff5a };
/** How a soldier's upgrades change the look of its shots: fire colour, a cutting beam, the colour of its tracers, frost or embers where they land. */
interface ShotFx { hue?: string; beam?: boolean; col?: number; frost?: boolean; ember?: boolean; big?: boolean; stun?: boolean; mark?: boolean; gold?: boolean;
  /** Farmer: a jab, a sweep of the fork or scythe, or a charge on the tractor. Aircraft: rockets. */
  style?: 'stab' | 'sweep' | 'tractor'; rocket?: boolean }
/** A companion (an animal or a drone): where it is on screen, where it's been sent, and how long it stays there. */
interface Pet { img: Phaser.GameObjects.Image; kind: string; x: number; y: number; ph: number; busy: number; tx: number; ty: number; air: boolean; k: number }
/** Something a soldier left on the road (see ZoneDef). */
interface Zone { id: number; by: number; def: ZoneDef; path: number; p: number; l: number; t: number; uses: number; seen: Set<Zombie>; pulse: number; age: number }
/** How hard each gun kicks, and how big its muzzle flash is (tower defense). */
/** How each kind of soldier moves when it attacks (owner 2026-12-05): a gun kicks the upper body back (heavy guns
 * hard, with a squash), automatic fire shudders, a throw winds back then whips forward, a bow draws and snaps, melee lunges. */
type AnimStyle = 'light' | 'heavy' | 'auto' | 'throw' | 'bow' | 'melee';
const ANIM: Partial<Record<ClassId, AnimStyle>> = { shotgun: 'heavy', sniper: 'heavy', rail: 'heavy', mortar: 'heavy', grenade: 'heavy', mg: 'auto', flamer: 'auto', cryo: 'melee', tesla: 'auto', chemist: 'throw', banker: 'throw', bow: 'bow', farmer: 'melee', zoo: 'throw' };
/** Seconds of wind-up before a throw or a bow shot. */
const WIND: Partial<Record<AnimStyle, number>> = { throw: 0.2, bow: 0.28 };
const BEND_ROWS = 8;
/** Muzzle flashes on painted soldiers are drawn this much bigger (owner 2026-12-05: shots looked lacklustre). */
const FLASH_ART = 1.8;
/** Guns that leave a puff of smoke at the muzzle on every shot (the machine gun on some). */
const SMOKY = new Set<ClassId>(['pistol', 'rifle', 'mg', 'shotgun', 'sniper', 'engineer', 'rail', 'grenade', 'mortar']);
/** Seconds after a shot that a soldier with pose pictures shows its recoil, and keeps aiming. */
const POSE_KICK = 0.14, POSE_AIM = 1.4;
/** 3D soldiers' firing frames (owner 2026-12-06): `-f1` (the kick) and `-f2` (settling) for these seconds after a shot.
 * The reload (`-r1` … `-r7`) is only a look: it plays once a soldier that has fired has had nothing to shoot for
 * `RELOAD_IDLE` seconds, each frame held for its `RELOAD_STEPS` seconds, and a shot cuts it short. */
const FIRE_F1 = 0.05, FIRE_F2 = 0.11, RELOAD_IDLE = 1.6, RELOAD_CLIP = 8, RELOAD_LOCK = 0.12;
const RELOAD_STEPS = [0.12, 0.16, 0.34, 0.16, 0.12, 0.26, 0.16];
/** Seconds a pose change blends over. Firing and recoil swap at once (owner 2026-12-05: a blend there showed both
 * pictures, two guns, and looked like two shots); raising and lowering the gun blends very briefly. The flashing these
 * blends were first added for was a blank frame on every rebuild (fixed in `bendAnim`), not the swap itself. */
const fadeFor = (from: string, to: string) => (to.includes('-kick@') || from.includes('-kick@') || /-[dqo]\d+(-[fr]\d)?@/.test(to) || /-[dqo]\d+(-[fr]\d)?@/.test(from) ? 0 : 0.07);   // (turning to a new direction is instant: a blend shows two guns)
const KICK: Partial<Record<ClassId, number>> = { cryo: -4, pistol: 2, bow: 1.2, shotgun: 4, rifle: 1.6, sniper: 4.5, flamer: 0.5, grenade: 3, mg: 1.3, drone: 0.4, rail: 3.4, mortar: 3.6, tesla: 1.4, chemist: 2.4, comms: 0.8, banker: 1.2, farmer: -4, engineer: 1.4, zoo: 1 };
/** The new units borrow an older gun's sound. */
const SHOT_SFX: Partial<Record<ClassId, ClassId>> = { cryo: 'bow', chemist: 'grenade', comms: 'pistol', banker: 'pistol', farmer: 'bow', engineer: 'pistol', zoo: 'bow', heli: 'mg', plane: 'mg' };
const FLASH_K: Partial<Record<ClassId, number>> = { shotgun: 1.6, sniper: 1.7, mg: 1.15, rail: 1.5 };
interface FloatText { obj: Phaser.GameObjects.Text; t: number; vy: number; style?: string }
interface Crate { img: Phaser.GameObjects.Image; t: number; color: number }
/** A pooled effect particle (positions and speeds in device px). */
interface Part { img?: Phaser.GameObjects.Image; kind: 'fire' | 'flame' | 'smoke' | 'spark' | 'blood' | 'glow' | 'gas' | 'debris'; x: number; y: number; vx: number; vy: number; z: number; vz: number;
  t: number; life: number; s0: number; s1: number; a: number; damp: number; rise: number; v: number; tint: number; landed?: boolean;
  /** Fire colour: '' orange, 'b' blue, 'w' white plasma, 'g' toxic green. */
  hue?: string }
interface Tracer { x1: number; y1: number; x2: number; y2: number; t: number; life: number; w: number; col: number }
interface Ring { x: number; y: number; t: number; life: number; r: number }

const hex = (css: string) => Number.parseInt(css.slice(1), 16);
/** Range-line colour per unit type. */
const RANGE_COLOR: Record<ClassId, number> = {
  pistol: 0xf2f2f2, bow: 0x7ddc5a, shotgun: 0xff9a3c, rifle: 0x4aa3ff, sniper: 0x7fe8ff, flamer: 0xff5a5a, grenade: 0xd8c46a,
  mg: 0xc0c8d0, drone: 0x4ad6c8, rail: 0x5a8cff, mortar: 0xb08850, tesla: 0x9a8aff,
  cryo: 0x9fe8ff, chemist: 0x9aff5a, comms: 0x5ef0ff, banker: 0xffd23f, farmer: 0xe0bc50, engineer: 0xffc020, zoo: 0xc8b078, heli: 0x8ad0ff, plane: 0x8ad0ff,
};

const ULT_Z_TINT: Partial<Record<string, number>> = Object.fromEntries(M.COLOURS.map((c) => [c, Phaser.Display.Color.HexStringToColor(M.strainById(c).color).color]));
const ULT_TINT = (u: M.Unit) => (u.evo === undefined ? 0xffffff : Phaser.Display.Color.HexStringToColor(M.ULTS[u.cls][u.evo].color).color);

/** Tower defense: how long a slow holds at full strength after the last hit (then it fades over a fraction of a second). */
const SLOW_HOLD = 2;
/** Maze maps: how fast zombies walk the road (map units per second at speed 1, before their own speed). */
const MAZE_WALK = 2400;
export class BattleScene extends Phaser.Scene {
  private W = 100; private H = 100; private px = 3;
  /** Scale for RES× sprites so 1 art unit = px device pixels. */
  private get S() { return this.px / RES; }
  private AW = 40; private AH = 30;
  private lay = { bunkerRight: 10, shredX: 11, stopX: 30, spawnX: 60, laneTop: 10, laneBot: 25, roadTop: 5, roadBot: 28 };
  private ground?: Phaser.GameObjects.Image;
  private groundKey = '';
  private housing!: Phaser.GameObjects.TileSprite;
  private teeth!: Phaser.GameObjects.TileSprite;
  private overrun = 0;
  private stuckT = 0;
  private atWallCount = 0;
  private keepCache = 1;
  private keepT = 0;
  private capTop!: Phaser.GameObjects.Image;
  private capBot!: Phaser.GameObjects.Image;
  private fx!: Phaser.GameObjects.Graphics;
  private gibs!: Phaser.GameObjects.Particles.ParticleEmitter;
  private banner!: Phaser.GameObjects.Text;
  private sub!: Phaser.GameObjects.Text;
  private shooters = new Map<string, Shooter>();
  /** Drone Operators' drones: each soldier has one that hovers over the road, drifts toward its target and fires. */
  private drones = new Map<Shooter, { img: Phaser.GameObjects.Image; x: number; y: number; hx: number; hy: number; tx: number; ty: number; aim: number; seed: number }>();
  private texts: FloatText[] = [];
  /** The boss's health bar, pinned under the horde status line so it's never lost in the crowd. */
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossTrail = 1;
  private dpr = 1;
  private crates: Crate[] = [];
  private pools = new Map<string, Phaser.GameObjects.Image[]>();
  private textCd = 0;
  private critCd = 0;
  /** True from a horde's start until the stream (paused for the horde) gets its first kill again. */
  private awaitStream = false;
  private autoT = 0;
  // the rooftop-siege look: decals that stay on the ground, a dusk grade, live lights, particles, tracers, shadows
  private decals?: Phaser.GameObjects.RenderTexture;
  private stamp!: Phaser.GameObjects.Image;
  private stamps = 0;
  private dusk!: Phaser.GameObjects.Rectangle;
  private shadows!: Phaser.GameObjects.Graphics;
  private glowG!: Phaser.GameObjects.Graphics;
  private parts: Part[] = [];
  private tracers: Tracer[] = [];
  private rings: Ring[] = [];
  /** Decal stamps queued this frame; drawn into the decal layer in one batch (one render-target pass, not one per splat). */
  private stampQ: [string, number, number, number, number, number, number, boolean][] = [];

  private phase: Phase = 'stream';
  private phaseT = 0;
  private zombies: Zombie[] = [];
  private spawnTimers = new Map<ZombieId, number>();
  private horde = { k: 0, queue: [] as Zombie[], t: 0, spawnT: 0, breaches: 0, bossThrough: false, kind: 'classic' as M.HordeKind, spawned: 0 };
  private hordeText!: Phaser.GameObjects.Text;
  private ready = false;
  /** The wave being fought: zombies still to come, the spawn clock, and whether its boss was killed. */
  private wave = { n: 0, queue: [] as Zombie[], spawnT: 0, spawned: 0, spec: null as W.WaveSpec | null, bossDown: false };
  private overSent = false;

  constructor() { super('battle'); }

  /** Painted versions of the small shared pictures (muzzle flash, explosion, arrow, coin, the Zoo Keeper's animals,
   * smoke…): each is drawn into the existing texture's canvas, so every sprite using it changes and keeps its size. */
  private skinned = new Set<string>();
  private skinTextures() {
    if (!this.textures) return;
    for (const [key, [p, fill]] of Object.entries(SKINS)) {
      if (this.skinned.has(key) || !this.textures.exists(key)) continue;
      const im = artImg(p);
      if (!im) continue;
      this.skinned.add(key);
      const tex = this.textures.get(key) as Phaser.Textures.CanvasTexture, src = tex.getSourceImage() as HTMLCanvasElement;
      if (!(src instanceof HTMLCanvasElement) || !tex.refresh) continue;
      const g = src.getContext('2d')!, k = Math.min(src.width / im.naturalWidth, src.height / im.naturalHeight) * fill;
      g.clearRect(0, 0, src.width, src.height); g.imageSmoothingQuality = 'high';
      g.drawImage(im, (src.width - im.naturalWidth * k) / 2, (src.height - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
      tex.refresh();
    }
  }

  create() {
    for (const [key, canvas] of Object.entries(buildArt().canvases)) if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas);
    for (const [key, canvas] of Object.entries(fxTextures())) if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas);
    this.skinTextures();
    onArt((p) => { this.skinTextures(); if (this.ready && (p.startsWith('map/') || p.startsWith('maps/') || p.startsWith('prop/') || p.startsWith('b/'))) this.relayout(); });
    preloadArt(ZOMBIE_ART);
    this.stamp = this.make.image({ key: 'fx-blood0', add: false });
    this.shadows = this.add.graphics().setDepth(1.5);
    this.dusk = this.add.rectangle(0, 0, 8, 8, GRADE.street).setOrigin(0, 0).setDepth(8500).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.glowG = this.add.graphics().setDepth(8700).setBlendMode(Phaser.BlendModes.ADD);
    this.housing = this.add.tileSprite(0, 0, 16 * RES, 16 * RES, 'shred-housing').setOrigin(0, 0).setDepth(2);
    this.teeth = this.add.tileSprite(0, 0, 10 * RES, 16 * RES, 'shred-teeth').setOrigin(0, 0).setDepth(2);
    this.capTop = this.add.image(0, 0, 'shred-cap').setOrigin(0, 0).setDepth(3);
    this.capBot = this.add.image(0, 0, 'shred-cap').setOrigin(0, 1).setDepth(3);
    for (const o of [this.housing, this.teeth, this.capTop, this.capBot]) o.setVisible(false);
    this.fx = this.add.graphics().setDepth(9000);
    this.gibs = this.add.particles(0, 0, 'pix', {
      emitting: false, lifespan: { min: 300, max: 700 }, speed: { min: 50, max: 220 }, angle: { min: 200, max: 340 },
      gravityY: 800, alpha: { start: 1, end: 0 }, scale: { start: 1, end: 0.4 },
    }).setDepth(8000);
    const tx = { fontFamily: FONT, color: '#ffffff', stroke: '#140c1c' };
    this.banner = this.add.text(0, 0, '', tx).setOrigin(0.5).setDepth(9500).setAlpha(0);
    this.sub = this.add.text(0, 0, '', tx).setOrigin(0.5).setDepth(9500).setAlpha(0);
    this.bossBar = this.add.graphics().setDepth(9550);
    this.hordeText = this.add.text(0, 0, '', { fontFamily: FONT, color: '#ffd34d', stroke: '#140c1c' }).setOrigin(0, 0).setDepth(9500).setVisible(false);
    game.on((evt, data) => {
      if (evt === 'horde-start' && this.phase === 'stream') this.startHorde();
      if (evt === 'reset') { this.clearZombies(); this.wave.queue = []; this.setPhase(WAVES ? 'break' : 'stream'); if (WAVES) game.setWaveTier(); this.relayout(); }
      if (evt === 'wave-go') this.startWave();
      if (evt === 'horde-won') this.newGround = true;
      if (evt === 'unit-evolve') this.evolveFx(data as ClassId);   // the map changes to the next boss's battleground once the dust settles
    });
    this.ready = true;
    if (TD) this.tdInit();
    else if (WAVES) { this.phase = 'break'; game.setWaveTier(); game.emit('phase', 'break'); }
    this.relayout();
  }

  resizeField(cssW: number, cssH: number, dpr: number) {
    this.dpr = dpr;
    this.W = Math.max(1, Math.round(cssW * dpr));
    this.H = Math.max(1, Math.round(cssH * dpr));
    this.scale.resize(this.W, this.H);
    if (this.ready) this.relayout();
  }

  // ---------- layout ----------
  private newGround = false;
  /** The battleground matches the boss of the next horde. */
  private theme(): GroundTheme {
    if (TD && run.s?.map && run.s.map !== 'tour' && run.s.map !== 'rooftop') return mazeDef(run.s.map)?.theme ?? 'street';   // a chosen map stays put
    return M.BOSSES[M.hordeDef(TD ? Math.max(1, Math.ceil((run.s?.wave ?? 1) / 10)) : game.nextHorde).boss].ground as GroundTheme;
  }
  /** Maze maps: the road, and how map units become screen pixels (k per unit; `rot` = turned sideways to fit a wide field). */
  mz: { m: Maze; k: number; rot: boolean; ox: number; oy: number } | null = null;
  /** One straight-road unit of road position on road `path` (gadget sizes, blasts): 1 on the rooftop map. */
  private pU(path = 0) { return this.mz ? 1000 / (this.mz.m.roads[path] ?? this.mz.m.roads[0]).len : 1; }
  /** Road position per second for a zombie of speed 1 on its road (a longer road takes longer to walk). */
  /** A boss is on the road for at least TD_BOSS_SECONDS (divided by its own speed factor) whatever the map: on a short
   * road it walks slower, so a boss fight is the same length on an Expert map as on a long Beginner one. Long roads keep
   * their longer walk. */
  private tdBossPace(z: Zombie, factor: number) {
    if (!this.mz) return;
    const pk = this.pK(z.path ?? 0), want = TD_BOSS_SECONDS / factor;
    if (1 / (z.speed * pk) < want) z.speed = 1 / (pk * want);
  }
  private pK(path = 0) { return this.mz ? MAZE_WALK / (this.mz.m.roads[path] ?? this.mz.m.roads[0]).len : 1; }
  /** Map point → screen pixel. */
  mzScreen(x: number, y: number): [number, number] { const m = this.mz!; return m.rot ? [m.ox + y * m.k, m.oy + x * m.k] : [m.ox + x * m.k, m.oy + y * m.k]; }
  /** Screen pixel → map point. */
  mzMap(sx: number, sy: number): [number, number] { const m = this.mz!; return m.rot ? [(sy - m.oy) / m.k, (sx - m.ox) / m.k] : [(sx - m.ox) / m.k, (sy - m.oy) / m.k]; }
  private relayout() {
    this.sight.clear();
    this.px = Math.max(1, Math.min(8, Math.min(this.W, Math.max(this.H, this.W * 0.55)) / ART_SHORT_SIDE));
    const px = this.px;
    this.AW = Math.ceil(this.W / px);
    this.AH = Math.ceil(this.H / px);
    const bunkerRight = TD ? Math.max(100, Math.round(this.AW * 0.34)) : Math.max(44, Math.round(this.AW * 0.16));
    const roadTop = Math.round(this.AH * 0.1), roadBot = Math.round(this.AH * 0.96);
    this.lay = { bunkerRight, shredX: bunkerRight + 1, stopX: bunkerRight + 36, spawnX: this.AW + 16, laneTop: roadTop + 26, laneBot: roadBot - 2, roadTop, roadBot };
    const theme = this.theme();
    const maze = TD ? run.maze : undefined;
    if (maze) {
      const rot = this.W > this.H * 1.05, k = rot ? Math.min(this.W / MH, this.H / MW) : Math.min(this.W / MW, this.H / MH);
      this.mz = { m: maze, k, rot, ox: Math.round((this.W - (rot ? MH : MW) * k) / 2), oy: Math.round((this.H - (rot ? MW : MH) * k) / 2) };
    } else this.mz = null;
    if (setWideArt(!!(this.mz?.rot && maze?.def.artWide))) run.viewChanged();   // the wide painting puts wrecks, hills and buildings elsewhere
    for (const o of [this.housing, this.teeth, this.capTop, this.capBot]) o.setVisible(!this.mz);
    this.clearedKey = (run.s?.cleared ?? []).join('.');
    const key = this.mz ? `maze-${maze!.def.id}-${theme}-${this.W}x${this.H}-${mazeArtReady(maze!, run.s?.map === 'tour' ? theme : undefined) ? 'art' : 'code'}-c${this.clearedKey}` : `ground-${theme}-${this.AW}x${this.AH}@${px.toFixed(3)}`;
    if (key !== this.groundKey) {
      if (!this.textures.exists(key)) this.textures.addCanvas(key, this.mz ? drawMaze(maze!, this.W, this.H, this.mz, run.s?.map === 'tour' ? theme : undefined, run.s?.cleared) : drawCity({ w: this.AW, h: this.AH, roadTop, roadBot, bunkerRight: bunkerRight - 1 }, px, theme));
      const old = this.groundKey;
      if (this.ground) this.ground.setTexture(key); else this.ground = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(0);
      this.groundKey = key;
      if (old && old !== key && this.textures.exists(old)) this.textures.remove(old);
      this.newDecals();   // a new battleground starts clean
    }
    const grade = GRADE[theme] ?? GRADE.street, soft = (c: number) => [16, 8, 0].reduce((o, s) => o | (Math.round(((c >> s) & 255) * 0.35 + 255 * 0.65) << s), 0);
    this.dusk.setSize(this.W, this.H).setFillStyle(maze?.def.art ? soft(grade) : grade);   // a painted map has its own light: a much lighter grade
    if (!this.decals || this.decals.width !== this.W || this.decals.height !== this.H) this.newDecals();
    if (!this.lo || this.lo.width !== Math.ceil(this.W / LO_DIV) || this.lo.height !== Math.ceil(this.H / LO_DIV)) this.newLo();
    this.ground!.setScale(1);
    const sx = this.lay.shredX * px;
    const S = this.S;
    this.housing.setPosition(sx, 0).setSize(16 * RES, this.AH * RES).setScale(S);
    this.teeth.setPosition(sx + 16 * px, 0).setSize(10 * RES, this.AH * RES).setScale(S);
    this.capTop.setPosition(sx - 2 * px, 0).setScale(S, S * 2);
    this.capBot.setPosition(sx - 2 * px, this.H).setScale(S, S * 2);
    for (const s of this.shooters.values()) { s.body.setScale(S); s.gun.setScale(S); s.flash.setScale(S); }
    this.gibs.setParticleScale(S * 1.4);
    this.banner.setFontSize(Math.min(px * 20, this.W / 9)).setStroke('#140c1c', px * 2.6);
    this.sub.setFontSize(px * 7).setStroke('#140c1c', px * 1.5);
  }

  private toScreen(p: number, l: number, path = 0): [number, number] {
    if (this.mz) { const [x, y] = roadPoint(this.mz.m, path, p, l), [sx, sy] = this.mzScreen(x, y); return [Math.round(sx), Math.round(sy)]; }
    const { spawnX, stopX, laneTop, laneBot } = this.lay;
    return [Math.round(spawnX + (stopX - spawnX) * p) * this.px, Math.round(laneTop + (laneBot - laneTop) * ((l + 1) / 2)) * this.px];
  }
  // ---------- flow ----------
  private setPhase(p: Phase) { this.phase = p; this.phaseT = 0; game.emit('phase', p); }
  private clearZombies(onlyHorde = false) {
    for (const z of this.zombies) if (!onlyHorde || z.horde) {
      const s = z.sprite; this.zUnmesh(z, s); z.sprite = undefined; z.alive = false;
      // a lost horde fades away instead of blinking out
      if (s && onlyHorde) this.tweens.add({ targets: s, alpha: 0, duration: 700, onComplete: () => s.destroy() }); else s?.destroy();
    }
    this.zombies = onlyHorde ? this.zombies.filter((z) => !z.horde) : [];
  }
  private makeZombie(strain: ZombieId, tier: number, spawnLv: number, horde: boolean, boss = false, special: SpecialId | null = null, variety: VarietyId = 0): Zombie {
    const sp = special ? M.specialById(special) : null;
    return {
      zid: ++zidSeq, strain, variety, special, announced: false, tier, horde, boss, atWall: false, lnHp: M.lnZombieHp(strain, tier, spawnLv) + (boss ? Math.log(C.bossHpMult) : 0) + (sp ? Math.log(sp.hp) : 0) + Math.log(M.VARIETIES[variety].hp), hp: 1, slow: 0, burn: 0,
      p: -0.02 - Math.random() * 0.05, l: boss ? 0 : Math.random() * 2 - 1,
      speed: (boss ? C.bossSpeed : M.strainById(strain).speed * (sp?.speed ?? 1) * (0.85 + Math.random() * 0.3) * (horde ? 1.3 : 1)) * M.live.speedMult / C.walkSec,   // every boss walks at the same pace
      flash: -1, phase: Math.random() * 4, alive: true,
    };
  }

  private startHorde() {
    const k = game.nextHorde;
    const h = M.hordeDef(k);
    const mix = M.hordeMix(k), kd = M.HORDE_KINDS[h.kind], bd = M.BOSSES[h.boss];
    const queue = Array.from({ length: kd.count }, (_, i) => {
      const medic = h.kind === 'hospital' && i % 10 === 4;   // 6 medics spread through the horde
      const zs = mix[Math.floor(Math.random() * mix.length)];
      const z = this.makeZombie(zs, M.hordeDial(zs, h.tier), 0, true, false, h.kind === 'armoured' ? 'armored' : medic ? 'medic' : null);
      z.lnHp += Math.log(kd.hp) - (z.special ? Math.log(M.specialById(z.special).hp) : 0);   // the kind sets the HP, not the special
      z.speed *= kd.speed;
      if (h.kind === 'fog') z.fog = true;
      z.announced = true;   // no pop-up for every armoured zombie / medic
      return z;
    });
    // the boss comes last: kill it before it reaches the shredder to win
    const boss = this.makeZombie(M.hordeBoss(k), M.hordeDial(M.hordeBoss(k), h.tier), 0, true, true);
    boss.bossKind = h.boss; boss.look = bd.look; boss.scale = bd.scale; boss.tint = bd.tint;
    boss.lnHp += Math.log(bd.hp); boss.speed *= bd.speed;
    if (h.boss === 'juggernaut') boss.armour = 0.6 / bd.hp;      // armour pool on top of HP (in units of the boss's HP)
    if (h.boss === 'leaper') { boss.hopT = 1.2; boss.air = 0; }
    if (h.boss === 'brood') boss.spawnT = 2.5;
    queue.push(boss);
    this.horde = { k, t: 0, spawnT: 0, queue, breaches: 0, bossThrough: false, kind: h.kind, spawned: 0 };
    this.showBanner('WARNING', 'HORDE INCOMING', 'warn', INTRO_SEC * 1000 - 300);
    this.cameras.main.flash(250, 255, 40, 40);
    sfx.hordeStart();
    this.setPhase('intro');
  }

  /** Scene change after a boss: push in and fade to black, swap the battleground, then settle back out of the dark. */
  private changeGround() {
    this.newGround = false;
    const cam = this.cameras.main, bd = M.BOSSES[M.hordeDef(game.nextHorde).boss];
    if (skipAnims()) { this.relayout(); this.showBanner(bd.place.toUpperCase(), `NEXT BOSS: ${bd.name.toUpperCase()}`, 'info', 1600); return; }   // no fade: swap straight away
    cam.zoomTo(1.12, 520, 'Quad.easeIn');
    cam.fadeOut(520, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.relayout();
      cam.setZoom(1.08); cam.zoomTo(1, 900, 'Quad.easeOut');
      cam.fadeIn(700, 0, 0, 0);
      this.time.delayedCall(250, () => this.showBanner(bd.place.toUpperCase(), `NEW BATTLEGROUND · NEXT BOSS: ${bd.name.toUpperCase()}`, 'info', 2200));
    });
  }

  // ---------- wave survival ----------
  /** Live wave info for the DOM wave bar (zombies left, break clock). */
  waveInfo() {
    const left = this.wave.queue.length + this.zombies.filter((z) => z.alive && z.wave).length;
    return { phase: this.phase, n: game.waveN, left, total: this.wave.spec?.count ?? 0, t: this.phaseT };
  }
  /** Send in the next wave (the Start button, or War Drums after a short break). */
  startWave() {
    if (!WAVES || this.phase !== 'break') return;
    const n = game.waveN;
    game.setWaveTier(n);
    const spec = game.waveSpec(n), kd = M.HORDE_KINDS[spec.kind], pay = W.killDna(spec);
    const queue = Array.from({ length: spec.count }, (_, i) => {
      const sid = spec.mix[Math.floor(Math.random() * spec.mix.length)];
      const medic = spec.kind === 'hospital' && i % 10 === 4;   // medics spread through a Field Hospital wave
      const forced: SpecialId | null = spec.kind === 'armoured' ? 'armored' : medic ? 'medic' : null;
      const variety = M.rollVariety(spec.tier, Math.random);
      const z = this.makeZombie(sid, M.hordeDial(sid, spec.tier), 0, false, false, forced ?? M.rollSpecial(Math.random), variety);
      if (forced) { z.lnHp -= Math.log(M.specialById(forced).hp); z.announced = true; }   // the twist sets their HP, not the special
      z.lnHp += Math.log(kd.hp);
      z.speed *= kd.speed;
      if (spec.kind === 'fog') z.fog = true;
      z.horde = true; z.wave = true; z.pay = pay;
      z.leak = W.LEAK_DMG[variety] * Math.max(0.5, kd.hp) * (z.special && !forced ? 1.5 : 1);
      return z;
    });
    if (spec.horde) {
      // the boss comes last
      const h = M.hordeDef(spec.horde), bd = M.BOSSES[h.boss], bs = W.waveBoss(spec);
      const boss = this.makeZombie(bs, M.hordeDial(bs, spec.tier), 0, true, true);
      boss.bossKind = h.boss; boss.look = bd.look; boss.scale = bd.scale; boss.tint = bd.tint;
      boss.lnHp += Math.log(bd.hp); boss.speed *= bd.speed;
      if (h.boss === 'juggernaut') boss.armour = 0.6 / bd.hp;
      if (h.boss === 'leaper') { boss.hopT = 1.2; boss.air = 0; }
      if (h.boss === 'brood') boss.spawnT = 2.5;
      boss.wave = true; boss.pay = pay * BOSS_PAY; boss.leak = W.BOSS_LEAK;
      queue.push(boss);
    }
    this.wave = { n, queue, spawnT: 0, spawned: 0, spec, bossDown: false };
    if (spec.horde) {
      this.showBanner(`WAVE ${n}`, `BOSS WAVE · ${M.BOSSES[M.hordeDef(spec.horde).boss].name.toUpperCase()}`, 'warn', 1500);
      this.cameras.main.flash(250, 255, 40, 40);
      sfx.hordeStart();
    } else {
      this.showBanner(`WAVE ${n}`, spec.kind === 'classic' ? '' : W.KIND_TEXT[spec.kind].name.toUpperCase(), spec.kind === 'classic' ? 'info' : 'warn', 1100);
      sfx.nextCard();
    }
    log('event', `wave ${n} start (tier ${spec.tier}, ${spec.kind}, ${spec.count}${spec.horde ? `, boss ${spec.horde}` : ''})`);
    this.setPhase('wave');
  }
  private tickWaves(dt: number) {
    if (this.phase === 'break') {
      if (game.autoWave && this.phaseT >= W.DRUMS_BREAK_SEC) this.startWave();
    } else if (this.phase === 'wave') {
      const w = this.wave, spec = w.spec!, kd = M.HORDE_KINDS[spec.kind];
      w.spawnT -= dt;
      while (w.queue.length && w.spawnT <= 0) {
        w.spawnT += 1 / spec.perSec;
        const z = w.queue.shift()!;
        w.spawned++;
        // Waves twist: a breather after each third
        if (kd.waves && !z.boss && w.spawned % Math.ceil(spec.count / kd.waves) === 0 && w.spawned < spec.count) w.spawnT += kd.gap ?? 0;
        if (z.boss) { const bd = M.BOSSES[z.bossKind!]; this.showBanner(bd.name.toUpperCase(), bd.desc.toUpperCase(), 'warn', 1800); this.cameras.main.flash(200, 255, 60, 60); sfx.hordeStart(); if (z.bossKind === 'titan') this.shake(400, 0.006); }
        this.zombies.push(z);
      }
      if (!w.queue.length && !this.zombies.some((z) => z.alive && z.wave)) this.waveDone();
    } else if (this.phase === 'over' && !this.overSent && this.phaseT > 2.4) {
      this.overSent = true;
      game.emit('game-over', game.runSummary());
    }
  }
  /** Everything in the wave is dead (or got through): bank it, maybe celebrate a boss, and take a break. */
  private waveDone() {
    const { n, spec, bossDown } = this.wave;
    const won = !!spec?.horde && bossDown;
    if (spec?.horde) {
      if (won) {
        this.showBanner('VICTORY!', M.hordeDef(spec.horde).unlocks.toUpperCase(), 'win', 1800);
        this.cameras.main.flash(350, 255, 220, 90); this.shake(250, 0.006);
        sfx.hordeWon();
        game.hordeWon(spec.horde);   // unlock cards, a reward item; the battleground changes to the next boss's
      } else {
        this.showBanner('IT GOT AWAY', `THE BOSS RETURNS ON WAVE ${n + W.BOSS_EVERY}`, 'lose', 1800);
        sfx.hordeLost();
      }
    } else this.showBanner(`WAVE ${n} CLEARED`, game.baseHp < W.BASE_HP ? `BASE REPAIRED +${Math.min(W.REPAIR_PER_WAVE, W.BASE_HP - game.baseHp)}` : '', 'win', 1000);
    game.waveCleared(n, won);
    log('event', `wave ${n} cleared (base ${Math.round(game.baseHp)})`);
    this.setPhase('break');
    if (this.newGround) this.changeGround();
  }
  /** A wave zombie reached the barricade: it's pulled into the blades and the base takes its damage. */
  private leak(z: Zombie) {
    z.alive = false;
    const [x, y] = this.toScreen(1, z.l, z.path ?? 0);
    this.bloodSpray(x - 6 * this.px, y - 10 * this.px, z.boss ? 30 : 10, -1);
    const s = z.sprite; this.zUnmesh(z, s); z.sprite = undefined;
    if (s && fxLevel >= 2) s.destroy(); else if (s) this.tweens.add({ targets: s, x: this.mz ? s.x : this.lay.shredX * this.px + 8 * this.px, scaleX: 0.2, alpha: 0, duration: 260, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
    game.comboBreak(z.strain);
    sfx.grind();
    const dmg = Math.max(1, Math.round(z.leak ?? W.LEAK_DMG[0]));
    const lost = TD ? this.tdLeft(z) : 0;
    this.floatText(TD ? `-${lost} ♥` : `-${dmg} BASE`, x - 4 * this.px, y - 24 * this.px, true);
    this.shake(z.boss ? 400 : 90, z.boss ? 0.012 : 0.003);
    if (z.boss) { this.cameras.main.flash(300, 255, 0, 0); sfx.boom(); }
    if (TD) { if (!run.mirror && run.loseLives(lost, !!z.boss)) this.tdLost(); }
    else if (game.baseHit(dmg) && this.phase === 'wave') this.gameOver();
  }
  /** The base fell: the run is over. */
  private gameOver() {
    this.showBanner('BASE OVERRUN', `YOU HELD OUT TO WAVE ${game.waveN}`, 'lose', 2200);
    this.cameras.main.flash(500, 255, 0, 0); this.shake(500, 0.012);
    sfx.hordeLost();
    this.clearZombies(true);
    this.wave.queue = [];
    this.overSent = false;
    log('event', `game over at wave ${game.waveN}`);
    this.setPhase('over');
  }

  // ---------- tower defense ----------
  /** The wave being fought: its list, the clock, the next spawn, whether its boss is out (and down). */
  private tdw = { n: 0, def: null as WaveDef | null, t: 0, i: 0, bossOut: false, bossDown: false };
  /** The rooftop slot the player has selected (-1: none); set by the UI. */
  tdSel = -1;
  /** The UI's "place this soldier" mode: empty slots pulse. */
  tdPlacing = false;
  /** What the player is about to place (set by the UI each tick): a soldier type, or a hero drawn as one. */
  tdPend: { cls: ClassId; range: number; hero?: string } | null = null;
  /** The soldier being dragged into place: where it would go, and whether it can. */
  private ghost: { slot: number; ok: boolean; x: number; y: number } | null = null;
  private ghostImg?: Phaser.GameObjects.Image;
  private ghostGun?: Phaser.GameObjects.Image;
  private ghostDown = false;
  /** Move the ghost to a screen point (canvas pixels), lifted above a finger (or a little above the mouse). */
  tdGhostAt(cx: number, cy: number, touch: boolean) {
    if (!this.tdPend || !run.s) { this.ghost = null; return; }
    const y = cy - (touch ? 64 : 26) * this.dpr;
    let slot: number;
    if (this.mz) { const [x2, y2] = this.mzMap(cx, y); slot = x2 < 0 || y2 < 0 || x2 > MW || y2 > MH ? -1 : spotSlot(x2, y2); }
    else { slot = this.slotAt(cx, y); if (slot < 0) slot = this.towerSlotAt(cx, y); }
    const ok = slot >= 0 && (this.mz ? run.spotOk(slot) : !run.soldierAt(slot)) && run.canBuildAt(slot);
    this.ghost = { slot, ok, x: cx, y };
  }
  /** Client (CSS) coordinates → the same, for a drag that started on a card in the dock. */
  tdGhostClient(clientX: number, clientY: number, touch: boolean) {
    const c = this.game.canvas.getBoundingClientRect();
    if (clientX < c.left || clientX > c.right || clientY < c.top || clientY > c.bottom) { this.ghost = null; return; }
    this.tdGhostAt((clientX - c.left) * (this.W / c.width), (clientY - c.top) * (this.H / c.height), touch);
  }
  /** Mark every soldier within `r` map units of (x, y): the ones a boost from there reaches. */
  private buffMarks(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, skip: number) {
    const m = this.mz; if (!m) return;
    const px = this.px, pulse = 0.6 + 0.4 * Math.sin(this.time.now / 160);
    for (const o of run.s?.soldiers ?? []) {
      if (o.id === skip || !isSpot(o.slot)) continue;
      const [ox, oy] = slotSpot(o.slot); if (Math.hypot(ox - x, oy - y) > r) continue;
      const [sx, sy] = this.mzScreen(ox, oy), s2 = 3.4 * px, ay = sy - 58 * m.k;
      g.lineStyle(1.6 * px, 0x6fe08f, pulse).strokeCircle(sx, sy, SPOT_R * m.k);
      g.fillStyle(0x6fe08f, 1).fillTriangle(sx - s2, ay + s2 * 0.6, sx + s2, ay + s2 * 0.6, sx, ay - s2 * 0.9);
    }
  }
  /** Fine placement (owner 2026-11-30): a soldier let go where it can't stand stays on the map, red, and the UI then
   * moves it by however far a finger slides anywhere on the screen, so the thumb isn't on top of it. While this is on
   * the scene's own taps do nothing. */
  tdNudge = false;
  /** Where the ghost is (canvas pixels) and whether it could be placed there. */
  tdGhostPeek() { return this.ghost ? { ...this.ghost } : null; }
  /** Put the ghost exactly at a canvas point (no lift above a finger), kept inside the field. */
  tdGhostSet(cx: number, cy: number) {
    if (!this.tdPend || !run.s) { this.ghost = null; return; }
    const x = Math.max(0, Math.min(this.W, cx)), y = Math.max(0, Math.min(this.H, cy));
    let slot: number;
    if (this.mz) { const [x2, y2] = this.mzMap(x, y); slot = x2 < 0 || y2 < 0 || x2 > MW || y2 > MH ? -1 : spotSlot(x2, y2); }
    else { slot = this.slotAt(x, y); if (slot < 0) slot = this.towerSlotAt(x, y); }
    const ok = slot >= 0 && (this.mz ? run.spotOk(slot) : !run.soldierAt(slot)) && run.canBuildAt(slot);
    this.ghost = { slot, ok, x, y };
  }
  /** Canvas pixels per CSS pixel (to turn a finger's slide into ghost movement). */
  tdCanvasScale() { const c = this.game.canvas.getBoundingClientRect(); return this.W / Math.max(1, c.width); }
  /** Let go: the slot to place in (or -1), and the ghost goes. */
  tdGhostDrop() { const g = this.ghost; this.ghost = null; this.ghostDown = false; return g && g.slot >= 0 ? g.slot : -1; }
  tdGhostClear() { this.ghost = null; this.ghostDown = false; }
  private drawGhost(g: Phaser.GameObjects.Graphics) {
    const gh = this.ghost, pend = this.tdPend;
    if (!gh || !pend) { this.ghostImg?.setVisible(false); this.ghostGun?.setVisible(false); return; }
    const px = this.px, col = gh.ok ? 0xffffff : 0xff4a4a;
    let [fx, fy] = gh.slot >= 0 ? this.slotFeet(gh.slot) : [gh.x, gh.y];
    if (gh.slot < 0) fy += 0;
    if (this.mz) {
      const [cx, cy] = gh.slot >= 0 ? this.mzScreen(...slotSpot(gh.slot)) : [gh.x, gh.y];
      const hi = gh.slot >= 0 && run.high(gh.slot);
      for (const h of highOf(this.mz.m) ?? []) {   // high ground glows while a soldier is being placed (more range up there)
        g.fillStyle(0xffd34d, hi ? 0.14 : 0.07).lineStyle(1.6 * px, 0xffd34d, hi ? 0.95 : 0.55);
        if (h.c) { const [hx, hy] = this.mzScreen(h.c[0], h.c[1]), hr = h.c[2] * this.mz.k; g.fillCircle(hx, hy, hr).strokeCircle(hx, hy, hr); continue; }
        const P = h.r ? [[h.r[0], h.r[1]], [h.r[0] + h.r[2], h.r[1]], [h.r[0] + h.r[2], h.r[1] + h.r[3]], [h.r[0], h.r[1] + h.r[3]]] : h.poly ?? [];
        const pts = P.map(([x, y]) => { const [sx, sy] = this.mzScreen(x, y); return new Phaser.Math.Vector2(sx, sy); });
        if (pts.length > 2) g.fillPoints(pts, true).strokePoints(pts, true);
      }
      if (hi) { const s2 = 4.5 * px, ay = cy - 74 * this.mz.k; g.fillStyle(0xffd34d, 1).fillTriangle(cx - s2, ay + s2 * 0.6, cx + s2, ay + s2 * 0.6, cx, ay - s2 * 0.9); }
      if (pend.range < 0.999 && !FLYERS[pend.cls]) { const r = pend.range * (hi ? HIGH_RANGE : 1) * RANGE_UNITS * this.mz.k; g.fillStyle(col, 0.1).fillCircle(cx, cy, r); g.lineStyle(px, col, 0.7).strokeCircle(cx, cy, r); }
      g.fillStyle(col, 0.3).fillCircle(cx, cy, SPOT_R * this.mz.k);
      // boosts, before it's placed: a line from every soldier whose boost would reach it, and a mark on every soldier its own boost would reach
      const [gmx, gmy] = gh.slot >= 0 ? slotSpot(gh.slot) : this.mzMap(gh.x, gh.y);
      let boosted = false;
      for (const o of run.s?.soldiers ?? []) {
        if (!isSpot(o.slot)) continue;
        const os = run.ownStats(o), a = os.aura, [ox, oy] = slotSpot(o.slot);
        if (!a || !(a.rate > 1 || a.range > 0 || a.dmg > 0 || (a.dmgx ?? 1) > 1 || a.detect) || Math.hypot(ox - gmx, oy - gmy) > auraUnits(os)) continue;
        const [sx2, sy2] = this.mzScreen(ox, oy);
        g.lineStyle(1.6 * px, 0xb77bff, 0.9).lineBetween(sx2, sy2, cx, cy); g.lineStyle(1.4 * px, 0xb77bff, 0.9).strokeCircle(sx2, sy2, SPOT_R * this.mz.k);
        boosted = true;
      }
      if (boosted) { const ay = cy - 62 * this.mz.k, s2 = 4 * px; g.fillStyle(0xb77bff, 1).fillTriangle(cx - s2, ay + s2 * 0.6, cx + s2, ay + s2 * 0.6, cx, ay - s2 * 0.9); }
      const pa = soldierDef(pend.cls).aura;
      if (pa) this.buffMarks(g, gmx, gmy, pend.range * RANGE_UNITS, -1);
    } else if (gh.slot >= 0) { const b = this.slotBox(gh.slot); g.lineStyle(px * 1.2, gh.ok ? 0xffd34d : 0xff4a4a, 1).strokeRoundedRect(b.x, b.y, b.w, b.h, 3 * px); }
    const fit = this.tdFit(), sc = this.S * fit;
    if (!this.ghostImg) { this.ghostImg = this.add.image(0, 0, `hero-${pend.cls}-0`).setOrigin(0.5, 1).setDepth(9500); this.ghostGun = this.add.image(0, 0, `gun-${pend.cls}`).setOrigin(3 / GUN_W, 6 / GUN_H).setDepth(9501); }
    this.ghostImg.setTexture(FLYERS[pend.cls] ? `base-${pend.cls}` : `hero-${pend.cls}-0`).setPosition(fx, fy).setScale(sc).setVisible(true).setAlpha(gh.ok ? 0.9 : 0.55).setTint(gh.ok ? 0xffffff : 0xff8080);
    this.ghostGun!.setTexture(`gun-${pend.cls}`).setPosition(fx + (HERO_GRIP.x - HERO_W / 2) * px * fit, fy - (HERO_H - HERO_GRIP.y) * px * fit).setScale(sc).setVisible(true).setAlpha(gh.ok ? 0.9 : 0.55);
    if (FLYERS[pend.cls]) this.ghostGun!.setVisible(false);
    // painted art: the whole figure (or the helipad / hangar)
    // (a hero shows its own level-1 picture, not the soldier it's drawn as: owner 2026-12-05, Chad looked like a Pistoleer)
    const gp = FLYERS[pend.cls] ? `u/${pend.cls}/pad` : (pend.hero ? heroArt(pend.hero, 1) : null) ?? unitArt(pend.cls, [0, 0, 0], undefined, pend.cls === 'rifle' && run.hasPerk(run.me, NVG_PERK));
    const ga = gp ? this.artTex(gp, HERO_H * RES * sc * (FLYERS[pend.cls] ? 0.9 : ART_SOLDIER), true) : null;
    if (ga) {
      const k = (HERO_H * RES * sc * (FLYERS[pend.cls] ? 0.9 : ART_SOLDIER)) / (FLYERS[pend.cls] ? ga.m[1] : refHeight(gp!)) * (ga.m[1] / ga.h);
      this.ghostImg.setTexture(ga.key).setOrigin(ga.m[2], ga.m[3]).setScale(k);
      this.ghostGun!.setVisible(false);
    } else this.ghostImg.setOrigin(0.5, 1);
  }
  private tdInit() {
    this.phase = 'break';
    game.emit('phase', 'break');
    run.on((evt) => {
      if (evt === 'start' || evt === 'quit') { this.clearZombies(); this.tdw = { n: 0, def: null, t: 0, i: 0, bossOut: false, bossDown: false }; this.setPhase('break'); this.relayout(); }
      if (evt === 'start') this.cameras.main.flash(300, 0, 0, 0);
      if (evt === 'place') { const u = run.s?.soldiers[run.s.soldiers.length - 1]; if (u) { const [x, y] = this.slotFeet(u.slot); this.light(x, y - 8 * this.px, 30, 0xfff0c0, 0.6, 0.25); } }
    });
    run.on((evt, data) => {
      if (evt === 'ability' && !run.mirror) { const d = data as { u: Placed; k: 0 | 1 }; this.tdAbility(d.u, d.k); }
      if (evt === 'hero-level') { const u = run.soldier((data as { id: number }).id); if (u) { const [x, y] = this.slotFeet(u.slot); this.light(x, y - 8 * this.px, 46, 0xffd34d, 0.9, 0.35); this.floatText(`LEVEL ${(data as { lv: number }).lv}`, x, y - 26 * this.px, true); } }
      if (evt === 'interest') { const u = run.soldier((data as { id: number }).id); if (u) { const [x, y] = this.slotFeet(u.slot); this.floatText(`+$${(data as { pay: number }).pay} interest`, x, y - 26 * this.px, false); } }
      if (evt === 'upgrade') { const u = run.soldier((data as { id: number }).id); if (u) { const [x, y] = this.slotFeet(u.slot); this.light(x, y - 8 * this.px, 40, 0xffe080, 0.8, 0.3); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.part('spark', x, y - 8 * this.px, { vx: Math.cos(a) * 50 * this.px, vy: Math.sin(a) * 40 * this.px, life: 0.5, s0: 0.45, s1: 0.1, damp: 2 }); } } }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.tdPend || this.tdNudge) return;
      const touch = p.wasTouch;
      if (this.ghostDown || !touch) this.tdGhostAt(p.x, p.y, touch);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.ghostDown || this.tdNudge) return;
      this.tdGhostAt(p.x, p.y, p.wasTouch);
      const slot = this.tdGhostDrop();
      game.emit('td-slot', slot);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.ghostDown = false;   // a new press starts fresh, even if the last one's release never arrived
      if (this.tdNudge) return;   // the UI is moving a soldier into place: taps on the map belong to that
      // a soldier on the map under the finger: select it (even with a card picked, which lets go of the card)
      // hit test against where the soldier is drawn (its whole body, padded to a finger-sized target), nearest wins
      let hit = -1, hd = Infinity;
      const pad = 22 * this.dpr;   // about 44 CSS px across even for a small sprite
      for (const u of run.s?.soldiers ?? []) {
        const sh = this.shooters.get(`td-${u.id}`); if (!sh) continue;
        const b = sh.body.getBounds(), cx = b.centerX, cy = b.centerY;
        const hw = Math.max(b.width / 2, pad), hh = Math.max(b.height / 2, pad);
        if (Math.abs(p.x - cx) > hw || Math.abs(p.y - cy) > hh) continue;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < hd) { hd = d; hit = u.slot; }
      }
      if (hit < 0 && !this.mz) { const s = this.slotAt(p.x, p.y); if (s >= 0 && run.soldierAt(s)) hit = s; }
      if (hit >= 0 && run.soldierAt(hit)) { this.tdGhostClear(); game.emit('td-slot', hit); return; }
      if (this.mz) {
        const [x, y] = this.mzMap(p.x, p.y);
        const ci = clearAt(this.mz.m, x, y);
        if (ci >= 0 && run.clearCost(ci)) { game.emit('td-clear', ci); return; }
        const n = nearest(this.mz.m, x, y, true);
        if (n.d <= ROAD_HW + 6) { game.emit('td-road', { p: n.p, l: n.l, path: n.path }); return; }
        game.emit('td-slot', x < 0 || y < 0 || x > MW || y > MH ? -1 : spotSlot(x, y));
        return;
      }
      const road = this.roadAt(p.x, p.y);
      if (road) game.emit('td-road', road); else game.emit('td-slot', this.slotAt(p.x, p.y));
    });
  }
  // ---------- heroes: tags over their heads, and their abilities (carried out by the host / solo game) ----------
  private rally = new Map<string, number>();
  private overwatch = new Map<number, number>();
  /** A hero attacking faster for a while (its id, until when, and how much). */
  private frenzy = new Map<number, { until: number; mult: number }>();
  private takeover = 0;
  private depreciate: { id: number; until: number }[] = [];
  /** Can soldier u (with stats st) reach zombie z? Rooftop: the last stretch before the barricade. Watch Tower: the
   * stretch around the tower (a bit more ahead of it than behind). */
  inReach(u: Placed, st: Stats, z: Zombie) {
    if (this.mz && isSpot(u.slot)) {
      if (st.range >= 0.999 || (u.cls === 'plane' && !u.hero)) return z.p > 0.01;   // snipers (range 1) and planes: the whole map; anything else stops at 0.95, a big circle but not the whole map
      const [sx, sy] = this.unitXY(u), [zx, zy] = roadPoint(this.mz.m, z.path ?? 0, z.p, z.l);
      return Math.hypot(zx - sx, zy - sy) <= st.range * RANGE_UNITS && this.inSight(u, z);
    }
    if (u.slot >= TOWER_SLOT) { const g = run.gadgets.find((x) => x.id === towerOf(u.slot)); return !!g && z.p >= g.p - st.range * 0.6 && z.p <= g.p + st.range * 0.4; }
    return z.p >= Math.max(0.02, 1 - st.range);
  }
  /** Tall things on the map block a ground soldier's shots (high ground and aircraft see over them). Worked out once per
   * soldier spot for every 10 map units of each road, as zombies walk down the middle. */
  private sight = new Map<number, Uint8Array[]>();
  private inSight(u: Placed, z: Zombie) {
    const m = this.mz?.m; if (!m || !tallOf(m) || FLYERS[u.cls] || !isSpot(u.slot)) return true;
    let v = this.sight.get(u.slot);
    if (!v) {
      const [x, y] = slotSpot(u.slot);
      v = m.roads.map((r) => new Uint8Array(Math.ceil(r.len / 10) + 1).fill(onHigh(m, x, y) ? 1 : 0));
      this.sight.set(u.slot, v);
    }
    const path = z.path ?? 0, a = v[path]; if (!a) return true;
    const i = Math.max(0, Math.min(a.length - 1, Math.round((z.p * m.roads[path].len) / 10)));
    if (!a[i]) { const [x, y] = slotSpot(u.slot), q = along(m.roads[path], (i * 10) / m.roads[path].len); a[i] = sightClear(m, x, y, q.x, q.y) ? 1 : 2; }
    return a[i] === 1;
  }
  /** A painted picture as a texture about `h` screen pixels tall (null until it has loaded). */
  /** A painted picture as a texture; `outline` adds a white edge and pads the canvas, so the returned meta is moved to
   * match (anchors and gun tip as fractions of the padded canvas, sizes grown so meta : canvas keeps its scale). */
  private artTex(p: string, h: number, outline = false): { key: string; m: ArtMeta; w: number; h: number } | null {
    const m0 = artMeta(p), c = m0 && artCanvas(p, Math.max(16, h), outline);
    if (!m0 || !c) return null;
    if (!this.textures.exists(c.key)) this.textures.addCanvas(c.key, c.canvas);
    const W = c.canvas.width, H = c.canvas.height, P = c.pad, w0 = W - 2 * P, h0 = H - 2 * P;
    const m: ArtMeta = P ? [m0[0] * W / w0, m0[1] * H / h0, (m0[2] * w0 + P) / W, (m0[3] * h0 + P) / H, (m0[4] * w0 + P) / W, (m0[5] * h0 + P) / H] : m0;
    if (P && m0.length >= 8) m.push((m0[6] * w0 + P) / W, (m0[7] * h0 + P) / H);   // a laser sight's lens
    return { key: c.key, m, w: W, h: H };
  }
  /** The soldier's body with its upgrade gear (every tier bought adds something), made the first time it's needed. */
  private gearTex(cls: ClassId, tiers: readonly number[], frame: number) {
    const g = gearBody(cls, tiers, frame);
    if (!g) return `hero-${cls}-${frame}`;
    if (!this.textures.exists(g.key)) this.textures.addCanvas(g.key, g.canvas);
    return g.key;
  }
  /** Sprite scale on a maze map: a zombie about as tall as the road is wide. */
  private mzZ() { return Math.max(0.3, Math.min(1.7, (ROAD_HW * 2.9 * this.mz!.k) / (26 * this.px))); }
  /** How big zombies are drawn in tower defense (owner 2026-11-29: bigger, so the detail reads on a phone). */
  private zK() { return this.mz ? this.mzZ() : TD ? 1.25 : 1; }
  /** How big soldiers are drawn in tower defense. */
  private tdFit() { return this.mz ? Math.max(0.3, Math.min(1.55, (ROAD_HW * 3.15 * this.mz.k) / (HERO_H * this.px))) : Math.max(0.6, Math.min(1.2, this.rowH() / 15.5)); }
  /** Seconds of Rally left for a player's soldiers (for the panel). */
  tdRallied(owner: string) { return Math.max(0, (this.rally.get(owner) ?? 0) - (run.s?.clock ?? 0)); }
  private tdHeroTick(dt: number) {
    const now = run.s?.clock ?? 0;
    // Depreciation: zombies in Chad's range lose health (bosses less) and their armour
    this.depreciate = this.depreciate.filter((d) => d.until > now);
    for (const d of this.depreciate) {
      const u = run.soldier(d.id); if (!u) continue;
      const ust = run.stats(u);
      for (const z of this.zombies) if (z.alive && z.hpMax && this.inReach(u, ust, z)) { z.armoured = false; this.tdHit(z, Math.max(z.boss ? 0 : 0.6, z.hpMax * (z.boss ? 0.015 : 0.08)) * dt, null, false, u.id, false, 'pct'); }
    }
    // Damnation: zombies in the pit burn for a share of their health
    for (const z of this.zombies) if (z.alive && z.hpMax && (z.pitT ?? 0) > 0) { z.pitT = (z.pitT ?? 0) - dt; this.tdHit(z, Math.max(z.boss ? 0 : 1.5, z.hpMax * (z.boss ? 0.02 : 0.1)) * dt, null, false, undefined, false, 'pct'); }
  }
  private tdAbility(u: Placed, k: 0 | 1) {
    const lv = run.heroLevel(u), now = run.s?.clock ?? 0, px = this.px, name = abilityName(u.hero!, k, lv, u.path);
    const [hx, hy] = this.slotFeet(u.slot);
    this.light(hx, hy - 10 * px, 50, 0xffe080, 0.9, 0.4);
    this.showBanner(name.toUpperCase(), heroDef(u.hero!).name.toUpperCase(), 'info', 900);
    const alive = this.zombies.filter((z) => z.alive && z.p < 1 && z.hpMax);
    const st = run.stats(u);
    switch (`${u.hero}:${k}`) {
      case 'kane:0': this.rally.set(u.owner, now + 8); break;
      case 'kane:1': {
        // the busiest lane: count zombies near each of 5 lane lines
        let lane = 0, most = -1, road = 0;
        if (this.mz) { const cnt = this.mz.m.roads.map((_, i) => alive.filter((z) => (z.path ?? 0) === i).length); road = cnt.indexOf(Math.max(...cnt)); }
        for (const l of [-0.8, -0.4, 0, 0.4, 0.8]) { const c = alive.filter((z) => (z.path ?? 0) === road && Math.abs(z.l - l) < 0.3).length; if (c > most) { most = c; lane = l; } }
        const dmg = (8 + 3 * lv) * (lv >= 20 ? 2 : 1);
        for (let i = 0; i < 9; i++) this.time.delayedCall(i * 90, () => { const [x, y] = this.toScreen(0.08 + i * 0.11, lane, road); this.explode(x, y, 1.2); if (i % 3 === 0) this.shake(120, 0.006); });
        sfx.boom();
        for (const z of alive) if ((z.path ?? 0) === road && Math.abs(z.l - lane) < 0.35) this.tdHit(z, z.boss ? dmg * 0.5 : dmg, null, false, u.id, true, 'blast');
        break;
      }
      case 'chad:0': {
        for (const z of alive) if (this.inReach(u, st, z) && !(z.kind && ztype(z.kind).immune)) { z.stun = Math.max(z.stun ?? 0, z.boss ? 0.5 : 2); const [x, y] = this.zScreen(z); this.burst(x, y - 8 * px, 0xf4f0e0, 4); }
        break;
      }
      case 'chad:1': this.depreciate.push({ id: u.id, until: now + 6 }); if (lv >= 20) this.takeover = now + 10; break;
      case 'ghost:0': {
        const t = alive.sort((a, b) => Number(!!b.boss) - Number(!!a.boss) || this.tdLeft(b) - this.tdLeft(a))[0];
        if (t) { t.doomT = 10; const [x, y] = this.zScreen(t); this.light(x, y - 10 * px, 40, 0xff3030, 0.9, 0.5); }
        break;
      }
      case 'ghost:1': this.overwatch.set(u.id, now + (lv >= 20 ? 12 : 8)); break;
      case 'mercy:0':
        if (u.path === 'hell') {
          const front = alive.sort((a, b) => b.p - a.p)[0];
          if (front) for (const z of alive) if ((z.path ?? 0) === (front.path ?? 0) && Math.abs(z.p - front.p) < 0.09 * this.pU(front.path)) { z.pitT = 4; const [x, y] = this.zScreen(z); this.burst(x, y, 0xff4020, 5); }
        } else {
          // lifted off the road whole: nothing left to break into; it pays for every level it had
          const weak = alive.filter((z) => !z.boss && !z.big).sort((a, b) => this.tdLeft(a) - this.tdLeft(b)).slice(0, 4 + Math.floor(lv / 4));
          for (const z of weak) {
            const [x, y] = this.zScreen(z); this.light(x, y - 10 * px, 30, 0xfff6c0, 1, 0.5);
            this.tdPay(this.tdLeft(z)); z.kind = undefined; z.by = u.id; this.damage(z, z.hp + 1, '', false);
          }
        }
        break;
      case 'mercy:1':
        if (u.path === 'hell') {
          const bd = (1 + lv * 0.4) * (lv >= 20 ? 2 : 1);
          for (const z of alive) { if (z.kind && ztype(z.kind).immune) continue; z.burn = Math.max(z.burn, 5); if (bd >= (z.burnDps ?? 0)) { z.burnDps = bd; z.burnBy = u.id; } }
        } else {
          for (const z of alive) if (z.bossKind !== 'titan' && !(z.kind && ztype(z.kind).immune)) { z.slow = Math.max(z.slow, 0.5); z.slowT = Math.max(z.slowT ?? 0, 5); }
          run.heal(lv >= 20 ? 13 : 3);
        }
        break;
      default: {   // every other hero: its abilities are described by `fx` in its definition
        const fx = heroDef(u.hero!).abilities[k].fx;
        if (!fx) break;
        const inRange = alive.filter((z) => this.inReach(u, st, z) && this.hittable(z)), col = 0xffe080;
        const lead = [...inRange].sort((p, q) => q.p - p.p)[0] ?? [...alive].sort((p, q) => q.p - p.p)[0];
        const immune = (z: Zombie) => !!(z.kind && ztype(z.kind).immune);
        switch (fx.type) {
          case 'frenzy': this.frenzy.set(u.id, { until: now + fx.dur, mult: fx.mult }); break;
          case 'rally': this.rally.set(u.owner, now + fx.dur); break;
          case 'boom': this.takeover = Math.max(this.takeover, now + fx.dur); break;
          case 'cash': { const pay = Math.round(fx.amt + fx.per * lv); run.gain(pay); run.credit(u.id, pay); this.floatText(`+$${pay}`, hx, hy - 30 * px, true); break; }
          case 'stun': for (const z of inRange) { if (immune(z)) continue; z.stun = Math.max(z.stun ?? 0, z.boss ? fx.dur * 0.25 : fx.dur); const [x, y] = this.zScreen(z); this.burst(x, y - 8 * px, 0xc8d8ff, 4); } break;
          case 'slow': for (const z of inRange) { if (this.noSlow(z) || z.bossKind === 'titan') continue; z.slow = Math.max(z.slow, z.boss ? fx.amt * 0.5 : fx.amt); z.slowT = Math.max(z.slowT ?? 0, fx.dur); const [x, y] = this.zScreen(z); this.light(x, y - 8 * px, 14, 0x9fe4ff, 0.6, 0.3); } break;
          case 'burn': { const bd = fx.dps + fx.per * lv; for (const z of inRange) { if (immune(z)) continue; z.burn = Math.max(z.burn, 5); if (bd >= (z.burnDps ?? 0)) { z.burnDps = bd; z.burnBy = u.id; } const [x, y] = this.zombieCenter(z); this.part('fire', x, y, { vy: -30 * px, life: 0.5, s0: (5 * px) / 48, s1: (12 * px) / 48 }); } break; }
          case 'nuke': { const dmg = fx.dmg + fx.per * lv; inRange.forEach((z, i) => { const [x, y] = this.zScreen(z); if (i < 10) this.time.delayedCall(i * 50, () => { this.explode(x, y, 0.7); }); this.tdHit(z, z.boss ? dmg * 0.5 : dmg, null, false, u.id, true, 'pct'); if (fx.stun && !immune(z) && !z.boss) z.stun = Math.max(z.stun ?? 0, fx.stun); }); if (inRange.length) { sfx.boom(); this.shake(160, 0.006); } break; }
          case 'shove': { const dmg = fx.dmg + fx.per * lv; for (const z of inRange) { this.tdHit(z, dmg, null, false, u.id, true, 'pct'); if (!z.boss && !z.big && !immune(z)) z.p = Math.max(0, z.p - 0.07 * this.pU(z.path ?? 0)); const [x, y] = this.zScreen(z); this.rings.push({ x, y, t: 0, life: 0.3, r: 16 * px }); } this.shake(140, 0.005); break; }
          case 'zone': {
            if (!lead) break;
            const def: ZoneDef = { kind: fx.kind, name: fx.name, every: 0, dur: fx.dur, r: fx.r, dps: fx.dps !== undefined ? fx.dps + fx.per * lv : undefined, dmg: fx.dmg !== undefined ? fx.dmg + fx.per * lv : undefined, uses: fx.kind === 'mine' ? 1 : undefined, slow: fx.kind === 'gas' ? 0.3 : undefined };
            for (let i = 0; i < (fx.n ?? 1); i++) this.tdDrop(u.id, def, { path: lead.path ?? 0, p: Math.max(0.02, Math.min(0.98, lead.p + (fx.n ? (i - (fx.n - 1) / 2) * 0.03 * this.pU(lead.path ?? 0) : 0))), l: 0 });
            break;
          }
          case 'strike': {
            let road = 0; if (this.mz) { const cnt = this.mz.m.roads.map((_, i) => alive.filter((z) => (z.path ?? 0) === i).length); road = cnt.indexOf(Math.max(...cnt)); }
            const dmg = fx.dmg + fx.per * lv;
            for (let i = 0; i < 9; i++) this.time.delayedCall(i * 90, () => { const [x, y] = this.toScreen(0.08 + i * 0.11, 0, road); this.explode(x, y, 1.2); if (i % 3 === 0) this.shake(120, 0.006); });
            sfx.boom();
            for (const z of alive) if ((z.path ?? 0) === road) this.tdHit(z, z.boss ? dmg * 0.5 : dmg, null, false, u.id, true, 'blast');
            break;
          }
        }
        this.light(hx, hy - 10 * px, 70, col, 0.8, 0.5);
      }
    }
  }
  /** Road position under a tap (p along the road, l across it), or null when the tap is on the rooftop. */
  roadAt(x: number, y: number): { p: number; l: number } | null {
    const { spawnX, stopX, laneTop, laneBot, roadTop, roadBot } = this.lay, ax = x / this.px, ay = y / this.px;
    if (ax < stopX - 4 || ay < roadTop || ay > roadBot) return null;
    return { p: Math.max(0, Math.min(1, (ax - spawnX) / (stopX - spawnX))), l: Math.max(-1, Math.min(1, ((ay - laneTop) / (laneBot - laneTop)) * 2 - 1)) };
  }
  /** Screen spot of a road position (for the UI). */
  roadXY(p: number, l: number, path = 0) { return this.toScreen(p, l, path); }
  // ---------- street gadgets ----------
  private gadgetG?: Phaser.GameObjects.Graphics;
  private gadgetIcons = new Map<number, Phaser.GameObjects.Text>();
  private wireHit = new Map<number, Set<Zombie>>();
  /** Selected gadget (the UI highlights it). */
  tdGsel = -1;
  private gadgetPics = new Map<number, Phaser.GameObjects.Image>();
  /** A gadget's painted picture on the road (false until it has loaded). `left` fades a worn-down junk pile. */
  private gadgetArt(id: number, kind: string, cx: number, cy: number, rx: number, ry: number, left: number) {
    const px = this.px, stands = kind === 'tower' || kind === 'light';
    const w = kind === 'tower' ? 46 * px : kind === 'light' ? 18 * px : kind === 'mine' ? 13 * px : Math.max(rx, ry, 9 * px) * 2.1;
    const m = artMeta(`g/${kind}`), a = m ? this.artTex(`g/${kind}`, (w * m[1]) / m[0]) : null;
    if (!a) return false;
    let im = this.gadgetPics.get(id);
    if (!im) { im = this.add.image(cx, cy, a.key); this.gadgetPics.set(id, im); }
    im.setTexture(a.key).setOrigin(0.5, stands ? 0.85 : 0.5).setPosition(cx, stands ? cy + 4 * px : cy).setScale(w / a.w).setDepth(stands ? cy : 2.5)
      .setAlpha(kind === 'junk' ? 0.35 + 0.65 * left : 1);
    return true;
  }
  private tdGadgets(dt: number) {
    const gs = run.gadgets, px = this.px;
    if (!this.gadgetG) this.gadgetG = this.add.graphics().setDepth(2);
    const g = this.gadgetG; g.clear();
    // icons: one per gadget
    for (const [id, t] of this.gadgetIcons) if (!gs.some((x) => x.id === id)) { t.destroy(); this.gadgetIcons.delete(id); this.wireHit.delete(id); }
    for (const [id, im] of this.gadgetPics) if (!gs.some((x) => x.id === id)) { im.destroy(); this.gadgetPics.delete(id); }
    const wave = this.phase === 'wave' && !run.mirror, n = run.s?.wave ?? 1;
    for (const gd of gs) {
      const gp = gd.path ?? 0, pu = this.pU(gp), d = gadgetDef(gd.kind), rp = d.rp * pu, [cx, cy] = this.toScreen(gd.p, gd.l, gp);
      const [ex, ey] = this.toScreen(gd.p + rp, gd.l, gp), [lx, ly] = this.toScreen(gd.p, Math.max(-1, Math.min(1, gd.l + d.rl)), gp);
      let rx = Math.hypot(ex - cx, ey - cy), ry = this.mz ? Math.hypot(lx - cx, ly - cy) : ((this.lay.laneBot - this.lay.laneTop) / 2) * d.rl * px;
      if (this.mz) rx = ry = Math.max(rx, ry, 10 * px);
      const sel = gd.id === this.tdGsel;
      // the painted gadget (flat ones lie on the road; the tower and the floodlight stand up)
      const gArt = this.gadgetArt(gd.id, gd.kind, cx, cy, rx, ry, gd.kind === 'junk' ? (gd.uses ?? JUNK_HP) / JUNK_HP : 1);
      // the zone
      if (gArt) {
        if (gd.kind === 'oil' && (gd.fire ?? 0) > 0) { g.fillStyle(0xff6a1a, 0.35 + Math.random() * 0.15); g.fillEllipse(cx, cy, rx * 2.1, ry * 2.1); if (Math.random() < dt * 40) this.part('fire', cx + (Math.random() - 0.5) * rx * 2, cy + (Math.random() - 0.5) * ry * 2, { vy: -30 * px, life: 0.5, s0: (5 * px) / 56, s1: (2 * px) / 56, a: 0.9 }); }
        if (gd.kind === 'light') { g.fillStyle(0xfff2b0, 0.2 + 0.04 * Math.sin(this.time.now / 300)); g.fillEllipse(cx, cy, rx * 2, ry * 2); }
        if (gd.kind === 'mine' && Math.floor(this.time.now / 400) % 2) { g.fillStyle(0xff3030, 0.8); g.fillCircle(cx, cy - 2 * px, 1.6 * px); }
      } else if (gd.kind === 'wire' && this.mz) {   // coils across the road, whichever way it runs here
        g.lineStyle(1.4 * px, 0x9aa0a8, 0.95);
        for (const off of [-0.45, 0.45]) { g.beginPath(); for (let i = 0; i <= 10; i++) { const [wx, wy] = this.toScreen(gd.p + rp * (off + (i % 2 ? 0.35 : -0.35)), gd.l - d.rl + (2 * d.rl * i) / 10, gp); if (i) g.lineTo(wx, wy); else g.moveTo(wx, wy); } g.strokePath(); }
      } else if (gd.kind === 'wire') {
        g.lineStyle(1.4 * px, 0x9aa0a8, 0.95);
        for (let k = -1; k <= 1; k += 2) { g.beginPath(); const steps = 10; for (let i = 0; i <= steps; i++) { const yy = cy - ry + (2 * ry * i) / steps, xx = cx + k * rx * 0.45 + (i % 2 ? rx * 0.35 : -rx * 0.35); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.strokePath(); }
        g.fillStyle(0x6a4a2a, 1); for (const yy of [cy - ry, cy + ry]) g.fillRect(cx - 1.5 * px, yy - 3 * px, 3 * px, 6 * px);
      } else if (gd.kind === 'oil') {
        g.fillStyle(0x0b0d10, 0.82); g.fillEllipse(cx, cy, rx * 2, ry * 2);
        g.fillStyle(0x3a3060, 0.35); g.fillEllipse(cx - rx * 0.2, cy - ry * 0.25, rx * 0.9, ry * 0.5);
        if ((gd.fire ?? 0) > 0) { g.fillStyle(0xff6a1a, 0.35 + Math.random() * 0.15); g.fillEllipse(cx, cy, rx * 2.1, ry * 2.1); if (Math.random() < dt * 40) this.part('fire', cx + (Math.random() - 0.5) * rx * 2, cy + (Math.random() - 0.5) * ry * 2, { vy: -30 * px, life: 0.5, s0: (5 * px) / 56, s1: (2 * px) / 56, a: 0.9 }); }
      } else if (gd.kind === 'mine') {
        g.fillStyle(0x3a4a2a, 1); g.fillCircle(cx, cy, 4 * px); g.lineStyle(px, 0x1a2010, 1); g.strokeCircle(cx, cy, 4 * px);
        g.fillStyle(Math.floor(this.time.now / 400) % 2 ? 0xff3030 : 0x601010, 1); g.fillCircle(cx, cy, 1.2 * px);
      } else if (gd.kind === 'light') {
        g.fillStyle(0xfff2b0, 0.2 + 0.04 * Math.sin(this.time.now / 300)); g.fillEllipse(cx, cy, rx * 2, ry * 2);
        g.fillStyle(0x30343c, 1); g.fillRect(cx - 1.5 * px, cy - 2 * px, 3 * px, 9 * px); g.fillStyle(0xfff6c8, 1); g.fillCircle(cx, cy - 3 * px, 2.6 * px);
      } else if (gd.kind === 'junk') {
        const left = (gd.uses ?? JUNK_HP) / JUNK_HP;
        const cols = [0x6a5a48, 0x8a6a4a, 0x4a5058, 0x7a3a2a, 0x5a6a50];
        for (let i = 0; i < 9; i++) { if (i / 9 > left + 0.05) continue; const ox = ((i * 37) % 11 - 5) / 5, oy = ((i * 53) % 13 - 6) / 6; g.fillStyle(cols[i % cols.length], 1); g.fillRect(cx + ox * rx * 0.8 - 3 * px, cy + oy * ry * 0.8 - 2 * px, (5 + (i % 3) * 2) * px, (4 + (i % 2) * 2) * px); }
        g.lineStyle(px, 0x2a2420, 0.8).strokeEllipse(cx, cy, rx * 2, ry * 2);
      } else if (gd.kind === 'tower') {
        const k = 1.5 * px;   // stilts, cross-bracing and a plank platform
        g.fillStyle(0x000000, 0.25).fillEllipse(cx, cy + 9 * k, 34 * k, 6 * k);
        g.fillStyle(0x3a2e22, 1); for (const dx of [-11, 11]) g.fillRect(cx + dx * k - k, cy - 4 * k, 2.2 * k, 13 * k);
        g.lineStyle(k * 0.8, 0x3a2e22, 1).lineBetween(cx - 11 * k, cy + 9 * k, cx + 11 * k, cy - 2 * k).lineBetween(cx + 11 * k, cy + 9 * k, cx - 11 * k, cy - 2 * k);
        g.fillStyle(0x6a5238, 1).fillRect(cx - 15 * k, cy - 4 * k, 30 * k, 5 * k);
        g.fillStyle(0x8a6a48, 1).fillRect(cx - 15 * k, cy - 4 * k, 30 * k, 1.5 * k);
        g.lineStyle(k * 0.5, 0x4a3a28, 1); for (let i = -10; i <= 10; i += 5) g.lineBetween(cx + i * k, cy - 4 * k, cx + i * k, cy + k);
      } else if (gd.kind === 'sandbag') {
        const left = gd.uses ?? 0;
        if (this.mz) { for (let i = 0; i < 9; i++) { const [bx, by] = this.toScreen(gd.p, -1 + (2 * (i + 0.5)) / 9, gp); g.fillStyle(i < Math.ceil((left / 5) * 9) ? 0xb89a62 : 0x5a4a32, 1); g.fillRoundedRect(bx - 4 * px, by - 3 * px, 8 * px, 6 * px, 2 * px); } }
        else for (let i = 0; i < 9; i++) { const yy = this.lay.laneTop * px + ((this.lay.laneBot - this.lay.laneTop) * px * (i + 0.5)) / 9; g.fillStyle(i < Math.ceil((left / 5) * 9) ? 0xb89a62 : 0x5a4a32, 1); g.fillRoundedRect(cx - 4 * px, yy - 3 * px, 8 * px, 6 * px, 2 * px); }
      }
      if (sel) { g.lineStyle(1.5 * px, 0xffd34d, 1); g.strokeEllipse(cx, cy, Math.max(rx * 2, 14 * px), Math.max(ry * 2, 14 * px)); }
      if (!gArt && !this.gadgetIcons.has(gd.id) && gd.kind !== 'mine' && gd.kind !== 'sandbag') this.gadgetIcons.set(gd.id, this.add.text(cx, cy - ry - 6 * px, d.icon, { fontSize: `${Math.round(9 * px)}px` }).setOrigin(0.5).setDepth(3).setAlpha(0.85));
      this.gadgetIcons.get(gd.id)?.setPosition(cx, cy - ry - 6 * px);
      // oil burns down, then cools before it can catch again
      if (gd.kind === 'oil' && gd.fire) { const was = gd.fire; gd.fire = gd.fire > 0 ? Math.max(0, gd.fire - dt) : Math.min(0, gd.fire + dt); if (was > 0 && gd.fire === 0) gd.fire = -8; }
      if (!wave) continue;
      // effects (the host / solo game only)
      const inside = this.zombies.filter((z) => z.alive && z.p < 1 && (z.path ?? 0) === gp && (((z.p - gd.p) / rp) ** 2 + (this.mz ? 0 : ((z.l - gd.l) / d.rl) ** 2)) <= 1);
      if (gd.kind === 'wire') {
        const seen = this.wireHit.get(gd.id) ?? new Set<Zombie>(); this.wireHit.set(gd.id, seen);
        for (const z of inside) {
          if (z.bossKind !== 'titan' && !this.noSlow(z)) { z.slow = Math.max(z.slow, z.boss ? 0.2 : 0.4); z.slowT = Math.max(z.slowT ?? 0, 0.25); }
          this.tdHit(z, (0.6 + n * 0.03) * dt, null, false);
          if (!seen.has(z)) { seen.add(z); gd.uses = (gd.uses ?? 1) - (z.boss ? 5 : 1); }
        }
        if ((gd.uses ?? 0) <= 0) { this.burst(cx, cy, 0x9aa0a8, 10); run.removeGadget(gd.id); }
      } else if (gd.kind === 'mine' && inside.length) {
        const dmg = 4 + n + n * n * 0.04;
        this.explode(cx, cy, 1.1); this.shake(160, 0.006); sfx.boom();
        for (const z of this.zombies) if (z.alive && (z.path ?? 0) === gp && Math.abs(z.p - gd.p) < 0.07 * pu && Math.abs(z.l - gd.l) < 0.3) this.tdHit(z, z.boss ? dmg * 0.5 : dmg, null, false, undefined, true, 'blast');
        for (const o of gs) if (o.kind === 'oil' && !o.fire && (o.path ?? 0) === gp && Math.abs(o.p - gd.p) < 0.12 * pu) o.fire = 6;   // the blast lights nearby oil
        run.removeGadget(gd.id);
      } else if (gd.kind === 'oil') {
        for (const z of inside) {
          if (z.bossKind !== 'titan' && !this.noSlow(z)) { z.slow = Math.max(z.slow, 0.3); z.slowT = Math.max(z.slowT ?? 0, 0.25); }
          if ((gd.fire ?? 0) > 0 && !(z.kind && ztype(z.kind).immune)) { z.burn = Math.max(z.burn, 1.5); const bd = 0.6 + n * 0.06; if (bd >= (z.burnDps ?? 0)) z.burnDps = bd; }
        }
        if (!gd.fire && inside.some((z) => z.burn > 0)) { gd.fire = 6; run.emit('change'); }
      } else if (gd.kind === 'light') for (const z of inside) z.litT = 0.2;
      else if (gd.kind === 'junk') {
        // zombies coming up to the pile steer round it; Brutes and bosses barge through and wear it down
        for (const z of this.zombies) {
          if (!z.alive || (z.path ?? 0) !== gp || z.p >= 1 || z.p < gd.p - 0.1 * pu || z.p > gd.p + rp || Math.abs(z.l - gd.l) > d.rl + 0.05) continue;
          if (z.boss || z.big) { if (z.p >= gd.p - rp) gd.uses = (gd.uses ?? JUNK_HP) - dt * (z.boss ? 12 : 4); continue; }
          let dir = z.l >= gd.l ? 1 : -1;
          if (Math.abs(gd.l + dir * (d.rl + 0.1)) > 1) dir = -dir;   // no room on that side
          z.l = Math.max(-1, Math.min(1, z.l + dir * dt * 1.8));
          if (Math.abs(z.l - gd.l) < d.rl && z.p > gd.p - rp) z.p = gd.p - rp;   // can't walk through it
        }
        if ((gd.uses ?? 0) <= 0) { this.burst(cx, cy, 0x6a5a48, 14); sfx.boom(); run.removeGadget(gd.id); }
      }
    }
    for (const z of this.zombies) { if (z.litT) z.litT = Math.max(0, z.litT - dt); if (z.doomT) z.doomT = Math.max(0, z.doomT - dt); }
  }
  /** Feet of a soldier in a rooftop slot (device px). Columns run back to front; rows top to bottom. */
  slotFeet(slot: number): [number, number] {
    if (isSpot(slot) && this.mz) { const [x, y] = slotSpot(slot), [sx, sy] = this.mzScreen(x, y); return [Math.round(sx), Math.round(sy + 12 * this.mz.k)]; }
    if (slot >= TOWER_SLOT) {   // on a Watch Tower: two places side by side on its platform
      const g = run.gadgets.find((x) => x.id === towerOf(slot)); if (!g) return [-999, -999];
      const [x, y] = this.toScreen(g.p, g.l), k = (slot - TOWER_SLOT) % 2;
      return [x + (k ? 7 : -7) * this.px, y - 2 * this.px];
    }
    const r = Math.floor(slot / COLS), c = slot % COLS, { bunkerRight, laneTop, laneBot } = this.lay;
    const ax = bunkerRight * (0.11 + 0.19 * c), ay = laneTop - 6 + (laneBot - laneTop + 8) * ((r + 0.78) / ROWS);
    return [Math.round(ax) * this.px, Math.round(ay) * this.px];
  }
  private slotBox(slot: number) {
    if (isSpot(slot) && this.mz) { const [x, y] = this.slotFeet(slot), w = 44 * this.mz.k, h = 56 * this.mz.k; return { x: x - w / 2, y: y - h * 0.86, w, h }; }
    if (slot >= TOWER_SLOT) { const [x, y] = this.slotFeet(slot), px = this.px, w = 13 * px, h = 19 * px; return { x: x - w / 2, y: y - h * 0.86, w, h }; }
    const [x, y] = this.slotFeet(slot), px = this.px, w = this.lay.bunkerRight * 0.18 * px, h = this.rowH() * px * 0.94;
    return { x: x - w / 2, y: y - h * 0.86, w, h };
  }
  /** Height of one rooftop row, in art px. */
  private rowH() { return (this.lay.laneBot - this.lay.laneTop + 8) / ROWS; }
  /** The slot under a tap, or -1. */
  /** Rooftop Classic: a free place on a Watch Tower under this point (or -1). */
  private towerSlotAt(x: number, y: number) {
    const r = this.roadAt(x, y); if (!r) return -1;
    const t = run.gadgets.find((g) => g.kind === 'tower' && Math.abs(g.p - r.p) < 0.06 && Math.abs(g.l - r.l) < 0.4); if (!t) return -1;
    const [a, b] = towerSlots(t.id), want = r.l < t.l ? a : b, other = want === a ? b : a;
    return !run.soldierAt(want) ? want : !run.soldierAt(other) ? other : want;
  }
  private slotAt(x: number, y: number) {
    // slots are small on a phone, so a tap takes the nearest slot (as long as it's on the rooftop)
    if (x > (this.lay.bunkerRight + 4) * this.px) return -1;
    let best = -1, bd = Infinity;
    for (let i = 0; i < SLOTS; i++) { const b = this.slotBox(i), d = Math.hypot(x - (b.x + b.w / 2), y - (b.y + b.h / 2)); if (d < bd) { bd = d; best = i; } }
    return bd < Math.max(this.slotBox(0).w, this.slotBox(0).h) * 1.2 ? best : -1;
  }
  private tdDrawSlots(g: Phaser.GameObjects.Graphics) {
    if (!run.s) return;
    this.drawGhost(g);
    if (this.mz) { this.tdDrawMaze(g); return; }
    const px = this.px, brk = this.phase === 'break';
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 220);
    const coop = run.coop;
    for (let i = 0; i < SLOTS; i++) {
      const b = this.slotBox(i), used = run.soldierAt(i), sel = i === this.tdSel;
      if (coop && used) { const o = run.player(used.owner); g.fillStyle(Phaser.Display.Color.HexStringToColor(PLAYER_COLORS[o?.section ?? 0] ?? '#ffffff').color, 0.35).fillEllipse(b.x + b.w / 2, b.y + b.h * 0.86, b.w * 0.8, b.h * 0.22); }
      if (used && !sel) continue;
      if (coop && !run.canBuildAt(i) && !sel) continue;   // other players' sections stay clear
      const a = sel ? 0.95 : this.tdPlacing ? 0.35 + 0.4 * pulse : brk ? 0.22 : 0.1;
      g.fillStyle(sel ? 0xffd34d : 0xffffff, sel ? 0.16 : a * 0.18).fillRoundedRect(b.x, b.y, b.w, b.h, 3 * px);
      g.lineStyle(px * (sel ? 1 : 0.6), sel ? 0xffd34d : 0xffffff, a).strokeRoundedRect(b.x, b.y, b.w, b.h, 3 * px);
      if (!used && (brk || this.tdPlacing || sel)) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; g.lineStyle(px * 0.8, sel ? 0xffd34d : 0xffffff, a).lineBetween(cx - 3 * px, cy, cx + 3 * px, cy).lineBetween(cx, cy - 3 * px, cx, cy + 3 * px); }
    }
    // Watch Tower slots: shown like rooftop slots (yours only), for placing and when selected
    for (const tg of run.gadgets) if (tg.kind === 'tower' && run.canBuildAt(towerSlots(tg.id)[0])) for (const i of towerSlots(tg.id)) {
      const b = this.slotBox(i), used = run.soldierAt(i), sel = i === this.tdSel;
      if (used && !sel) continue;
      const a = sel ? 0.95 : this.tdPlacing ? 0.35 + 0.4 * pulse : brk ? 0.3 : 0.15;
      g.fillStyle(sel ? 0xffd34d : 0xffffff, sel ? 0.16 : a * 0.2).fillRoundedRect(b.x, b.y, b.w, b.h, 3 * px);
      g.lineStyle(px * (sel ? 1 : 0.6), sel ? 0xffd34d : 0xffffff, a).strokeRoundedRect(b.x, b.y, b.w, b.h, 3 * px);
    }
    // auras: a soft ring under every aura soldier; the selected one also tints the slots it covers.
    // Boosted soldiers (by an aura, or by Rally) wear a small arrow.
    const AURA = 0xb77bff, now = run.s.clock ?? 0;
    const selU = this.tdSel >= 0 ? run.soldierAt(this.tdSel) : undefined;
    for (const o of run.s.soldiers) {
      const b = this.slotBox(o.slot), cx = b.x + b.w / 2, fy = b.y + b.h * 0.86;
      if (run.ownStats(o).aura) {
        g.lineStyle(px * 0.9, AURA, 0.35 + 0.3 * pulse).strokeEllipse(cx, fy, b.w * 1.05, b.h * 0.34);
        if (selU === o) for (let i = 0; i < SLOTS; i++) if (slotDist(i, o.slot) <= AURA_SLOTS) { const c = this.slotBox(i); g.fillStyle(AURA, 0.14).fillRoundedRect(c.x, c.y, c.w, c.h, 3 * px); g.lineStyle(px * 0.6, AURA, 0.5).strokeRoundedRect(c.x, c.y, c.w, c.h, 3 * px); }
      }
      const bz = run.boostsOf(o), rallied = !o.hero && (this.rally.get(o.owner) ?? 0) > now;
      const auraHit = bz.auras.some((a) => a.src.id !== o.id);
      if (auraHit || rallied) {
        const ax = b.x + b.w * 0.86, ay = b.y + b.h * 0.18, s2 = 2.4 * px, col = rallied ? 0x6fe08f : 0xffd34d, hi = selU && bz.auras.some((a) => a.src === selU);
        g.fillStyle(col, hi ? 1 : 0.85).fillTriangle(ax - s2, ay + s2 * 0.6, ax + s2, ay + s2 * 0.6, ax, ay - s2 * 0.9);
        if (hi) g.lineStyle(px * 0.8, AURA, 0.9).strokeRoundedRect(b.x, b.y, b.w, b.h, 3 * px);
      }
    }
    // the selected soldier's reach: a band up the road
    const u = selU;
    if (u) {
      const st = run.stats(u), top = this.lay.roadTop * px, bot = this.lay.roadBot * px, tw = u.slot >= TOWER_SLOT ? run.gadgets.find((x) => x.id === towerOf(u.slot)) : undefined;
      const [rx] = this.toScreen(tw ? tw.p - st.range * 0.6 : 1 - st.range, 0), [x0] = tw ? this.toScreen(Math.min(1, tw.p + st.range * 0.4), 0) : [this.lay.stopX * px];
      g.fillStyle(0xffd34d, 0.07).fillRect(Math.min(x0, rx), top, Math.abs(rx - x0), bot - top);
      g.fillStyle(0xffd34d, 0.55);
      for (let y = top; y < bot; y += 6 * px) { g.fillRect(Math.round(rx), y, px, 3 * px); if (tw) g.fillRect(Math.round(x0), y, px, 3 * px); }
    }
  }
  /** The maze map's overlay: co-op zones (while placing or between waves), each soldier's owner colour, the selected
   * spot or soldier with its range circle (and aura reach), and boosted soldiers' arrows. */
  private tdDrawMaze(g: Phaser.GameObjects.Graphics) {
    const s = run.s!, m = this.mz!, px = this.px, brk = this.phase === 'break', pulse = 0.5 + 0.5 * Math.sin(this.time.now / 220);
    const zones = run.coop && s.space !== 'shared' && s.players.length > 1;
    if (zones && (this.tdPlacing || brk)) zoneRects(s.players.length).forEach(([x, y, w, h], k) => {
      const p = s.players.find((q) => q.section === k), col = Phaser.Display.Color.HexStringToColor(PLAYER_COLORS[k] ?? '#ffffff').color;
      const [ax, ay] = this.mzScreen(x, y), [bx, by] = this.mzScreen(x + w, y + h), mine = p?.id === run.me || !!p?.out;
      g.fillStyle(col, mine ? (this.tdPlacing ? 0.1 + 0.06 * pulse : 0.06) : 0.03).fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      g.lineStyle(px * 0.8, col, mine ? 0.6 : 0.25).strokeRect(Math.min(ax, bx) + px, Math.min(ay, by) + px, Math.abs(bx - ax) - 2 * px, Math.abs(by - ay) - 2 * px);
    });
    for (const u of s.soldiers) if (isSpot(u.slot)) {
      const [fx, fy] = this.slotFeet(u.slot), o = run.player(u.owner);
      if (run.coop) g.fillStyle(Phaser.Display.Color.HexStringToColor(PLAYER_COLORS[o?.section ?? 0] ?? '#ffffff').color, 0.45).fillEllipse(fx, fy, 30 * m.k, 10 * m.k);
      if (run.ownStats(u).aura) g.lineStyle(px * 0.9, 0xb77bff, 0.35 + 0.3 * pulse).strokeEllipse(fx, fy, 40 * m.k, 14 * m.k);
      if (u.ult) { g.fillStyle(0xffd34d, 0.12 + 0.08 * pulse).fillEllipse(fx, fy, 58 * m.k, 20 * m.k); g.lineStyle(px * 1.6, 0xffd34d, 0.6 + 0.4 * pulse).strokeEllipse(fx, fy, 50 * m.k, 17 * m.k); g.lineStyle(px, 0xfff2b0, 0.5).strokeEllipse(fx, fy, 60 * m.k, 21 * m.k); }
      const bz = run.boostsOf(u), rallied = !u.hero && (this.rally.get(u.owner) ?? 0) > (s.clock ?? 0);
      if (bz.auras.some((a) => a.src.id !== u.id) || rallied) { const ax = fx + 16 * m.k, ay = fy - 50 * m.k, s2 = 2.4 * px; g.fillStyle(rallied ? 0x6fe08f : 0xffd34d, 0.9).fillTriangle(ax - s2, ay + s2 * 0.6, ax + s2, ay + s2 * 0.6, ax, ay - s2 * 0.9); }
    }
    if (this.tdSel < 0) return;
    const u = run.soldierAt(this.tdSel), [x, y] = slotSpot(this.tdSel), [cx, cy] = this.mzScreen(x, y);
    if (!u) {   // an empty spot picked before a soldier: a marker, red if nothing can stand there
      const ok = run.spotOk(this.tdSel) && run.canBuildAt(this.tdSel);
      g.lineStyle(px * 1.2, ok ? 0xffd34d : 0xff4a4a, 0.95).strokeCircle(cx, cy, 24 * m.k);
      g.fillStyle(ok ? 0xffd34d : 0xff4a4a, 0.18).fillCircle(cx, cy, 24 * m.k);
      return;
    }
    const st = run.stats(u);
    if (st.range < 0.999 && !(u.cls === 'plane' && !u.hero)) { const r = st.range * RANGE_UNITS * m.k, [rx, ry] = this.mzScreen(...this.unitXY(u)); g.fillStyle(0xffd34d, 0.08).fillCircle(rx, ry, r); g.lineStyle(px, 0xffd34d, 0.6).strokeCircle(rx, ry, r); }
    if (u.cls === 'plane') { g.lineStyle(1.2 * px, 0x8ad0ff, 0.7); for (let i = 0; i < 64; i += 2) { const [x0, y0] = this.mzScreen(...this.routePoint(u.route ?? 0, (i / 64) * 6.283, x, y)), [x1, y1] = this.mzScreen(...this.routePoint(u.route ?? 0, ((i + 1) / 64) * 6.283, x, y)); g.lineBetween(x0, y0, x1, y1); } }
    const own = run.ownStats(u);
    if (own.aura) { const ar = auraUnits(own); g.lineStyle(px * 0.8, 0xb77bff, 0.7).strokeCircle(cx, cy, ar * m.k); this.buffMarks(g, x, y, ar, u.id); }
    g.lineStyle(px, 0xffd34d, 0.95).strokeEllipse(cx, cy + 12 * m.k, 34 * m.k, 12 * m.k);
  }
  /** Set health, cash and lives on a zombie made by makeZombie. */
  private tdStats(z: Zombie, hp: number, cash: number, lives: number) {
    z.hpMax = hp; z.lnHp = Math.log(Math.max(1, hp)); z.hp = 1; z.cash = cash; z.lives = lives; z.wave = true; z.horde = true; z.pay = 0;
  }
  /** A zombie of type `kind` (greens at level `lvl`) on road `path` at p / lane l. `mult` scales big zombies' health. */
  private tdSpawn(kind: string, lvl: number, at: { p: number; l: number; path: number }, camo: boolean, regrow: boolean, mult: number) {
    const zt = ztype(kind), green = kind === 'green';
    const z = this.makeZombie(zt.look, 1, 0, false, false, zt.armour ? 'armored' : null, 0);
    const hp = green ? Math.max(1, Math.min(5, lvl)) : zt.big || kind === 'bloater' ? Math.max(1, Math.round(zt.hp * mult)) : zt.hp;
    this.tdStats(z, hp, 0, 1);
    z.kind = kind; z.camo = camo; z.regrow = regrow; z.big = !!zt.big; z.mult = mult; z.armoured = !!zt.armour; z.announced = true;
    // maze maps: single file down the middle of the road (owner 2026-11-29), with a hair of wobble so they don't stack exactly
    z.path = at.path; z.p = at.p; z.l = this.mz ? (Math.random() - 0.5) * 0.16 : at.l;
    z.scale = zt.scale; z.tint = zt.tint;
    z.speed = ((green ? GREEN_SPEED[hp] : zt.speed) * (0.94 + Math.random() * 0.12)) / C.walkSec;
    if (green) { z.gLv = hp; z.tint = GREEN_TINT[hp]; }
    this.zombies.push(z);
    return z;
  }
  /** A green's level now (its health in levels, rounded up). */
  private gLevel(z: Zombie) { return Math.max(0, Math.min(5, Math.ceil(z.hp * (z.hpMax ?? 1) - 1e-6))); }
  /** The level a green is drawn at (owner 2026-12-05: a zombie keeps its look when hit, an armoured one doesn't lose its
   * armour piece by piece): the highest it has been, so hits never strip it but regrowing still shows. */
  private gLook(z: Zombie) { return (z.lvLook = Math.max(z.lvLook ?? 0, this.gLevel(z))); }
  /** Hits a zombie would cost if it got through now: what's left of it plus everything it breaks into. */
  private tdLeft(z: Zombie) {
    // a boss costs most of your lives, fewer the more it was worn down
    if (z.boss) return Math.ceil((run.s?.maxLives ?? run.diff.lives) * 0.8 * (z.share ?? 1) * (0.3 + 0.7 * Math.max(0, Math.min(1, z.hp))));
    const own = Math.ceil(Math.max(0, z.hp) * (z.hpMax ?? 1) - 1e-6), zt = ztype(z.kind ?? 'green');
    const kids = (zt.children ?? []).reduce((a, c) => a + c.n * rbe(c.k, c.lvl ?? 1, z.mult ?? 1), 0);
    const n = Math.max(1, own + kids);
    return z.big ? Math.min(n, Math.ceil((run.s?.maxLives ?? run.diff.lives) * 0.8)) : n;
  }
  /** Can a soldier with these stats pick this zombie as a target? Stealth zombies need detection (or a floodlight). */
  private canSee(st: Stats | null, z: Zombie) { return (!z.camo && !z.mist) || !!st?.detect || (z.litT ?? 0) > 0; }
  /** White, Grey and Purple zombies can't be slowed. */
  private noSlow(z: Zombie) { const zt = z.kind ? ztype(z.kind) : null; return !!(zt?.immune || zt?.frostProof); }
  /** Send in the next wave (Start button). */
  tdStartWave() {
    if (!run.active || this.phase !== 'break') return;
    if (run.mirror) { run.forward?.('go', {}); return; }
    run.s!.hold = false;
    const n = run.s!.wave, def = this.tdDef(n);
    this.tdw = { n, def, t: 0, i: 0, bossOut: !def.boss, bossDown: false };
    if (def.boss) { const bd = M.BOSSES[M.hordeDef(def.boss.kind).boss]; this.showBanner(`WAVE ${n}`, `BOSS WAVE · ${bd.name.toUpperCase()}`, 'warn', 1500); this.cameras.main.flash(250, 255, 40, 40); sfx.hordeStart(); }
    else { this.showBanner(`WAVE ${n}`, '', 'info', 900); sfx.nextCard(); }
    log('event', `td wave ${n} start (${def.spawns.length} zombies${def.boss ? ', boss' : ''})`);
    this.setPhase('wave');
  }
  /** Wave n, with zombie health scaled for the party size. */
  private tdDef(n: number) {
    const def = waveDef(n, run.diff, !!run.mode.mutations), m = run.hpMult;
    if (m !== 1) { def.hpMult *= m; if (def.boss) def.boss.hp *= m; }
    return def;
  }
  /** How far across the battlefield (0 left … 1 right) a soldier stands, or a road spot is: the upgrade panel opens on
   * the other side. */
  tdSideOf(slot: number) { return this.slotFeet(slot)[0] / Math.max(1, this.W); }
  tdSideOfRoad(p: number, l: number, path = 0) { return this.toScreen(p, l, path)[0] / Math.max(1, this.W); }
  /** The boss on the road (for the health bar at the top), or null. Co-op guests read the host's health. */
  tdBoss(): { name: string; frac: number; tint: number; armour?: number } | null {
    // several bosses can be out at once: the bar follows the toughest one still standing, and says how many more there are
    const bs = this.zombies.filter((q) => q.alive && q.boss && q.wave);
    if (!bs.length) return null;
    const z = bs.reduce((a, q) => ((q.hpMax ?? 0) > (a.hpMax ?? 0) ? q : a));
    const bd = z.bossKind ? M.BOSSES[z.bossKind] : null;
    // armour (the Iron Juggernaut): a second bar that has to be worn down to nothing before its health moves
    const amax = z.armourMax ?? (z.bossKind === 'juggernaut' ? 0.6 / M.BOSSES.juggernaut.hp : 0);
    if (z.armour !== undefined && z.armour > 0 && !z.armourMax) z.armourMax = Math.max(amax, z.armour);
    const armour = z.armourMax ? Math.max(0, Math.min(1, (z.armour ?? 0) / z.armourMax)) : undefined;
    return { name: `${bd?.name ?? 'Boss'}${bs.length > 1 ? ` +${bs.length - 1}` : ''}`, frac: Math.max(0, Math.min(1, z.hp)), tint: z.tint ?? 0xff5a5a, armour };
  }
  /** Live info for the UI. */
  tdInfo() {
    const left = (this.tdw.def ? this.tdw.def.spawns.length - this.tdw.i + (this.tdw.bossOut ? 0 : 1) : 0) + this.zombies.filter((z) => z.alive && z.wave).length;
    return { phase: this.phase, n: run.s?.wave ?? 0, left };
  }
  private tdTick(dt: number) {
    // auto waves: the next one starts by itself after a short beat
    if (run.mirror) return;   // a co-op guest draws the host's game; it doesn't run its own
    if (this.phase === 'break' && run.active && !run.s?.hold && (run.autoWave || run.mode.rush) && this.phaseT >= (run.mode.rush ? 0.15 : AUTO_DELAY)) this.tdStartWave();   // Rush Hour: no breaks
    if (this.phase !== 'wave' || !run.s) return;
    run.s.clock = (run.s.clock ?? 0) + dt;   // hero cooldowns run on wave time
    this.tdHeroTick(dt);
    this.tdRegrow(dt);
    const w = this.tdw, def = w.def!;
    w.t += dt;
    while (w.i < def.spawns.length && def.spawns[w.i].at <= w.t) {
      const sp = def.spawns[w.i++];
      const open = this.mz ? openRoads(this.mz.m, def.n) : [0], path = open[(w.i - 1) % open.length];
      const gp = this.graveP(path, w.i);
      const z = this.tdSpawn(sp.type, sp.lvl ?? 1, { p: gp ?? -0.02 - Math.random() * 0.04, l: Math.random() * 2 - 1, path }, !!sp.camo, !!sp.regrow, def.hpMult);
      if (gp !== null && z) { const [gx, gy] = this.zScreen(z); this.burst(gx, gy, 0x5a4030, 10); }
    }
    if (!w.bossOut && w.i >= def.spawns.length && w.t >= def.duration + 1) {
      w.bossOut = true;
      // the wave's own boss leads; the bosses of earlier waves walk on behind it, each with its share of the health
      def.boss!.pack.forEach((slot, i) => {
        const h = M.hordeDef(slot.kind), bd = M.BOSSES[h.boss];
        const boss = this.makeZombie(bd.look, 1, 0, true, true);
        if (this.mz) { const open = openRoads(this.mz.m, def.n); boss.path = open[Math.floor(Math.random() * open.length)]; }
        // the Iron Juggernaut's armour is part of its toughness, not extra on top: less health, and plating worth a
        // quarter of it that takes half damage, so the whole fight is about as long as any other boss of that wave
        const jug = h.boss === 'juggernaut', hp = def.boss!.hp * slot.share;
        this.tdStats(boss, hp * (jug ? TD_JUG_HP : 1), Math.round(hp * BOSS_CASH * cashRate(def.n)), Math.ceil(run.diff.lives * 0.8 * slot.share));
        boss.bossKind = h.boss; boss.look = bd.look; boss.scale = bd.scale * (i ? 0.78 : 1); boss.tint = bd.tint; boss.speed *= bd.speed; boss.share = slot.share;
        boss.p = -0.02 - i * 0.07;
        this.tdBossPace(boss, bd.speed);
        if (jug) { boss.armour = TD_JUG_ARMOUR; boss.armourMax = TD_JUG_ARMOUR; }
        if (h.boss === 'leaper') { boss.hopT = 1.2 + i; boss.air = 0; }
        if (h.boss === 'brood') boss.spawnT = 2.5;
        this.zombies.push(boss);
      });
      const lead = M.BOSSES[M.hordeDef(def.boss!.pack[0].kind).boss], more = def.boss!.pack.length - 1;
      this.showBanner(lead.name.toUpperCase(), more ? `AND ${more} MORE BOSS${more > 1 ? 'ES' : ''}` : lead.desc.toUpperCase(), 'warn', 1800); this.cameras.main.flash(200, 255, 60, 60); sfx.hordeStart();
    }
    if (w.i >= def.spawns.length && w.bossOut && !this.zombies.some((z) => z.alive && z.wave)) {
      const n = w.n, boss = !!def.boss;
      const tour = !run.s.map || run.s.map === 'tour';
      if (boss && w.bossDown) { this.showBanner(def.boss && def.boss.pack.length > 1 ? 'BOSSES DOWN!' : 'BOSS DOWN!', `+$${100 + n}${tour ? ' · NEW BATTLEGROUND AHEAD' : ''}`, 'win', 1600); sfx.hordeWon(); this.newGround = tour; }
      else this.showBanner(`WAVE ${n} CLEARED`, `+$${100 + n}`, 'win', 900);
      this.tdw.def = null;
      this.setPhase('break');
      const grow = run.s.soldiers.map((u) => [u, run.vetOf(u)?.n ?? -1] as const);
      run.waveCleared(n);
      // units that grew stronger this wave (Basic Training and the like) show a rising arrow (owner 2026-12-06)
      for (const [u, was] of grow) { const v = run.vetOf(u); if (v && v.n > was) this.powerUp(u, v); }
      if (this.newGround) this.changeGround();
    }
  }
  /** Hit a zombie for `dmg` levels. The kind of hit matters: armour stops plain hits (not armour-piercing ones, explosions
   * or burns), Black and Grey shrug off explosions, Purple doesn't burn; 'pct' (abilities) gets through everything.
   * Every level knocked off pays $1. */
  private tdHit(z: Zombie, dmg: number, st: Stats | null, crit: boolean, by?: number, label = false, type: 'hit' | 'blast' | 'fire' | 'pct' = 'hit') {
    if (!z.alive || !z.hpMax || run.mirror || z.tun) return;   // guests: health comes from the host; nothing reaches into a tunnel
    const zt = z.kind ? ztype(z.kind) : null;
    if (type === 'hit' && z.armoured && !st?.ap) { this.clank(z, label); return; }
    if (type === 'blast' && zt?.blastProof) { this.clank(z, label); return; }
    if (type === 'fire' && zt?.immune) return;
    const eff = dmg * (1 + (z.mark ?? 0)) * ((z.litT ?? 0) > 0 ? 1.2 : 1) * ((z.doomT ?? 0) > 0 ? 3 : 1) * ((z.boss || z.big) && st ? st.bossDmg : 1);
    if (eff <= 0) return;
    if (by !== undefined) z.by = by;
    const max = z.hpMax, before = Math.ceil(z.hp * max - 1e-6);
    z.over = Math.max(0, eff - z.hp * max);
    if (z.regrow) z.regrowT = 0;   // regrowing waits until it hasn't been hit for a while
    this.damage(z, eff / max, label ? (eff >= 100 ? fmtInt(eff) : eff >= 10 ? eff.toFixed(0) : eff.toFixed(1).replace(/\.0$/, '')) : '', crit);
    if (!z.boss) { const after = z.alive ? Math.ceil(z.hp * max - 1e-6) : 0; if (before > after) { const extra = z.bounty ? run.bountyPay(z.bountyBy, (before - after) * z.bounty) : 0; this.tdPay(before - after + extra); if (extra) run.credit(z.bountyBy, extra); } }
    if (z.alive && z.kind === 'green') this.tdGreenLook(z);
  }
  /** Cash for levels knocked off (Hostile Takeover doubles it). */
  private tdPay(n: number) { run.gain(n * cashRate(run.s?.wave ?? 1) * (this.takeover > (run.s?.clock ?? 0) ? 2 : 1)); }
  /** A hit that does nothing (armour, blast-proof): a small grey "clank" now and then. */
  private clank(z: Zombie, label: boolean) {
    if (!label || this.textCd > 0 || fxLevel >= 3) return;
    this.textCd = FX_TEXT_GAP[fxLevel];
    const [x, y] = this.zombieCenter(z);
    this.floatText(z.armoured ? 'CLANK' : 'NO EFFECT', x, y - 14 * this.px, false);
  }
  /** A green that lost (or regrew) levels changes speed (and colour only when it regrows past its best). */
  private tdGreenLook(z: Zombie) {
    const lv = this.gLevel(z);
    if (lv === z.gLv || lv <= 0) return;
    z.gLv = lv; z.tint = GREEN_TINT[this.gLook(z)];   // (the look keeps its highest level; only the speed drops)
    z.speed = (GREEN_SPEED[lv] * (0.94 + Math.random() * 0.12)) / C.walkSec;
  }
  /** Regrowing greens get a level back every 2.5 s they go unhit, up to level 5... no further than they started. */
  private tdRegrow(dt: number) {
    for (const z of this.zombies) {
      if (!z.alive || !z.regrow || z.kind !== 'green' || !z.hpMax || z.p < 0 || z.p >= 1) continue;
      z.regrowT = (z.regrowT ?? 0) + dt;
      if (z.regrowT < 2.5) continue;
      z.regrowT = 0;
      const lv = this.gLevel(z);
      if (lv >= 5) continue;
      z.hpMax = 5; z.hp = Math.min(1, (lv + 1) / 5);   // health is counted out of 5 levels once it starts to grow
      this.tdGreenLook(z);
      const [x, y] = this.zombieCenter(z); this.burst(x, y, 0xff70c0, 4);
    }
  }
  private tdKilled(z: Zombie, x: number, y: number) {
    if (z.shredded) return;
    if (run.mirror) { if (z.boss) this.floatText('+$', x, y - 22 * this.px, false); return; }
    if (z.boss) { run.gain((z.cash ?? 0) * (this.takeover > (run.s?.clock ?? 0) ? 2 : 1)); this.floatText(`+$${z.cash}`, x, y - 22 * this.px, false); }
    // Father Mercy collects the souls of zombies that die in his range
    for (const h of run.s?.soldiers ?? []) if (h.hero === 'mercy' && this.inReach(h, run.stats(h), z)) {
      run.heroSoul(h);
      const [hx, hy] = this.slotFeet(h.slot);
      this.light(hx, hy - 14 * this.px, 16, h.path === 'hell' ? 0xff5030 : 0xfff0a0, 0.7, 0.3);
    }
    run.killed(z.by, this.mz ? roadPoint(this.mz.m, z.path ?? 0, z.p, z.l) : undefined);
    if (z.boss) this.tdw.bossDown = true;
    // it breaks into the next zombies down the ladder; the leftover of the killing blow carries into the first one
    const zt = z.kind ? ztype(z.kind) : null;
    if (!zt?.children) return;
    const over = z.over ?? 0;
    let k = 0;
    const kids: Zombie[] = [];
    for (const c of zt.children) for (let i = 0; i < c.n; i++, k++) {
      const off = (k - 0.5) * (this.mz ? 0.024 : 0.008) * this.pU(z.path ?? 0);
      kids.push(this.tdSpawn(c.k, c.lvl ?? 1, { p: Math.max(0, Math.min(0.995, z.p - off)), l: Math.max(-1, Math.min(1, z.l + (Math.random() - 0.5) * 0.5)), path: z.path ?? 0 }, !!z.camo, !!z.regrow, z.mult ?? 1));
    }
    for (const kid of kids) { kid.by = z.by; kid.bounty = z.bounty; kid.bountyBy = z.bountyBy; kid.burn = z.burn; kid.burnDps = z.burnDps; kid.burnBy = z.burnBy; kid.slow = z.slow; kid.slowT = z.slowT; }
    if (over > 0.001 && kids[0]) this.tdHit(kids[0], over, null, false, z.by, false, 'pct');
  }
  private tdLost() {
    this.showBanner('OVERRUN', `YOU HELD OUT TO WAVE ${run.s?.wave ?? 0}`, 'lose', 2200);
    this.cameras.main.flash(500, 255, 0, 0); this.shake(500, 0.012);
    sfx.hordeLost();
    this.clearZombies(true);
    this.tdw.def = null;
    this.setPhase('over');
    log('event', `td run lost on wave ${run.s?.wave}`);
  }
  /** Soldiers in their rooftop slots: sprites follow the run's list; each aims and fires with its own stats. */
  private tdShooters(dt: number) {
    const list = run.s?.soldiers ?? [];
    const want = new Set(list.map((u) => `td-${u.id}`));
    for (const [key, s] of this.shooters) if (!want.has(key)) { s.body.destroy(); s.mesh?.destroy(); s.mesh0?.destroy(); s.gun.destroy(); s.gunArt?.destroy(); s.flash.destroy(); s.shade?.destroy(); s.craft?.destroy(); this.shooters.delete(key); }
    for (const id of this.flyers.keys()) if (!want.has(`td-${id}`)) this.flyers.delete(id);
    for (const [id, arr] of this.pets) if (!want.has(`td-${id}`)) { for (const p of arr) p.img.destroy(); this.pets.delete(id); }
    const px = this.px, fit = this.tdFit(), sc = this.S * fit;
    // Units draw above the battlefield's colour grade (owner 2026-12-05: soldiers looked dull next to the helicopter,
    // which flies above it), in a band between the grade (8500) and shots (8590), still sorted top to bottom.
    const UD = (y: number) => this.unitDepth(y);
    this.crowd = fit;   // muzzle flashes and shadows follow the soldiers' size
    if (!this.streamG) this.streamG = this.add.graphics().setDepth(8590).setBlendMode(Phaser.BlendModes.ADD);
    this.streamG.clear();
    for (const u of list) {
      const key = `td-${u.id}`;
      let s = this.shooters.get(key);
      if (!s) {
        s = { body: this.add.sprite(0, 0, `hero-${u.cls}-0`).setOrigin(0.5, 1), gun: this.add.image(0, 0, `gun-${u.cls}`).setOrigin(3 / GUN_W, 6 / GUN_H),
          flash: this.add.image(0, 0, 'muzzle').setVisible(false).setBlendMode(Phaser.BlendModes.ADD), cls: u.cls, cd: Math.random() * 0.3, recoil: 0, flashT: 0, aim: 0, hop: 0.24 };
        this.shooters.set(key, s);
      }
      let st = run.stats(u);
      const now = run.s?.clock ?? 0;
      if (!u.hero && (this.rally.get(u.owner) ?? 0) > now) st = { ...st, rate: st.rate * 1.5 };
      if (u.hero === 'ghost' && (this.overwatch.get(u.id) ?? 0) > now) st = { ...st, rate: st.rate * 3, execute: 1 };
      const fz = u.hero ? this.frenzy.get(u.id) : undefined;
      if (fz && fz.until > now) st = { ...st, rate: st.rate * fz.mult };
      // a hero wears the costume of its level (a new step at 5, 10, 15 and 20); a soldier the one its upgrades give
      const looks = u.hero ? heroTiers(u.hero, run.heroLevel(u)) : u.tiers;
      if (st.spin) { if ((s.idle ?? 9) > 1) s.spinUp = Math.max(0, (s.spinUp ?? 0) - dt * 0.5); st = { ...st, rate: st.rate * (1 + st.spin * (s.spinUp ?? 0)) }; }
      let [fx, fy] = this.slotFeet(u.slot);
      const fl = FLYERS[u.cls];
      if (fl) { this.tdFly(u, st, s, fl, fx, fy, dt, sc, looks); continue; }
      const bob = Math.floor(this.time.now / 450 + u.slot) % 2;
      if (s.hop !== undefined) { fy -= Math.sin((1 - s.hop / 0.24) * Math.PI) * 4 * px; s.hop -= dt; if (s.hop <= 0) s.hop = undefined; }
      // it faces whatever it last shot at; the recoil rocks it back on its heels and squashes it a touch
      const face = s.face ?? 1, kick = Math.max(-1, Math.min(1, s.recoil / 4));
      s.idle = (s.idle ?? 9) + dt;
      // 2.5D pilot (owner 2026-12-05): a look with direction pictures (`-d0` down ... `-d4` up, the left side mirrored)
      const dirLook = u.hero ? null : unitArt(u.cls, looks, u.ult ? u.ultP ?? 0 : undefined, u.cls === 'rifle' && run.hasPerk(u.owner, NVG_PERK)), dirs = !!dirLook && !!artMeta(`${dirLook}-d0`);
      if (s.idle > 1.2 && !dirs) {   // nothing to shoot: the gun comes back level and sweeps slowly
        const rest = (face < 0 ? Math.PI : 0) + Math.sin(this.time.now / 900 + u.id) * 0.12 * face;
        s.aim += Phaser.Math.Angle.Wrap(rest - s.aim) * Math.min(1, dt * 5);
      }
      // attack moves: a lunge toward the target and back, and the weapon swinging through its arc
      let swing = 0;
      if (s.swing) { s.swing.t += dt; const f = Math.min(1, s.swing.t / s.swing.dur), e = 1 - (1 - f) ** 3; swing = face * (s.swing.from + (s.swing.to - s.swing.from) * e); if (f >= 1 && s.swing.t > s.swing.dur + 0.08) s.swing = undefined; }
      if (s.dash) { s.dash = Math.max(0, s.dash - dt * 4.5); const d = Math.sin(s.dash * Math.PI) * 9 * px * fit * (s.dashK ?? 1); fx += Math.cos(s.aim) * d; fy += Math.sin(s.aim) * d * 0.7; }
      // painted art: one picture with the weapon in hand, flipped to face the target and tipped toward it
      const ap0 = u.hero ? heroArt(u.hero, run.heroLevel(u)) : unitArt(u.cls, looks, u.ult ? u.ultP ?? 0 : undefined, u.cls === 'rifle' && run.hasPerk(u.owner, NVG_PERK));
      // Pose pictures (owner 2026-12-05, the Rifleman first): `-aim` while it has something to shoot, `-kick` for a
      // moment after each shot; a pose that isn't loaded yet falls back to the standing picture.
      let pose = ap0 && (s.idle ?? 9) < POSE_KICK && artMeta(`${ap0}-kick`) ? `${ap0}-kick` : ap0 && (s.idle ?? 9) < POSE_AIM && artMeta(`${ap0}-aim`) ? `${ap0}-aim` : null;
      const tex = (p: string) => this.artTex(p, HERO_H * RES * sc * ART_SOLDIER / refHeight(p) * (artMeta(p)?.[1] ?? 1), true);
      if (ap0 && artMeta(`${ap0}-aim`)) { tex(`${ap0}-aim`); if (artMeta(`${ap0}-kick`)) tex(`${ap0}-kick`); }   // load the poses before they are needed
      let dirAng: number | undefined;
      if (dirs && ap0) {   // the picture that points closest to where it aims: always facing its last target
        // 32 directions (owner 2026-12-06, the standard): 17 pictures 11.25° apart (d0-d4 every 45°, q1 q3 q5 q7 and
        // o1 o3 ... o15 in between), mirrored for the left; a look missing them falls back to 16 or 8
        const n32 = !!artMeta(`${ap0}-o1`), n16 = !n32 && !!artMeta(`${ap0}-q1`);
        const steps = n32 ? 16 : n16 ? 8 : 4;
        const dn = (i: number) => (n32 ? (i % 4 === 0 ? `d${i / 4}` : i % 2 === 0 ? `q${i / 2}` : `o${i}`) : n16 ? (i % 2 ? `q${i}` : `d${i / 2}`) : `d${i}`);
        for (let d = 0; d <= steps; d++) tex(`${ap0}-${dn(d)}`);
        const ang = Math.atan2(Math.sin(s.aim), Math.cos(s.aim) * face);
        const d = Math.max(0, Math.min(steps, Math.round((Math.PI / 2 - ang) / (Math.PI / steps))));
        pose = `${ap0}-${dn(d)}`;
        // firing and reload frames for this direction, where the look has them (loaded once it is on the map)
        if (artMeta(`${pose}-f1`)) {
          const fr = (f: string) => (tex(`${pose}-${f}`), `${pose}-${f}`);
          for (const f of ['f1', 'f2', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']) tex(`${pose}-${f}`);
          const idle = s.idle ?? 9;
          // a shot cuts a reload short only in its first moment; after that the soldier finishes the swap (owner
          // 2026-12-06: the reload was almost never seen, the next zombie always cut it off)
          if (idle < 0.01 && (s.rl ?? 0) < RELOAD_LOCK) s.rl = undefined;
          else if (s.rl === undefined && (((s.shots ?? 0) > 0 && idle > RELOAD_IDLE) || ((s.shots ?? 0) >= RELOAD_CLIP && idle > FIRE_F2))) { s.rl = 0; s.shots = 0; }   // after a pause, or when the 8-round clip is spent
          if (s.rl === undefined && idle < FIRE_F1) pose = fr('f1');
          else if (s.rl === undefined && idle < FIRE_F2) pose = fr('f2');
          else if (s.rl !== undefined) {
            s.rl += dt / Math.max(1, run.speed);   // on the real clock, so it shows at 4x and 16x too
            let t = s.rl, i = 0;
            while (i < RELOAD_STEPS.length && t >= RELOAD_STEPS[i]) t -= RELOAD_STEPS[i++];
            if (i < RELOAD_STEPS.length) pose = fr(`r${i + 1}`); else s.rl = undefined;
          }
        }
        // that picture's gun direction on screen (the ground squashed by the 35° camera), mirrored to the facing
        const ga = Math.PI / 2 - d * Math.PI / steps, sa = Math.atan2(Math.sin(ga) * Math.sin(35 * Math.PI / 180), Math.cos(ga));
        dirAng = face < 0 ? Math.PI - sa : sa;
      }
      const pa = pose ? tex(pose) : null, ap = pa ? pose : ap0;
      const art = pa ?? (ap0 ? tex(ap0) : null);
      s.lens = undefined;
      if (art) {
        const m = art.m, k = (HERO_H * RES * sc * ART_SOLDIER) / refHeight(ap!) * (m[1] / art.h);
        // The picture moves as one piece (owner 2026-12-04: cutting the gun out of the painting split it in two on every
        // shot, with a hand sliding off and a notch in the body). A shot nudges the whole soldier back along the aim with
        // a small shoulder punch that settles at once; it leans only slightly toward the target, and breathes.
        const tilt = dirs ? swing * 0.35 : face * Math.max(-0.35, Math.min(0.35, Math.sin(s.aim))) * 0.15 + swing * 0.35;
        const back = Math.max(0, s.recoil) * px * fit * (pose && /-f\d$/.test(pose) ? 0.15 : 0.45), rx = -Math.cos(s.aim) * back, ry = -Math.sin(s.aim) * back * 0.3;
        const rot = tilt - face * Math.max(0, kick) * 0.035;
        const sx = k, sy = k;
        s.gunArt?.setVisible(false);
        s.body.setTexture(art.key).setOrigin(face < 0 ? 1 - m[2] : m[2], m[3]).setPosition(fx + rx, fy + ry).setDepth(UD(fy)).setFlipX(face < 0).setRotation(rot).setScale(sx, sy);
        this.bendAnim(u, st, s, art.key, m, dt);
        s.kCur = k;
        const fa = s.fadeDur ? Math.min(1, (s.fadeT ?? 0) / s.fadeDur) : 1;   // the new pose comes in on top, then the old one goes
        s.mesh!.setPosition(fx + rx, fy + ry).setDepth(UD(fy) + 0.001).setRotation(rot).setScale(k * face, k).setVisible(s.body.visible).setAlpha(Math.min(1, fa * 2));
        if (s.mesh0) { const a0 = 1 - Math.max(0, fa * 2 - 1); s.mesh0.setPosition(fx + rx, fy + ry).setDepth(UD(fy)).setRotation(rot).setScale((s.k0 ?? k) * face, s.k0 ?? k).setVisible(s.body.visible && a0 > 0.01).setAlpha(a0); }
        s.body.setAlpha(0);
        // the gun tip: from the feet to the painted muzzle, turned with the picture
        const ox = (m[4] - m[2]) * art.w * sx * face, oy = (m[5] - m[3]) * art.h * sy, c = Math.cos(rot), sn = Math.sin(rot);
        s.tip = [fx + rx + ox * c - oy * sn, fy + ry + ox * sn + oy * c];
        if (m[6] !== undefined && m[7] !== undefined) {   // the laser sight's lens (3D renders with a laser)
          const lx = (m[6] - m[2]) * art.w * sx * face, ly = (m[7] - m[3]) * art.h * sy;
          s.lens = [fx + rx + lx * c - ly * sn, fy + ry + lx * sn + ly * c]; s.lensAng = dirAng ?? s.aim;
        }
        const kp = ap0 && !dirs && artMeta(`${ap0}-kick`) ? `${ap0}-kick` : null, kt = kp ? (kp === ap ? art : tex(kp)) : null;
        if (kp && kt) {
          const km = kt.m, kk = (HERO_H * RES * sc * ART_SOLDIER) / refHeight(kp) * (km[1] / kt.h);
          s.kickFeet = [fx, fy]; s.kickOff = [(km[4] - km[2]) * kt.w * kk, (km[5] - km[3]) * kt.h * kk];
        } else s.kickOff = undefined;
      } else {
        s.tip = undefined; s.kickOff = undefined; s.gunArt?.setVisible(false); s.mesh?.setVisible(false); s.mesh0?.setVisible(false); s.body.setAlpha(1);
        s.body.setTexture(this.gearTex(u.cls, looks, bob)).setOrigin(0.5, 1).setPosition(fx, fy).setDepth(UD(fy))
          .setFlipX(face < 0).setRotation(-face * kick * 0.09).setScale(sc * (1 + kick * 0.03), sc * (1 - kick * 0.05));
      }
      // the Rifleman's Commander aura (Support 5, or its Ultimate): gold sparks drift up around it (owner 2026-12-05)
      if (u.cls === 'rifle' && !u.hero && (u.ult ? u.ultP === 2 : u.tiers[2] >= 5) && Math.random() < dt * (u.ult ? 18 : 6)) {   // (richer for The General)
        const a = Math.random() * 6.283, r = (10 + Math.random() * 22) * px * fit;
        this.part('spark', fx + Math.cos(a) * r, fy - 6 * px * fit + Math.sin(a) * r * 0.5, { vx: (Math.random() - 0.5) * 8 * px, vy: -(14 + Math.random() * 12) * px, life: 1.1 + Math.random() * 0.6, s0: 0.32, s1: 0.04, damp: 0.5, tint: 0xffd84a });
      }
      s.recoil = s.recoil > 0 ? Math.max(0, s.recoil - dt * 22) : Math.min(0, s.recoil + dt * 22);   // (a melee lunge is a negative kick)
      const gx = fx + (face * (HERO_GRIP.x - HERO_W / 2) * px - Math.cos(s.aim) * s.recoil * px) * fit;
      const gy = fy - ((HERO_H - HERO_GRIP.y) * px + bob * px + Math.sin(s.aim) * s.recoil * px) * fit;
      let gk = st.evo === undefined ? `gun-${u.cls}` : `gun-${u.cls}-u${st.evo}`;
      const gg = gearGun(u.cls, looks, st.evo);   // the gun with its upgrade parts
      if (gg) { if (!this.textures.exists(gg.key)) this.textures.addCanvas(gg.key, gg.canvas); gk = gg.key; }
      if (s.gun.texture.key !== gk) s.gun.setTexture(gk);
      if (s.lens && s.body.visible) this.laserBeam(s.lens, s.lensAng ?? s.aim, fit);
      // the Rally Point perk's look: a Rifleman with no Support upgrades still has a small aura, and stands in a faint ring
      if (u.cls === 'rifle' && !u.hero && !u.ult && !u.tiers[2] && st.aura && s.body.visible) { this.streamG.lineStyle(1.2 * px * fit, 0xffd84a, 0.22); this.streamG.strokeEllipse(fx, fy, 26 * px * fit, 9 * px * fit); }
      s.gun.setVisible(u.hero !== 'chad' && !art).setPosition(Math.round(gx), Math.round(gy)).setRotation(s.aim + swing).setFlipY(Math.cos(s.aim) < 0).setDepth(UD(fy) + 0.01).setScale(sc);
      if (u.cls === 'zoo' || u.cls === 'drone') this.tdPets(u, st, fx, fy, dt, looks);
      s.flash.setScale(sc * (s.flashK ?? 1) * (s.tip ? FLASH_ART : 1) * (s.flashS ?? 1) * (0.75 + 0.25 * Math.max(0, s.flashT) / 0.06)).setRotation(s.aim + (s.flashJ ?? 0));
      s.flashT -= TD ? dt / Math.max(1, run.speed) : dt;   // (the muzzle flash on the real clock too, like tracers)
      s.flash.setVisible(s.flashT > 0);
      if (s.flashT > 0) { const [mx, my] = s.flashAt ?? this.muzzle(s); s.flash.setPosition(mx, my).setDepth(UD(fy) + 0.02); }
      if (dt > 0 && this.phase === 'wave' && !this.benched(u)) { this.tdFire(u, st, s, dt); if (st.zone?.aimed) this.tdZoneAimed(u, st, s, dt); }
      if (u.cls === 'flamer' && !u.hero && this.phase === 'wave' && (s.idle ?? 9) < 0.45 && s.tx !== undefined) this.flameStream(s, this.shotFx(u, st), dt);
    }
  }
  /** A laser sight's beam: short, red, fading out (owner 2026-12-05: it should always show). */
  private laserBeam([x, y]: [number, number], ang: number, fit: number) {
    const g = this.streamG!, px = this.px, L = 34 * px * fit, c = Math.cos(ang), sn = Math.sin(ang);
    const seg = (a: number, b: number, w: number, col: number, al: number) => { g.lineStyle(w, col, al); g.lineBetween(x + c * L * a, y + sn * L * a, x + c * L * b, y + sn * L * b); };
    seg(0, 0.4, 2.2 * px * fit, 0xff2a20, 0.8); seg(0.4, 0.7, 1.8 * px * fit, 0xff2a20, 0.5); seg(0.7, 1, 1.4 * px * fit, 0xff2a20, 0.22);
    seg(0, 0.5, 0.7 * px * fit, 0xffd0c8, 0.8);
    g.fillStyle(0xff6050, 0.9); g.fillCircle(x, y, 1.4 * px * fit);
  }
  // ---------- flying units: they fight from where they are in the air ----------
  private flyers = new Map<number, { x: number; y: number; a: number; hd: number }>();
  /** Where a unit fights from, in map units: its spot, or (flying units) where it is in the air right now. */
  private unitXY(u: Placed): [number, number] {
    const f = FLYERS[u.cls] ? this.flyers.get(u.id) : undefined;
    return f ? [f.x, f.y] : slotSpot(u.slot);
  }
  /** Where a plane is on its route at angle `a`, in map units. Routes: 0 circles its base, 1 circles the whole map,
   * 2 a figure of eight across the map, 3 a figure of eight up and down it. */
  private routePoint(route: number, a: number, bx: number, by: number): [number, number] {
    const cx = MW / 2, cy = MH / 2;
    if (route === 1) return [cx + Math.cos(a) * MW * 0.4, cy + Math.sin(a) * MH * 0.4];
    if (route === 2) return [cx + Math.sin(a) * MW * 0.42, cy + Math.sin(a * 2) * MH * 0.2];
    if (route === 3) return [cx + Math.sin(a * 2) * MW * 0.3, cy + Math.sin(a) * MH * 0.42];
    return [Math.max(40, Math.min(MW - 40, bx + Math.cos(a) * 230)), Math.max(40, Math.min(MH - 40, by + Math.sin(a) * 200))];
  }
  /** A helicopter or plane. What's placed (and tapped) is its base: a helipad or a hangar. The aircraft itself goes
   * anywhere on the map: the helicopter chases the zombie its targeting picks and comes home when there's nothing
   * to shoot; the plane flies its route. Each fights whatever is within its own range of where it is. */
  /** Depth for a unit on the ground at screen y: above the colour grade, below shots (see `tdShooters`). */
  private unitDepth(y: number) { return 8501 + Math.max(0, Math.min(1, y / Math.max(1, this.H))) * 80; }
  private tdFly(u: Placed, st: Stats, s: Shooter, fl: { orbit: number; speed: number }, padX: number, padY: number, dt: number, sc: number, looks: readonly number[]) {
    const px = this.px, fit = this.crowd;
    // the base on the ground
    const pad = this.artTex(`u/${u.cls}/pad`, HERO_H * RES * sc * 0.95, true);
    if (pad) s.body.setTexture(pad.key).setOrigin(0.5, 0.75).setPosition(padX, padY).setDepth(this.unitDepth(padY - 20)).setRotation(0).setFlipX(false).setFlipY(false).setScale((HERO_W * RES * sc * 1.5) / pad.w);
    else s.body.setTexture(`base-${u.cls}`).setOrigin(0.5, 1).setPosition(padX, padY).setDepth(this.unitDepth(padY)).setRotation(0).setFlipX(false).setFlipY(false).setScale(sc);
    let gx = padX, gy = padY - 6 * px * fit, hd = 0;
    if (this.mz && isSpot(u.slot)) {
      const [bx, by] = slotSpot(u.slot);
      let f = this.flyers.get(u.id);
      if (!f) { f = { x: bx, y: by, a: Math.random() * 6.283, hd: 0 }; this.flyers.set(u.id, f); }
      const [ox, oy] = this.mzScreen(f.x, f.y), fast = u.cls === 'plane' && looks[1] >= 3 ? 1.6 : 1;   // (the jet: Fighter, path 2)
      let wx = bx, wy = by, step = fl.speed * fast * dt;
      if (u.cls === 'plane') {
        const route = u.route ?? 0, len = route === 0 ? 1350 : route === 1 ? 4200 : 5200;   // rough length of one lap, to keep the same air speed on every route
        if (dt > 0) f.a += (fl.speed * fast * 6.283 / len) * dt;
        [wx, wy] = this.routePoint(route, f.a, bx, by); step *= 2.5;
      } else if (this.phase === 'wave') {
        // chase what its targeting asks for, anywhere on the map
        let best: Zombie | undefined, bv = -Infinity;
        for (const z of this.zombies) {
          if (!z.alive || !z.wave || z.p >= 1 || !this.hittable(z, u) || !this.canSee(st, z)) continue;
          const [zx, zy] = roadPoint(this.mz.m, z.path ?? 0, z.p, z.l), near = -Math.hypot(zx - f.x, zy - f.y);
          const order = u.target.startsWith('all-') ? u.target.slice(4) : u.target;
          const v = order === 'last' ? -z.p : order === 'strong' ? (z.boss ? 1e9 : this.tdLeft(z)) + z.p * 0.01 : order === 'close' ? near : z.p;
          if (v > bv) { bv = v; best = z; }
        }
        if (best) { const [zx, zy] = roadPoint(this.mz.m, best.path ?? 0, best.p, best.l); const d0 = Math.hypot(zx - f.x, zy - f.y), keep = st.range * RANGE_UNITS * 0.55; if (d0 > keep) { wx = zx - ((zx - f.x) / d0) * keep; wy = zy - ((zy - f.y) / d0) * keep; } else { wx = f.x; wy = f.y; } }
      }
      const dx = wx - f.x, dy = wy - f.y, d = Math.hypot(dx, dy);
      if (d > 0.5) { const k = Math.min(1, step / d); f.x += dx * k; f.y += dy * k; }
      [gx, gy] = this.mzScreen(f.x, f.y);
      if (Math.hypot(gx - ox, gy - oy) > 0.2) f.hd = Math.atan2(gy - oy, gx - ox);
      hd = f.hd;
    }
    const alt = 24 * px * fit, bob = Math.sin(this.time.now / 300 + u.id) * 1.5 * px, ay = gy - alt + bob;
    const v = gearVehicle(u.cls, looks, Math.floor(this.time.now / 50) % 2);
    if (!this.textures.exists(v.key)) this.textures.addCanvas(v.key, v.canvas);
    if (!s.shade) s.shade = this.add.image(0, 0, v.key).setTintFill(0x000000).setAlpha(0.26).setDepth(4);
    if (!s.craft) s.craft = this.add.image(0, 0, v.key).setDepth(8640);
    s.shade.setTexture(v.key).setPosition(gx + 3 * px, gy).setScale(sc * 0.8, sc * 0.4);
    s.idle = (s.idle ?? 9) + dt;
    s.recoil = 0;
    const plane = u.cls === 'plane', face = s.face ?? 1;
    // painted aircraft (nose to the right: the plane seen from above, the helicopter from the side)
    const cp = u.hero ? heroArt(u.hero, run.heroLevel(u)) : unitArt(u.cls, looks, u.ult ? u.ultP ?? 0 : undefined, u.cls === 'rifle' && run.hasPerk(u.owner, NVG_PERK));
    const cw = VEH_W * RES * sc * 0.95 * 1.5, ca = cp ? this.artTex(cp, cw * (artMeta(cp)![1] / artMeta(cp)![0]), true) : null;
    if (ca) { s.craft.setTexture(ca.key).setPosition(gx, ay).setScale(cw / ca.w * (ca.m[0] / artMeta(cp!)![0])); const cs = this.artTex(cp!, cw * (artMeta(cp!)![1] / artMeta(cp!)![0]))!; s.shade.setTexture(cs.key).setScale((cw / cs.w) * 0.85, (cw / cs.w) * (plane ? 0.85 : 0.35)); }   // the shadow without the white edge
    else s.craft.setTexture(v.key).setPosition(gx, ay).setScale(sc * 0.95);
    if (plane) { s.craft.setRotation(hd).setFlipX(false).setFlipY(Math.cos(hd) < 0); s.shade.setRotation(hd).setFlipX(false).setFlipY(Math.cos(hd) < 0); }
    else { const lean = Math.abs(Math.cos(hd)) > 0.3 && s.idle > 0.4 ? Math.sign(Math.cos(hd)) : face; s.craft.setRotation(lean * 0.1).setFlipY(false).setFlipX(lean < 0); s.shade.setRotation(0).setFlipY(false).setFlipX(lean < 0); }
    s.gun.setVisible(false).setPosition(gx, ay + 2 * px * fit);
    s.flash.setScale(sc * 0.9).setRotation(s.aim);
    s.flashT -= dt; s.flash.setVisible(s.flashT > 0);
    if (s.flashT > 0) s.flash.setPosition(gx + Math.cos(s.aim) * 12 * px * fit, ay + 2 * px * fit + Math.sin(s.aim) * 12 * px * fit).setDepth(8641);
    if (dt > 0 && this.phase === 'wave') this.tdFire(u, st, s, dt);
  }
  // ---------- companions: the Zoo Keeper's animals and the Drone Op's drone live inside their owner's range ----------
  private pets = new Map<number, Pet[]>();
  /** Which companions a unit has: a drone (two from tier 4), or one animal per path it has upgraded (a bird to start
   * with), growing with the tier, plus a second of its best kind from tier 4. */
  private petList(u: Placed, tiers: readonly number[]): { kind: string; k: number; air: boolean }[] {
    const top = Math.max(tiers[0], tiers[1], tiers[2]);
    if (u.cls === 'drone') return Array.from({ length: top >= 4 ? 2 : 1 }, () => ({ kind: 'drone-bot', k: 1.5 + 0.1 * top, air: true }));
    const kinds = ['pet-cat', 'pet-bird', 'pet-ape'], out = kinds.map((kind, p) => ({ kind, k: 1 + 0.22 * tiers[p], air: p === 1, t: tiers[p] })).filter((x) => x.t > 0);
    if (!out.length) return [{ kind: 'pet-bird', k: 1, air: true }];
    if (top >= 4) out.push({ ...out.reduce((a, b) => (b.t > a.t ? b : a)) });
    return out;
  }
  /** Keep a unit's companions alive: they mill about near their owner until one is sent at a zombie, then come back. */
  private tdPets(u: Placed, st: Stats, fx: number, fy: number, dt: number, tiers: readonly number[]) {
    const px = this.px, fit = this.crowd, want = this.petList(u, tiers);
    let arr = this.pets.get(u.id);
    if (!arr || arr.length !== want.length || arr.some((p, i) => p.kind !== want[i].kind)) {
      for (const p of arr ?? []) p.img.destroy();
      arr = want.map((w, i) => ({ img: this.add.image(fx, fy, w.kind), kind: w.kind, x: fx, y: fy, ph: i * 2.1 + Math.random(), busy: 0, tx: fx, ty: fy, air: w.air, k: w.k }));
      this.pets.set(u.id, arr);
    }
    const reach = this.mz ? st.range * RANGE_UNITS * this.mz.k : 40 * px, roam = Math.max(12 * px * fit, Math.min(reach * 0.45, 30 * px * fit));
    arr.forEach((p, i) => {
      p.k = want[i].k;
      p.ph += dt * (p.air ? 1.5 : 0.8);
      let gx = fx + Math.cos(p.ph) * roam, gy = fy - (p.air ? 24 * px * fit : 1 * px) + Math.sin(p.ph * (p.air ? 1 : 0.7)) * roam * (p.air ? 0.35 : 0.3);
      if (p.busy > 0) { p.busy -= dt; gx = p.tx; gy = p.ty; }
      const ox = p.x;
      p.x += (gx - p.x) * Math.min(1, dt * (p.busy > 0 ? 16 : 3.5)); p.y += (gy - p.y) * Math.min(1, dt * (p.busy > 0 ? 16 : 3.5));
      const bob = p.air ? Math.sin(this.time.now / 180 + i * 2) * 1.5 * px : Math.abs(Math.sin(this.time.now / 130 + i)) * -1.5 * px;
      const sc = this.S * fit * p.k * (p.kind === 'drone-bot' ? 0.75 : 0.95);
      if (Math.abs(p.x - ox) > 0.05) p.img.setFlipX(p.x < ox && p.kind !== 'drone-bot');
      p.img.setPosition(p.x, p.y + bob).setScale(sc).setDepth(p.air ? 8635 : this.unitDepth(p.y) + 0.03);
    });
  }
  /** Send a unit's companions at these zombies: an animal runs or swoops in and mauls it; the drone slides over and shoots. */
  private petStrike(s: Shooter, hits: Zombie[], fx?: ShotFx) {
    const u = run.s?.soldiers.find((x) => this.shooters.get(`td-${x.id}`) === s), arr = u ? this.pets.get(u.id) : undefined, px = this.px;
    if (!arr?.length) return false;
    hits.slice(0, Math.max(arr.length, 3)).forEach((z, i) => {
      const p = [...arr].sort((a, b) => a.busy - b.busy)[0], [x, y] = this.zombieCenter(z);
      if (p.kind === 'drone-bot') {
        if (i < arr.length) { p.tx = x + (p.x < x ? -1 : 1) * 16 * px; p.ty = y - 20 * px; p.busy = 0.45; }
        const col = fx?.col ?? 0xff6a6a; this.tracer(p.x, p.y + 2 * px, x, y, 1.2, col, 0.08); this.spark(x, y); if (Math.random() < 0.4) this.light(p.x, p.y, 14, col, 0.5, 0.06);
        return;
      }
      if (i < arr.length || p.busy <= 0) { p.tx = x; p.ty = y + 6 * px; p.busy = 0.38; }
      this.time.delayedCall(130, () => { this.hitFx(x, y, true); if (p.kind === 'pet-ape') this.rings.push({ x, y: y + 8 * px, t: 0, life: 0.3, r: 18 * px }); if (fx?.big) this.light(x, y, 30, 0xffb03a, 0.7, 0.15); });
    });
    return true;
  }
  /** A unit that never attacks: what it does to zombies (marks them, makes them pay more) reaches everything in its
   * range. Now and then the Banker flips a coin and the Comms Specialist's aerial pings. */
  /** A shot's jolt to the body springs (see `ANIM`). */
  private animKick(s: Shooter, cls: ClassId) {
    const r = Math.random();
    switch (ANIM[cls] ?? 'light') {
      case 'heavy': s.bv = (s.bv ?? 0) - 3.6; s.sqv = (s.sqv ?? 0) - 1.8; break;
      case 'auto': s.bv = (s.bv ?? 0) - 0.7 - r * 0.6; s.sqv = (s.sqv ?? 0) - 0.4 - r * 0.3; break;
      case 'throw': s.bv = (s.bv ?? 0) + 3.6; s.sqv = (s.sqv ?? 0) + 1.1; break;
      case 'bow': s.bv = (s.bv ?? 0) + 2.2; s.sqv = (s.sqv ?? 0) + 0.6; break;
      case 'melee': s.bv = (s.bv ?? 0) + 4.2; s.sqv = (s.sqv ?? 0) - 1; break;
      default: s.bv = (s.bv ?? 0) - 1.9; s.sqv = (s.sqv ?? 0) - 0.8;
    }
  }
  /** Painted soldiers: keep the bendable mesh on the right picture, run the body springs, and bend the picture. The top
   * of the body leans and the feet stay planted, so a kick reads as the shoulders taking the recoil, a throw as the arm
   * and torso whipping over, and the idle sway and breathing keep it alive between shots. */
  private bendAnim(u: Placed, st: Stats, s: Shooter, key: string, m: number[], dt: number) {
    const newMesh = () => { const me = this.add.mesh(0, 0, key); me.hideCCW = false; me.setOrtho(me.width, me.height); me.ignoreDirtyCache = true; return me; };
    if (!s.mesh) s.mesh = newMesh();
    if (s.meshKey && s.meshKey !== key) {   // a new pose: the current picture becomes the one fading out
      const from = s.meshKey;
      [s.mesh, s.mesh0] = [s.mesh0 ?? newMesh(), s.mesh];
      [s.meshKey, s.meshKey0] = [s.meshKey0, from];
      [s.rest, s.rest0] = [s.rest0, s.rest];
      s.k0 = s.kCur; s.fadeT = 0; s.fadeDur = fadeFor(from, key);
    }
    s.fadeT = (s.fadeT ?? 0) + dt;
    const me = s.mesh;
    if (s.meshKey !== key) {   // build a grid of strips over the picture, measured from the feet (y up)
      const src = this.textures.get(key).getSourceImage() as { width: number; height: number }, W = src.width, H = src.height;
      const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
      for (let r = 0; r <= BEND_ROWS; r++) for (let c = 0; c <= 2; c++) { const uu = c / 2, vv = r / BEND_ROWS; verts.push((uu - m[2]) * W, (m[3] - vv) * H); uvs.push(uu, vv); }
      for (let r = 0; r < BEND_ROWS; r++) for (let c = 0; c < 2; c++) { const a = r * 3 + c, b2 = a + 1, d = a + 3, e = d + 1; idx.push(a, d, b2, b2, d, e); }
      me.clear(); me.setTexture(key); me.addVertices(verts, uvs, idx); me.setOrtho(me.width, me.height);   // the texture sets the size: pixels map 1:1 only with a matching projection
      const top = m[3] * H, rest = new Float32Array(me.vertices.length * 3);
      me.vertices.forEach((v, i) => { rest[i * 3] = v.x; rest[i * 3 + 1] = v.y; rest[i * 3 + 2] = Math.max(0, v.y) / Math.max(1, top); });
      s.rest = rest; s.meshKey = key;
    }
    // where the springs want to be: a slow sway and breath, and a wind-up just before a throw or a bow shot
    const now = this.time.now, style = ANIM[u.cls] ?? 'light', w = WIND[style];
    let bt = Math.sin(now / 1150 + u.id * 1.7) * 0.012, qt = Math.sin(now / 640 + u.id) * 0.014;
    const fighting = (s.idle ?? 9) < 1.6 || u.cls === 'banker';
    if (w && fighting && this.phase === 'wave' && st.rate > 0 && 1 / st.rate > w * 1.6 && s.cd > 0 && s.cd < w) {
      const f = 1 - s.cd / w;
      bt = style === 'throw' ? -0.11 * f : -0.06 * f; qt = 0.035 * f;
    }
    // start at rest, and never keep a broken value: after a reload the first frames come with dt 0 (paused behind the
    // title), the steps below never ran, and an unset spring became NaN for good, so the soldier vanished (owner 2026-12-05)
    if (!Number.isFinite(s.bend) || !Number.isFinite(s.bv) || !Number.isFinite(s.sq) || !Number.isFinite(s.sqv)) { s.bend = 0; s.bv = 0; s.sq = 0; s.sqv = 0; }
    let left = Number.isFinite(dt) ? Math.min(0.1, dt) : 0;
    while (left > 0) {   // small steps keep the springs steady at high game speeds
      const h = Math.min(1 / 120, left); left -= h;
      s.bv = (s.bv ?? 0) + ((bt - (s.bend ?? 0)) * 300 - (s.bv ?? 0) * 15) * h; s.bend = (s.bend ?? 0) + s.bv * h;
      s.sqv = (s.sqv ?? 0) + ((qt - (s.sq ?? 0)) * 380 - (s.sqv ?? 0) * 14) * h; s.sq = (s.sq ?? 0) + s.sqv * h;
    }
    s.bend = Math.max(-0.13, Math.min(0.13, s.bend!)); s.sq = Math.max(-0.1, Math.min(0.1, s.sq!));
    const bend = s.bend, sq = s.sq;
    const deform = (mesh: Phaser.GameObjects.Mesh, rest: Float32Array) => {
      const top = rest[1];   // the first vertex is the top-left corner
      mesh.vertices.forEach((v, i) => {
        const x = rest[i * 3], y = rest[i * 3 + 1], t = rest[i * 3 + 2];
        v.x = x * (1 - sq * 0.55 * (0.4 + 0.6 * t)) + bend * top * Math.pow(t, 1.6);
        v.y = y * (1 + sq);
      });
    };
    const place = (mesh: Phaser.GameObjects.Mesh) => (mesh as unknown as { preUpdate(): void }).preUpdate();
    // Phaser works out where a mesh's points land on screen in its preUpdate, which runs before this update: a mesh
    // rebuilt here would have no points on screen this frame and draw nothing (a one-frame blink on every pose change,
    // owner 2026-12-05), and a bent one would lag a frame. So place the points again now.
    deform(me, s.rest!); place(me);
    if (s.mesh0 && s.rest0 && (s.fadeT ?? 9) < (s.fadeDur ?? 0)) { deform(s.mesh0, s.rest0); place(s.mesh0); }
  }
  private tdField(u: Placed, st: Stats, s: Shooter, dt: number) {
    const px = this.px, k = this.crowd;
    if (!run.mirror && (st.mark || st.bounty)) for (const z of this.zombies) {
      if (!z.alive || !z.wave || !this.inReach(u, st, z)) continue;
      if (st.mark && !(z.kind && ztype(z.kind).immune)) z.mark = Math.max(z.mark ?? 0, st.mark);
      if (st.bounty && st.bounty >= (z.bounty ?? 0)) { z.bounty = st.bounty; z.bountyBy = u.id; }
    }
    s.cd -= dt;
    if (s.cd > 0) return;
    s.cd = 2.2 + Math.random() * 1.6;
    if (u.cls === 'banker') {
      s.swing = { t: 0, dur: 0.16, from: 0.3, to: -1.1 }; this.animKick(s, 'banker');
      const c = this.take('coin').setPosition(s.gun.x, s.gun.y - 4 * px * k).setScale(this.S * k).setDepth(8620).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL), y0 = c.y, kk = c.scaleY;
      this.tweens.add({ targets: c, x: c.x, duration: 620, onUpdate: (tw) => { c.y = y0 - Math.sin(tw.progress * Math.PI) * 20 * px * k; c.setScale(kk * Math.cos(tw.progress * 26), kk); }, onComplete: () => this.give(c.setScale(this.S)) });
    } else {
      const ax = s.body.x - (s.face ?? 1) * 4 * px * k, ay = s.body.y - 26 * px * k;
      this.rings.push({ x: ax, y: ay, t: 0, life: 0.5, r: 18 * px * k }); this.light(ax, ay, 12, 0x5ef0ff, 0.6, 0.2);
    }
  }
  private tdFire(u: Placed, st: Stats, s: Shooter, dt: number) {
    // units and heroes that never attack: what they do reaches everything in their range instead
    if (st.rate <= 0 || (!u.hero && soldierDef(u.cls).passive)) { if (!u.hero || u.cls === 'banker' || u.cls === 'comms') this.tdField(u, st, s, dt); return; }
    // drawn shots per soldier are capped; each then carries the damage of several real shots
    const n = run.s?.soldiers.length ?? 1;
    const drawn0 = Math.min(st.rate, 12, Math.max(2, 360 / n)), per = st.rate / drawn0;   // a full roof draws fewer, heavier shots
    // a fan of extra shots goes off four times as fast as normal fire
    const drawn = (s.burstLeft ?? 0) > 0 ? drawn0 * 4 : drawn0;
    if (st.burst) s.burstT = (s.burstT ?? st.burst.every) - dt;
    if (st.power) s.powerT = (s.powerT ?? st.power.every) - dt;
    const sfxs = this.shotFx(u, st);
    s.cd -= dt;
    while (s.cd <= 0) {
      s.cd += 1 / drawn;

      const [sx, sy] = [s.body.x, s.body.y];
      let target: Zombie | undefined, best = -Infinity;
      let bestAff = false;
      const spread = u.target.startsWith('all-'), order = spread ? u.target.slice(4) : u.target;
      // 'all-' modes: a zombie that already carries this soldier's effect goes to the back of the queue
      const has = (z: Zombie) => (st.slow > 0 && (z.slowT ?? 0) > 0) || (st.burn > 0 && z.burn > 0.25) || (st.mark > 0 && (z.mark ?? 0) >= st.mark) || (st.stun > 0 && (z.stun ?? 0) > 0);
      for (const z of this.zombies) {
        if (!z.alive || !this.inReach(u, st, z) || !this.hittable(z, u) || !this.canSee(st, z)) continue;
        let v: number;
        if (order === 'last') v = -z.p;
        else if (order === 'strong') v = (z.boss ? 1e9 : this.tdLeft(z)) + z.p * 0.01;
        else if (order === 'close') { const [zx, zy] = this.zScreen(z); v = -Math.hypot(zx - sx, zy - sy); }
        else v = z.p;
        const aff = spread && has(z);
        if (!target || (bestAff && !aff) || (aff === bestAff && v > best)) { best = v; target = z; bestAff = aff; }
      }
      if (!target) { s.cd = Math.max(s.cd, 0.05); return; }
      const crit = Math.random() < st.crit;
      let dmg = st.dmg * per * (crit ? st.critx : 1);
      const called = !!st.power && (s.powerT ?? 1) <= 0;
      if (called) { dmg *= st.power!.mult; s.powerT = st.power!.every; }
      if ((s.burstLeft ?? 0) > 0) s.burstLeft = s.burstLeft! - per;
      else if (st.burst && (s.burstT ?? 1) <= 0) { s.burstT = st.burst.every; s.burstLeft = st.burst.shots; this.floatText('FAN FIRE', s.body.x, s.body.y - (HERO_H + 4) * this.px * this.crowd, true); }
      if (st.spin) s.spinUp = Math.min(1, (s.spinUp ?? 0) + 1 / drawn / 4);
      const hits = [target, ...this.zombies.filter((z) => z.alive && z !== target && this.inReach(u, st, z) && this.hittable(z, u) && this.canSee(st, z))
        .sort((a, b) => this.dist(a, target!) - this.dist(b, target!)).slice(0, Math.max(0, Math.round(st.targets) - 1))
        .filter((z) => this.dist(z, target!) < 0.25)];
      // at 4× and up only some shots are drawn (the damage is all dealt above): a Pyro's stream is always drawn
      if (u.cls === 'flamer' || called || !this.fxThin()) this.shoot(s, u.cls, hits, st.evo, called ? { ...sfxs, big: true } : sfxs);
      if (called) { const [cx, cy] = this.zombieCenter(target); this.floatText('CALLED SHOT', cx, cy - 22 * this.px, true); this.shake(120, 0.004); }
      if (st.zone && !st.zone.aimed) { s.zoneT = (s.zoneT ?? 0) - 1 / drawn; if (s.zoneT <= 0) { s.zoneT = st.zone.every; this.tdDrop(u.id, st.zone, { path: target.path ?? 0, p: target.p, l: target.l }); } }
      if (st.pzone) { s.pzT = (s.pzT ?? st.pzone.every * 0.5) - 1 / drawn; if (s.pzT <= 0) { s.pzT = st.pzone.every; this.tdDrop(u.id, st.pzone, { path: target.path ?? 0, p: target.p, l: target.l }); } }
      const splashed = st.splash > 0 ? this.zombies.filter((z) => z.alive && !hits.includes(z) && this.dist(z, target!) < st.splash) : [];
      if (st.splash > 0 && u.cls !== 'chemist' && u.cls !== 'farmer' && u.cls !== 'cryo') { const [tx, ty] = this.zombieCenter(target); this.explode(tx, ty + 6 * this.px, Math.min(1.4, 0.4 + st.splash * 6)); }
      if (run.mirror) continue;   // guests only draw the shots
      const type = st.blast ? 'blast' : u.cls === 'flamer' ? 'fire' : 'hit';
      for (const z of [...hits, ...splashed]) {
        if (!z.alive) continue;
        const zt = z.kind ? ztype(z.kind) : null, immune = !!zt?.immune, frost = immune || !!zt?.frostProof;
        if (st.knock && !z.boss && !z.big && !immune) z.p = Math.max(0, z.p - st.knock);
        if (st.slow && !frost) { z.slow = Math.max(z.slow, z.boss ? st.slow * 0.5 : st.slow); z.slowT = SLOW_HOLD; }
        if (st.stun && !frost && Math.random() < st.stun * (z.boss ? 0.25 : z.big ? 0.5 : 1)) z.stun = Math.max(z.stun ?? 0, z.boss ? 0.25 : 0.7);
        // a shot that stops even a boss (the Sniper's Maim and Cripple): it then shrugs these off for BOSS_STUN_REST seconds, so it can't be held still
        if (st.bossStun && z.boss && !((z.stunRest ?? 0) > 0)) { z.stun = Math.max(z.stun ?? 0, st.bossStun); z.stunRest = st.bossStun + BOSS_STUN_REST; const [bx, by] = this.zombieCenter(z); this.floatText('STUNNED', bx, by - 26 * this.px, true); this.burst(bx, by, 0xfff0a0, 10); }
        if (st.burn && !immune) { z.burn = Math.max(z.burn, 3); if (st.burn >= (z.burnDps ?? 0)) { z.burnDps = st.burn; z.burnBy = u.id; } }
        if (st.mark && !immune) z.mark = Math.max(z.mark ?? 0, st.mark);
        if (st.bounty && st.bounty >= (z.bounty ?? 0)) { z.bounty = st.bounty; z.bountyBy = u.id; }
        if (st.execute && !z.boss && !z.big && Math.random() < st.execute) {   // headshot: dead, whatever its health
          const [hx, hy] = this.zombieCenter(z);
          this.floatText('HEADSHOT', hx, hy - 30 * this.px, true); this.skullPop(hx, hy - 4 * this.px); game.headshot();
          z.by = u.id; this.tdHit(z, z.hp * (z.hpMax ?? 1) + 0.001, null, false, u.id, false, 'pct');
          continue;
        }
        this.tdHit(z, splashed.includes(z) ? dmg * 0.7 : dmg, st, crit, u.id, z === target, type);
      }
    }
  }

  // ---------- co-op ----------
  /** Host: banners are passed on to the guests (set by the co-op module). */
  onBanner: ((text: string, sub: string, mood: string, hold: number) => void) | null = null;
  /** Host: the battle in a few hundred bytes, for the guests. */
  coopSnap(): Snap {
    const w = this.tdw;
    const z: SnapZ[] = [];
    for (const q of this.zombies) {
      if (!q.alive || !q.wave) continue;
      const flags = (q.boss ? 1 : 0) | (q.camo ? 2 : 0) | (q.regrow ? 4 : 0) | (q.armoured ? 8 : 0) | (q.fog ? 16 : 0) | ((q.path ?? 0) << 5);
      z.push([q.zid ?? 0, q.boss ? q.look ?? q.strain : q.kind ?? 'green', Math.round(q.p * 1000), Math.round(q.l * 100), Math.round(q.hp * 1000), flags, Math.round(q.hpMax ?? 1), q.bossKind ? BOSS_KINDS.indexOf(q.bossKind) : -1]);
    }
    // armour bars: [zombie id, armour left in thousandths of what it started with], kept until the boss is gone so the
    // guests see the bar empty rather than vanish
    const ar: [number, number][] = [];
    for (const q of this.zombies) {
      if (!q.alive || !q.wave || !q.boss) continue;
      if (q.armour !== undefined && q.armour > 0 && !q.armourMax) q.armourMax = q.armour;
      if (q.armourMax) ar.push([q.zid ?? 0, Math.round(1000 * Math.max(0, Math.min(1, (q.armour ?? 0) / q.armourMax)))]);
    }
    return { ph: this.phase, sp: run.speed, w: { n: w.n, i: w.i, t: Math.round(w.t * 10) / 10, bo: w.bossOut, bd: w.bossDown }, z, ...(ar.length ? { ar } : {}) };
  }
  /** Guest: bring the drawn battle in line with the host's snapshot. Zombies move on their own between snapshots and are
   * nudged back to where the host has them; ones that are gone died (or got through) on the host. */
  coopApply(sn: Snap) {
    if (sn.ph !== this.phase) this.setPhase(sn.ph as Phase);
    run.speed = sn.sp;
    this.tdw = { ...this.tdw, n: sn.w.n, i: sn.w.i, t: sn.w.t, bossOut: sn.w.bo, bossDown: sn.w.bd };
    const have = new Map<number, Zombie>();
    for (const q of this.zombies) if (q.alive && q.zid !== undefined) have.set(q.zid, q);
    const seen = new Set<number>();
    for (const [id, look, p, l, hp, flags, hpMax, bk] of sn.z) {
      seen.add(id);
      let q = have.get(id);
      if (!q) {
        const boss = !!(flags & 1), kind = bk >= 0 ? BOSS_KINDS[bk] : undefined;
        if (boss) {
          q = this.makeZombie(look as ZombieId, 1, 0, true, true);
          q.look = look as ZombieId; q.wave = true; q.horde = true; q.lives = Math.ceil(run.diff.lives * 0.8);
          if (kind) { const bd = M.BOSSES[kind]; q.bossKind = kind; q.scale = bd.scale; q.tint = bd.tint; q.speed *= bd.speed; q.path = (flags >> 5) & 3; this.tdBossPace(q, bd.speed); if (kind === 'leaper') { q.hopT = 1.2; q.air = 0; } }
          this.zombies.push(q);
        } else q = this.tdSpawn(look, Math.round(hpMax * hp / 1000) || 1, { p: p / 1000, l: l / 100, path: (flags >> 5) & 3 }, !!(flags & 2), !!(flags & 4), 1);
        q.zid = id; q.announced = true; q.fog = !!(flags & 16); q.armoured = !!(flags & 8);
        q.hpMax = hpMax; q.lnHp = Math.log(Math.max(1, hpMax));
        q.p = p / 1000;
      }
      const tp = p / 1000;
      q.p = Math.abs(tp - q.p) > 0.05 ? tp : q.p + (tp - q.p) * 0.5;
      q.l = l / 100; q.hp = hp / 1000; q.hpMax = hpMax; q.path = (flags >> 5) & 3; q.armoured = !!(flags & 8);
      if (q.kind === 'green') this.tdGreenLook(q);
    }
    // armour is only for show on a guest (the host works out the damage): a full bar of 1, and how much is left
    for (const [id, left] of sn.ar ?? []) { const q = have.get(id) ?? this.zombies.find((x) => x.alive && x.zid === id); if (q) { q.armourMax = 1; q.armour = left / 1000; } }
    for (const [id, q] of have) {
      if (seen.has(id) || !q.wave) continue;
      if (q.p >= 0.97) this.leak(q); else { q.hp = 0; this.kill(q); }
    }
  }
  /** Guest → host (the host left): pick up the battle from the last snapshot and run it from here. */
  coopPromote() {
    run.mirror = false;
    const w = this.tdw;
    if (this.phase === 'wave' && run.s) {
      const def = this.tdDef(w.n || run.s.wave);
      this.tdw = { ...w, n: w.n || run.s.wave, def };
      for (const q of this.zombies) if (q.alive && q.wave && q.boss) q.cash = Math.round((def.boss?.hp ?? 1000) * BOSS_CASH * cashRate(def.n) * (q.share ?? 1));
    }
    log('event', `co-op: took over as host (wave ${run.s?.wave}, ${this.zombies.filter((q) => q.alive).length} zombies)`);
  }

  /** Big arcade-style banner: pops in (scale 1.7 → 1), coloured by mood, then fades. */
  showBanner(text: string, sub = '', mood: 'info' | 'warn' | 'win' | 'lose' = 'info', hold = 1300) {
    if (TD && !run.mirror) this.onBanner?.(text, sub, mood, hold);
    const y = Math.round(this.lay.roadTop * this.px + 26 * this.px);
    const col = mood === 'warn' || mood === 'lose' ? '#ff5a5a' : mood === 'win' ? '#ffd34d' : '#ffffff';
    // big but always fits: ~1/8 of the field wide per line, shrunk for long names
    const room = (this.W - this.lay.shredX * this.px) * 0.9, base = Math.max(this.px * 12, this.W / 8);
    this.banner.setFontSize(base).setText(text);
    if (this.banner.width > room) this.banner.setFontSize(Math.floor(base * room / this.banner.width));
    this.sub.setFontSize(Math.max(this.px * 7, base * 0.3)).setText(sub);
    if (this.sub.width > room) this.sub.setFontSize(Math.floor(Math.max(this.px * 7, base * 0.3) * room / this.sub.width));
    const cx = Math.round((this.lay.shredX * this.px + this.W) / 2);
    this.banner.setText(text).setColor(col).setShadow(0, Math.round(this.px * 1.6), '#2a0a14', 0, true, true).setPosition(cx, y + this.banner.height * 0.2).setAlpha(1).setScale(1.7);
    this.sub.setText(sub).setColor('#ffffff').setPosition(cx, y + this.banner.height * 0.75 + this.sub.height * 0.5).setAlpha(sub ? 1 : 0).setScale(1);
    this.tweens.killTweensOf([this.banner, this.sub]);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 170, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [this.banner, this.sub], alpha: 0, delay: hold, duration: 400 });
  }

  update(_t: number, deltaMs: number) {
    if (titleUp() || overlayUp() || coachUp()) { this.tickShooters(0); this.drawFx(); return; }   // paused behind the start screen, unlock cards or a tutorial step   // paused behind the start screen (soldiers placed, nothing moves)
    const dt = Math.min(0.1, deltaMs / 1000) * (TD ? run.speed : 1);
    this.phaseT += dt;
    this.teeth.tilePositionY -= dt * 30 * RES;
    // overrun cue: the shredder glows red while zombies are grinding at it
    const atWall = this.zombies.filter((z) => z.alive && z.p >= 1 && !z.horde).length;
    this.atWallCount = atWall;
    if ((this.keepT -= dt) <= 0) { this.keepT = 1; this.keepCache = game.keepUp(); }
    // stuck detection: the shredder swamped for a long time outside a horde → ask the player to roll back
    if (this.phase === 'stream' && atWall >= 3) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt * 3);
    if (this.stuckT >= STUCK_SEC) { this.stuckT = 0; game.emit('stuck'); }
    this.overrun += ((atWall > 0 ? Math.min(1, 0.35 + atWall * 0.12) : 0) - this.overrun) * Math.min(1, dt * 4);
    if (this.overrun > 0.02) {
      const pulse = 0.6 + 0.4 * Math.sin(this.time.now / 140);
      const r = 255, gb = Math.round(255 - 200 * this.overrun * pulse);
      const tint = (r << 16) | (gb << 8) | gb;
      this.teeth.setTint(tint); this.housing.setTint(tint);
    } else { this.teeth.clearTint(); this.housing.clearTint(); }
    this.autoT += dt;
    // War Drums: start the next horde automatically when the squad should win (never spends DNA)
    if (this.autoT >= 3) { this.autoT = 0; if (!WAVES && this.phase === 'stream' && game.autoHorde && game.hordeOdds() >= game.autoHordeNeeds) game.startHorde(); }

    if (TD) { this.tdTick(dt); this.tdGadgets(dt); this.tdZones(dt); this.tdMapFx(); }
    else if (WAVES) this.tickWaves(dt);
    else if (this.phase === 'stream' || this.phase === 'end') {
      // the endless stream: every released zombie type spawns at its own rate, tier and spawn level
      const ambient = this.zombies.filter((z) => z.alive && !z.horde).length;
      for (const sid of M.activeStrains(game.s.strains)) {
        const x = game.s.strains[sid];
        let t = (this.spawnTimers.get(sid) ?? Math.random() * 2) - dt;
        while (t <= 0) {
          t += 1 / M.spawnRate(sid, x.spawn);
          if (ambient < MAX_AMBIENT) {
            const z = this.makeZombie(sid, x.tier, x.spawn, false, false, M.rollSpecial(Math.random), M.rollVariety(x.tier, Math.random));
            if (x.ult) { z.ult = true; z.lnHp += Math.log(C.zUltHp); z.scale = 1.18 * (1 + 0.12 * z.variety); }   // ultimate form: ×2 HP (and ×2 DNA when killed), bigger
            this.zombies.push(z);
          }
        }
        this.spawnTimers.set(sid, t);
      }
      if (this.phase === 'end' && this.phaseT > 1.5) {
        this.setPhase('stream');
        if (this.newGround) this.changeGround();
      }
    } else if (this.phase === 'intro') {
      if (this.phaseT >= INTRO_SEC) {
        this.setPhase('horde');
        const h = M.hordeDef(this.horde.k);
        this.showBanner(h.name.toUpperCase(), `${M.HORDE_KINDS[h.kind].name.toUpperCase()} · BOSS: ${M.BOSSES[h.boss].name.toUpperCase()}`);
      }
    } else if (this.phase === 'horde') {
      const h = this.horde;
      h.t += dt;
      h.spawnT -= dt;
      const kd = M.HORDE_KINDS[h.kind];
      while (h.queue.length && h.spawnT <= 0) {
        h.spawnT += 1 / kd.perSec;
        const z = h.queue.shift()!;
        h.spawned++;
        // Waves: a breather after each wave
        if (kd.waves && !z.boss && h.spawned % Math.ceil(kd.count / kd.waves) === 0 && h.spawned < kd.count) { h.spawnT += kd.gap ?? 0; this.showBanner(`WAVE ${Math.round(h.spawned / Math.ceil(kd.count / kd.waves)) + 1} INCOMING`, ''); }
        if (z.boss) { const bd = M.BOSSES[z.bossKind!]; this.showBanner(bd.name.toUpperCase(), bd.desc.toUpperCase(), 'warn', 1800); this.cameras.main.flash(200, 255, 60, 60); sfx.hordeStart(); if (z.bossKind === 'titan') this.shake(400, 0.006); }
        this.zombies.push(z);
      }
      // you lose if the boss reaches the shredder, or if 10 horde zombies get to it
      const lost = h.bossThrough ? 'THE BOSS REACHED THE SHREDDER' : h.breaches >= C.breachLimit ? `${C.breachLimit} ZOMBIES REACHED THE SHREDDER` : '';
      if (!lost && !h.queue.length && !this.zombies.some((z) => z.alive && z.horde)) {
        this.showBanner('VICTORY!', M.hordeDef(h.k).unlocks.toUpperCase(), 'win', 1600);
        this.cameras.main.flash(350, 255, 220, 90); this.shake(250, 0.006);
        sfx.hordeWon();
        game.hordeWon(h.k);
        this.setPhase('end');
      } else if (lost) {
        this.showBanner('HORDE LOST', lost, 'lose', 1600);
        this.shake(300, 0.008);
        sfx.hordeLost();
        this.clearZombies(true);
        h.queue = [];
        game.hordeLost(h.k);
        this.setPhase('end');
      }
    }
    game.comboTick(dt);
    // steady income through the horde and until the restarted stream lands its first kill (no lump, no gap)
    if (!WAVES && this.phase !== 'stream' && !this.awaitStream) { this.awaitStream = true; game.steadyCombo = game.comboMultAvg; }
    if (this.awaitStream && !WAVES) game.earnSteady(dt);
    this.tickZombies(dt);
    this.tickShooters(dt);
    this.tickEffects(dt);
    this.drawZombies();
    this.drawFx();
  }

  private tickZombies(dt: number) {
    // special zombies' auras: screamers speed up, medics heal the zombies around them
    const screamers = this.zombies.filter((z) => z.alive && z.special === 'screamer');
    const medics = this.zombies.filter((z) => z.alive && z.special === 'medic');
    const king = this.zombies.some((z) => z.alive && z.bossKind === 'screamer' && z.p > 0);   // Screamer King: the whole horde runs faster
    for (const m of medics) for (const z of this.zombies) if (z.alive && z !== m && this.dist(z, m) < 0.14) z.hp = Math.min(1, z.hp + 0.06 * dt);
    for (const z of this.zombies) {
      if (!z.alive) continue;
      z.flash -= dt;
      if (z.special && !z.announced && z.p > 0.04) {
        z.announced = true;
        const [ax, ay] = this.zombieCenter(z);
        this.floatText(`${M.specialById(z.special).name.toUpperCase()}!`, ax, ay - 18 * this.px, z.special === 'golden');
      }
      if (z.p < 1) {
        // a tower-defense slow holds for SLOW_HOLD seconds after the last hit, then fades; the Titan ignores slows
        if (z.slowT && z.slowT > 0) z.slowT -= dt;
        else z.slow = Math.max(0, z.slow - dt * 0.5);
        if (z.bossKind === 'titan') z.slow = 0;
        const boost = (screamers.some((s) => s !== z && this.dist(z, s) < 0.16) ? 1.4 : 1) * (king && z.horde && !z.boss ? 1.35 : 1);
        let sp = z.speed * (1 - z.slow) * boost;
        if (z.stunRest && z.stunRest > 0) z.stunRest -= dt;
        if (z.stun && z.stun > 0) { z.stun -= dt; sp = 0; }
        else if (z.kind === 'burrower') {   // digs under for a stretch (can't be hit, moves fast), then comes up further on
          z.digT = (z.digT ?? 2.2 + Math.random() * 1.4) - dt;
          if (z.digT <= 0 && (z.under || z.p < 0.86)) { z.under = !z.under; z.digT = z.under ? 0.4 : 3.4; const [dx, dy] = this.zScreen(z); this.burst(dx, dy, 0x8a6a42, 8); for (let i = 0; i < 6; i++) this.part('debris', dx, dy, { vx: (Math.random() - 0.5) * 80 * this.px, vy: (Math.random() - 0.5) * 30 * this.px, z: 2 * this.px, vz: (50 + Math.random() * 70) * this.px, life: 0.6, s0: this.px * 0.2, tint: 0x6a4a2a }); }
          if (z.under) sp *= 2.4;
        }
        const mzm = this.mz?.m, pk = this.pK(z.path ?? 0) * (mzm?.pace ? paceAt(mzm, z.path ?? 0, z.p) : 1);   // fast and slow stretches
        if (mzm?.fogAt) z.mist = fogAt(mzm, z.path ?? 0, z.p);
        if (z.bossKind === 'leaper') this.leap(z, sp * pk, dt);
        else { z.p = Math.min(1, z.p + sp * pk * dt); z.phase += dt * 6 * sp * C.walkSec; }
        if (z.bossKind === 'titan' && z.p > 0 && (z.stepT = (z.stepT ?? 0.9) - dt) <= 0) { z.stepT = 0.9; this.shake(140, 0.004, true); const [tx, ty] = this.zScreen(z); this.burst(tx, ty, 0x8a7a60, 5); }
        if (z.bossKind === 'brood' && z.p > 0.02 && (z.spawnT = (z.spawnT ?? 2.5) - dt) <= 0) { z.spawnT = 2.5; this.broodSpawn(z, 2, 0.3, 1.2); }
        if (z.burn > 0 && z.burnDps) this.tdHit(z, z.burnDps * dt, null, false, z.burnBy, false, 'fire');
        if (z.burn > 0) { z.burn -= dt; if (z.burn <= 0) z.vuln = 0; if (Math.random() < dt * 14) { const [bx, by] = this.zombieCenter(z); this.part('fire', bx + (Math.random() - 0.5) * 6 * this.px, by + (Math.random() - 0.3) * 10 * this.px, { vy: -24 * this.px, life: 0.3 + Math.random() * 0.2, s0: (3 * this.px) / 48, s1: (6 * this.px) / 48, rise: -8 * this.px }); } }
        if (z.p > 0.6 && Math.random() < dt * 0.15) sfx.groan();
      }
      else if (z.wave) this.leak(z);
      else if (z.horde) {
        // a horde zombie reached the shredder: a breach (10 lose the horde; the boss getting there loses it at once)
        if (z.boss) this.horde.bossThrough = true;
        else this.horde.breaches++;
        z.alive = false;
        const [x, y] = this.toScreen(1, z.l);
        this.bloodSpray(x - 6 * this.px, y - 10 * this.px, 10, -1);
        // pulled into the blades (not just vanishing)
        const s = z.sprite; this.zUnmesh(z, s); z.sprite = undefined;
        if (s && fxLevel >= 2) s.destroy(); else if (s) this.tweens.add({ targets: s, x: this.lay.shredX * this.px + 8 * this.px, scaleX: 0.2, alpha: 0, duration: 260, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
        game.comboBreak(z.strain);
        sfx.grind();
      }
      else {
        if (!z.atWall) { z.atWall = true; game.comboBreak(z.strain); }
        // in the blades: the shredder's damage is shared by every zombie on it, and always takes at least
        // a small share of their HP, so even an overwhelming pile-up dies eventually
        z.phase += dt * 3;
        z.hp -= C.shredFrac * dt;
        z.shredded = true;
        sfx.grind();
        if (Math.random() < dt * 6) { const [x, y] = this.toScreen(1, z.l); this.bloodSpray(x - 6 * this.px, y - 10 * this.px, 3, -1); }
        if (z.hp <= 0) this.kill(z);
      }
    }
  }

  // ---------- squad: soldiers stand at random spots along the wall, each firing for a share of its unit type ----------
  private static readonly VISIBLE_PER_TYPE = 20;   // every soldier is drawn (up to 20 per unit type)
  /** Soldier sprite scale (shrinks a little when the wall gets crowded). */
  private crowd = 1;
  private spots = new Map<string, number>();   // soldier key → random sort key (where along the wall it stands)

  private squadSynced = false;
  private arrivals = 0;
  private syncShooters() {
    const want = new Set<string>();
    for (const u of game.owned) for (let k = 0; k < Math.min(u.count, BattleScene.VISIBLE_PER_TYPE); k++) want.add(`${u.cls}-${k}`);
    for (const [key, s] of this.shooters) if (!want.has(key)) { s.body.destroy(); s.gun.destroy(); s.flash.destroy(); this.drones.get(s)?.img.destroy(); this.drones.delete(s); this.shooters.delete(key); this.spots.delete(key); }
    if (this.squadSynced && ![...this.shooters.values()].some((s) => s.wait !== undefined)) this.arrivals = 0;
    for (const key of want) {
      if (this.shooters.has(key)) continue;
      const cls = key.split('-')[0] as ClassId;
      this.spots.set(key, Math.random());
      this.shooters.set(key, {
        body: this.add.sprite(0, 0, `hero-${cls}-0`).setOrigin(0.5, 1).setScale(this.S),
        gun: this.add.image(0, 0, `gun-${cls}`).setOrigin(3 / GUN_W, 6 / GUN_H).setScale(this.S),
        flash: this.add.image(0, 0, 'muzzle').setVisible(false).setScale(this.S).setBlendMode(Phaser.BlendModes.ADD),
        cls, cd: Math.random() * 0.5, recoil: 0, flashT: 0, aim: 0,
        // soldiers there when the game loads are already in place; new hires arrive after a beat, staggered if several
        ...(this.squadSynced ? { wait: 0.35 + this.arrivals++ * 0.18, run: 0 } : {}),
      });
    }
  }

  /** Feet of the i-th of n soldiers (in random order): spread evenly down the wall, staggered in two ranks. */
  private wallFeet(i: number, n: number, key: string): [number, number] {
    const r = this.spots.get(key) ?? 0.5;
    const ay = this.lay.laneTop + (this.lay.laneBot - this.lay.laneTop) * ((i + 0.5) / Math.max(1, n));
    const ax = Math.round(this.lay.bunkerRight * (0.16 + 0.64 * ((r * 7919) % 1)));
    return [ax * this.px, Math.round(ay) * this.px];
  }
  private shooterFeet(_i: number, _n: number): [number, number] {
    const [first] = this.shooters.values();
    return first ? [first.body.x, first.body.y] : [this.lay.bunkerRight * this.px * 0.5, ((this.lay.laneTop + this.lay.laneBot) / 2) * this.px];
  }

  private tickShooters(dt: number) {
    if (TD) { this.tdShooters(dt); return; }
    this.syncShooters();
    this.squadSynced = true;
    const px = this.px;
    const order = [...this.spots.entries()].sort((a, b) => a[1] - b[1]).map(([key]) => key);
    const n = order.length;
    // crowded wall: shrink soldiers so the whole army fits (each needs roughly 13×15 art units)
    const room = this.lay.bunkerRight * 0.72 * (this.lay.laneBot - this.lay.laneTop);
    this.crowd = Math.max(0.55, Math.min(1, Math.sqrt(room / Math.max(1, n * 13 * 15))));
    const cs = this.crowd, sc = this.S * cs;
    for (const u of game.owned) {
      const gun = game.gun(u.gun);
      const visible = Math.min(u.count, BattleScene.VISIBLE_PER_TYPE);
      for (let k = 0; k < visible; k++) {
        const key = `${u.cls}-${k}`;
        const s = this.shooters.get(key)!;
        const i = order.indexOf(key);
        let [fx, fy] = this.wallFeet(i, n, key);
        let bob = Math.floor(this.time.now / 450 + i) % 2;
        let arriving = false;
        if (s.wait !== undefined) {
          // a new hire: a short beat, then a sprint in from the left edge with dust, a little hop on arrival
          arriving = true;
          if (s.wait > 0) { s.wait -= dt; s.body.setVisible(false); s.gun.setVisible(false); s.flash.setVisible(false); continue; }
          s.body.setVisible(true);
          s.run = Math.min(1, (s.run ?? 0) + dt / 0.85);
          const e = 1 - (1 - s.run) ** 3, startX = -14 * px;
          fx = startX + (fx - startX) * e;
          bob = Math.floor(this.time.now / 90) % 2;
          fy -= s.run < 1 ? Math.abs(Math.sin(s.run * 18)) * 1.6 * px : 0;
          if (Math.random() < dt * 22) this.part('smoke', fx - 3 * px, fy, { vx: -20 * px, vy: -6 * px, life: 0.45, s0: (2 * px) / 56, s1: (6 * px) / 56, a: 0.5, v: 1 });
          if (s.run >= 1) { s.wait = undefined; s.run = undefined; s.hop = 0.24; this.light(fx, fy - 10 * px, 18, 0xfff0c0, 0.4, 0.2); }
        }
        if (s.hop !== undefined) { fy -= Math.sin((1 - s.hop / 0.24) * Math.PI) * 4 * px; s.hop -= dt; if (s.hop <= 0) s.hop = undefined; }
        s.body.setTexture(`hero-${u.cls}-${bob}`).setPosition(fx, fy).setDepth(fy).setScale(sc);
        s.recoil = Math.max(0, s.recoil - dt * 30);
        const gx = fx + ((HERO_GRIP.x - HERO_W / 2) * px - Math.cos(s.aim) * s.recoil * px) * cs;
        const gy = fy - ((HERO_H - HERO_GRIP.y) * px + bob * px) * cs;
        const gk = u.evo === undefined ? `gun-${u.cls}` : `gun-${u.cls}-u${u.evo}`;
        if (s.gun.texture.key !== gk) s.gun.setTexture(gk);
        s.gun.setVisible(!!gun).setPosition(Math.round(gx), Math.round(gy)).setRotation(s.aim).setDepth(fy + 1).setScale(sc);
        if (u.evo !== undefined && !arriving && Math.random() < dt * 1.5) this.light(fx, fy - 6 * px, 14, ULT_TINT(u), 0.3, 0.6);   // an ultimate form glows softly in its track's colour
        s.flash.setScale(sc);
        s.flashT -= dt;
        s.flash.setVisible(s.flashT > 0);
        if (s.flashT > 0) { const [mx, my] = this.muzzle(s); s.flash.setPosition(mx, my).setDepth(fy + 2); }
        if (u.cls === 'drone') this.tickDrone(s, fx, fy, dt, arriving || !gun);
        if (gun && !arriving) this.fire(u, gun, s, visible, dt);
      }
    }
  }

  private muzzle(s: Shooter): [number, number] {
    if (s.tip) return s.tip;
    const len = (GUN_W - 5) * this.px * this.crowd;
    return [s.gun.x + Math.cos(s.aim) * len, s.gun.y + Math.sin(s.aim) * len];
  }

  /** One visible soldier firing on behalf of `visible`-th of the whole unit group. */
  private fire(r: M.Unit, gun: Gun, s: Shooter, visible: number, dt: number) {
    const e = game.entry(r);
    const st = M.unitStats(e, game.fx);
    const ab = st.ability;
    const groupShots = st.shotsPerSec * M.unitPower(r.count);
    // shots drawn per soldier: the group's real rate, but at most ~40 visible shots/s per unit type (damage is unaffected)
    // drawn shots per unit type per second (damage is unaffected): big single shots and flames fewer, so the road stays readable and fast
    const cap = r.cls === 'rail' || r.cls === 'sniper' ? 8 : r.cls === 'flamer' ? 30 : 40;
    const rate = Math.min(8, groupShots / visible, cap / visible);
    // each drawn shot stands for this many real shots: abilities that roll per shot (Headshot) roll for all of them
    const perDrawn = Math.max(1, groupShots / Math.max(1e-6, rate * visible));
    const execChance = ab.execute ? Math.min(0.97, 1 - Math.pow(1 - ab.execute, perDrawn)) : 0;
    s.cd -= dt;
    while (s.cd <= 0) {
      s.cd += 1 / rate;
      // target: the zombie closest to the shredder within range (horde zombies first during a horde)
      let target: Zombie | undefined, best = -Infinity;
      for (const z of this.zombies) {
        if (!z.alive || z.p < Math.max(0.02, 1 - st.range) || !this.hittable(z)) continue;
        const score = z.p + (z.horde ? 1 : 0) + Math.log(M.matchMult(e, z.strain, game.fx)) * 0.3;
        if (score > best) { best = score; target = z; }
      }
      if (!target) { s.cd = Math.max(s.cd, 0.05); return; }
      const crit = Math.random() < st.crit;
      // this soldier's share of the group's DPS, per shot (expected value matches the model; crits carry the multiplier)
      const lnShot = st.lnDps + Math.log(M.unitPower(r.count) / visible) - Math.log(rate) - Math.log(1 + st.crit * (st.critDmg - 1)) + (crit ? Math.log(st.critDmg) : 0)
        - (st.ult?.vuln ? Math.log(1 + st.ult.vuln * 0.5) : 0);   // the model counts fire vulnerability as an average; here it lands on burning zombies
      // extra targets: the nearest other zombies to the main target (pierce, spread, splash)
      const hits = [target, ...this.zombies.filter((z) => z.alive && z !== target && z.p >= 1 - st.range && this.hittable(z))
        .sort((a, b) => this.dist(a, target!) - this.dist(b, target!)).slice(0, Math.max(0, st.targets - 1))
        .filter((z) => this.dist(z, target!) < (st.ult?.hit === 'splash' ? 0.14 : 0.25))];
      this.shoot(s, r.cls, hits, r.evo);
      for (const z of hits) {
        if (!z.alive) continue;
        if (st.ult?.burn) { z.burn = Math.max(z.burn, st.ult.burn); z.vuln = Math.max(z.vuln ?? 0, st.ult.vuln ?? 0); }
        // Headshot's value is counted in the unit's DPS as an average; here it lands as real instant kills instead, so
        // normal zombies take the plain damage plus the kill chance; bosses can't be killed outright, so a headshot on a
        // boss deals 10× that shot's damage instead
        let ln = lnShot + Math.log(M.matchMult(e, z.strain, game.fx)) - (ab.execute ? Math.log(ab.dmg) : 0) + (z.burn > 0 && z.vuln ? Math.log(1 + z.vuln) : 0);
        // abilities: knockback, slow, napalm, headshot execute
        if (ab.knockback && !z.boss) z.p = Math.max(0, z.p - ab.knockback);   // bosses can't be pushed back
        if (ab.slow) z.slow = Math.max(z.slow, ab.slow);
        if (r.cls === 'flamer' && M.abilityStage(r)) z.burn = 1.5;
        if (execChance && !z.boss && z.alive && Math.random() < execChance) {   // any zombie but a boss, horde zombies included
          const [hx, hy] = this.zombieCenter(z);
          this.floatText('HEADSHOT', hx, hy - 30 * this.px, true); game.headshot();
          this.skullPop(hx, hy - 4 * this.px);
          this.damage(z, z.hp + 1, '', false);
          continue;
        }
        if (ab.execute && z.boss) {
          // this drawn shot stands for `perDrawn` real shots: each has the Headshot chance to hit for ×10
          const want = perDrawn * ab.execute, procs = Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0);
          if (procs > 0) {
            ln += Math.log(1 + (BOSS_HEADSHOT - 1) * Math.min(procs, perDrawn) / perDrawn);
            const [hx, hy] = this.zombieCenter(z);
            this.floatText(`HEADSHOT ×${BOSS_HEADSHOT}`, hx, hy - 34 * this.px, true); game.headshot();
            this.skullPop(hx, hy - 8 * this.px);
            this.damage(z, Math.exp(Math.min(700, ln - z.lnHp)), '', true);
            continue;
          }
        }
        this.damage(z, Math.exp(Math.min(700, ln - z.lnHp)), z === target ? fmtLn(ln) : '', crit);
      }
    }
  }
  /** Leaper: how high it is in its leap (art px). */
  private lift(z: Zombie) { return z.air && z.air > 0 ? Math.sin(Math.PI * (1 - z.air / 0.8)) * 34 : 0; }
  /** Can the squad shoot this zombie right now? (not while a Leaper is in the air, or a Fog March zombie is hidden) */
  /** Can it be shot right now? Not while it's in the air (the Leaper mid-jump), in the fog or underground. Aircraft
   * (`by` a Helicopter or Plane) are up there with it, so they can hit a zombie in mid-air. */
  private hittable(z: Zombie, by?: Placed) { return !(z.air && z.air > 0 && !(by && FLYERS[by.cls])) && !(z.fog && z.p < 0.5) && !z.under && !z.tun; }
  /** Leaper: crouch (can be shot), then a long leap (can't), averaging its walking speed. */
  private leap(z: Zombie, sp: number, dt: number) {
    const CROUCH = 1.6, AIR = 0.8;
    if (z.air && z.air > 0) {
      z.air -= dt;
      z.p = Math.min(1, z.p + (sp * (CROUCH + AIR) / AIR) * dt);
      if (z.air <= 0) { z.air = 0; z.hopT = CROUCH; const [lx, ly] = this.zScreen(z); this.burst(lx, ly, 0x8a7a60, 12); this.shake(160, 0.006); sfx.boom(); }
    } else {
      z.hopT = (z.hopT ?? CROUCH) - dt;
      if (z.p <= 0) z.p = Math.min(1, z.p + sp * dt);   // walk onto the road first
      else if (z.hopT <= 0) z.air = AIR;
    }
  }
  /** Brood Mother / Giant Exploder: small, fast zombies appear around the boss and join the horde. */
  private broodSpawn(boss: Zombie, n: number, hpFrac: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const c = this.makeZombie('crawler', boss.tier, 0, true);
      if (boss.bossKind) c.lnHp = boss.lnHp - Math.log(C.bossHpMult) - Math.log(M.BOSSES[boss.bossKind].hp) + Math.log(hpFrac);
      c.path = boss.path; c.p = Math.max(0, boss.p - 0.02 + (Math.random() - 0.5) * 0.06); c.l = Math.max(-1, Math.min(1, boss.l + (Math.random() - 0.5) * 1.4));
      c.speed = (M.strainById('crawler').speed * speed) / C.walkSec;
      if (boss.wave) { c.horde = true; c.wave = true; c.pay = ((boss.pay ?? 1) / BOSS_PAY) * hpFrac; c.leak = W.LEAK_DMG[0]; }
      if (TD) {   // a boss's brood: greens, higher levels later on
        const lv = Math.max(2, Math.min(5, 2 + Math.floor((this.tdw.n ?? 1) / 20)));
        this.tdSpawn('green', lv, { p: c.p, l: c.l, path: boss.path ?? 0 }, false, false, this.tdw.def?.hpMult ?? 1);
        continue;
      }
      this.zombies.push(c);
    }
  }
  private dist(a: Zombie, b: Zombie) {
    if (this.mz) { const [ax, ay] = roadPoint(this.mz.m, a.path ?? 0, a.p, a.l), [bx, by] = roadPoint(this.mz.m, b.path ?? 0, b.p, b.l); return Math.hypot(ax - bx, ay - by) / DIST_UNITS; }
    return Math.hypot(a.p - b.p, (a.l - b.l) * 0.5);
  }

  /** Where a zombie is drawn: its road position plus its place in the queue at the shredder. */
  private zScreen(z: Zombie): [number, number] {
    const [x, y] = this.toScreen(z.p, z.l, z.path ?? 0);
    return [x + (z.back ?? 0) * this.px, y];
  }
  private zombieCenter(z: Zombie): [number, number] {
    const [x, y] = this.zScreen(z);
    const k = this.zK() * Math.min(1.7, z.scale ?? 1);
    return [x - 2 * this.px * (z.sprite?.flipX ? -1 : 1), y - 13 * this.px * k];
  }

  private damage(z: Zombie, frac: number, label: string, crit: boolean) {
    if (z.armour && z.armour > 0) {
      // Iron Juggernaut: the armour soaks hits at half effect until it breaks; the rest goes to HP
      z.armour -= frac * 0.5;
      if (z.armour > 0) frac = 0;
      else {
        frac = -z.armour * 2; z.armour = 0;
        const [ax, ay] = this.zombieCenter(z);
        this.floatText('ARMOUR BROKEN!', ax, ay - 30 * this.px, true); this.burst(ax, ay, 0xa8b4c8, 18); sfx.boom(); this.shake(200, 0.005);
      }
    }
    z.hp -= frac;
    if (z.flash <= (TD ? -0.45 : -0.12)) z.flash = TD ? 0.04 : 0.05;   // tower defense: a rarer blink, or a burning crowd is one white blob
    if (label && ((!crit && this.textCd <= 0 && fxLevel < 3) || (crit && this.critCd <= 0))) {
      if (crit) this.critCd = FX_CRIT_GAP[fxLevel]; else this.textCd = FX_TEXT_GAP[fxLevel];
      const [x, y] = this.zombieCenter(z);
      this.floatText(crit ? `${label}!` : label, x, y - 14 * this.px, crit);
    }
    if (z.hp <= 0 && z.alive) this.kill(z);
  }

  private kill(z: Zombie) {
    z.alive = false;
    if (z.boss && !z.shredded) { game.bossKilled(); if (z.wave) this.wave.bossDown = true; }
    const [x, y] = this.zombieCenter(z);
    const [fx0, fy0] = this.zScreen(z);
    this.bloodSpray(x, y, z.boss ? 18 : 8);
    for (let i = 0; i < (z.boss ? 6 : 2); i++) this.stampAt(`fx-blood${Math.floor(Math.random() * 3)}`, fx0 + (Math.random() - 0.5) * 14 * this.px, fy0 - Math.random() * 3 * this.px, (this.px / 2) * (z.boss ? 1.6 : 0.8), 0.85);
    const s = z.sprite; this.zUnmesh(z, s);
    const dk = s && z.wzp && !z.shredded && fxLevel < 2 ? `${z.wzp}-x${z.wdi ?? 2}` : '';
    if (s && dk && artMeta(`${dk}-0`)) { z.sprite = undefined; this.zDie(z, s, dk, fx0, fy0); }
    else if (s) {
      z.sprite = undefined;
      // the body stays on the street (stamped into the decal layer, darkened), while the sprite topples and fades
      if (!z.shredded) this.stampAt(s.texture.key, fx0, fy0 - 4 * this.px * s.scaleY / this.S, s.scaleX, 0.85, Math.random() < 0.5 ? 90 : -90, 0x8a7c74);
      s.clearTint();
      if (fxLevel >= 2) s.destroy();   // reduced effects: the body stamp stays, the sprite doesn't topple
      else this.tweens.add({ targets: s, angle: 90, alpha: 0, duration: 380, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
    }
    sfx.zombieDeath();
    const sp = z.special ? M.specialById(z.special) : null;
    if (sp) {
      this.burst(x, y, sp.tint, 14);
      if (!TD) this.floatText(`×${sp.dna} DNA`, x, y - 16 * this.px, true);
      if (z.special === 'exploder') {
        // the blast hurts every zombie close by
        this.explode(x, y + 10 * this.px, 0.9);
        sfx.boom();
        for (const n of this.zombies) if (n.alive && n !== z && this.dist(n, z) < 0.13) this.damage(n, 0.6, '', false);
      }
    }
    if (z.boss && z.bossKind !== 'exploder') this.explode(x, y + 12 * this.px, 1.6);   // every boss goes out with a bang
    if (z.bossKind === 'exploder') {
      this.explode(x, y + 14 * this.px, 2.2);
      sfx.boom(); this.shake(350, 0.01);
      this.floatText('IT BURST!', x, y - 30 * this.px, true);
      this.broodSpawn(z, 10, 0.3, 1.7);
    }
    if (TD) { this.tdKilled(z, x, y); return; }
    if (!z.horde && this.phase === 'stream' && !z.shredded) this.awaitStream = false;
    const vm = M.VARIETIES[z.variety].dna;
    // horde zombies pay DNA at YOUR tier, not the horde's (a tier-30 horde shouldn't hand a tier-10 player a fortune)
    // only the squad's stream kills pay: horde kills pay nothing (you earn steady income instead, game.earnSteady) and
    // the shredder pays nothing
    const mult = z.wave ? (z.pay ?? 1) * (sp?.dna ?? 1) * vm : z.horde || z.shredded ? 0 : (sp?.dna ?? 1) * vm;
    const loot = game.zombieKilled(z.strain, z.tier, { shredded: !!z.shredded, mult, lootMult: (sp?.loot ?? 1) * (z.variety ? 1.5 * z.variety : 1) * (z.wave ? WAVE_LOOT : 1) });
    if (loot) this.dropCrate(loot.type === 'gun' ? loot.gun.rarity : loot.gear.rarity, x, y);
  }

  private dropCrate(rarity: M.RarityId, x: number, y: number) {
    const img = this.take(`crate-${rarity}`).setPosition(x, y).setScale(this.S * 2).setDepth(8800).setAlpha(1);
    const crate: Crate = { img, t: 0, color: hex(RARITY_TRIM[rarity]) };
    this.crates.push(crate);
    if (fxLevel) {   // reduced effects: no bounce, no flight to the squad, it shows where it dropped and is gone
      this.time.delayedCall(900, () => { this.give(img); this.crates = this.crates.filter((c) => c !== crate); });
      sfx.loot(rarity);
      return;
    }
    this.tweens.add({
      targets: img, y: y + 6 * this.px, duration: 500, ease: 'Bounce.easeOut',
      onComplete: () => {
        const [hx, hy] = this.shooterFeet(0, 1);
        this.tweens.add({ targets: img, x: hx, y: hy - 10 * this.px, scale: this.S, duration: 600, delay: 900, ease: 'Quad.easeIn',
          onComplete: () => { this.give(img); this.crates = this.crates.filter((c) => c !== crate); } });
      },
    });
    this.burst(x, y, crate.color, 10);
    sfx.loot(rarity);
  }

  private shoot(s: Shooter, cls: ClassId, hits: Zombie[], evo?: 0 | 1, fx?: ShotFx) {
    const [tx, ty] = this.zombieCenter(hits[0]);
    const px = this.px;
    if (TD) {
      // turn to face the target and bring the gun right round to it
      const face = tx < s.body.x - 2 * px ? -1 : tx > s.body.x + 2 * px ? 1 : s.face ?? 1;
      if (face !== (s.face ?? 1)) { s.face = face; if (!s.shade) s.gun.x = s.body.x + face * (HERO_GRIP.x - HERO_W / 2) * px * this.crowd; }
      s.aim = Math.atan2(ty - s.gun.y, tx - s.gun.x);
      s.idle = 0; s.shots = (s.shots ?? 0) + 1; if ((s.rl ?? 0) < RELOAD_LOCK) s.rl = undefined;   // an early shot cuts a reload short
      s.recoil = KICK[cls] ?? 1.5;
      s.flashK = FLASH_K[cls] ?? 1;
      if (!s.shade) this.animKick(s, cls);
      s.flashJ = (Math.random() - 0.5) * 0.5; s.flashS = 0.85 + Math.random() * 0.4;
    } else {
      s.aim = Phaser.Math.Clamp(Math.atan2(ty - s.gun.y, tx - s.gun.x), -0.5, 0.5);
      s.recoil = cls === 'sniper' || cls === 'shotgun' ? 3 : 1.5;
    }
    const [mx, my] = TD && s.kickOff && s.kickFeet ? [s.kickFeet[0] + s.kickOff[0] * (s.face ?? 1), s.kickFeet[1] + s.kickOff[1]] : this.muzzle(s);
    s.flashAt = TD && s.kickOff ? [mx, my] : undefined;
    if (TD && !s.shade) this.shotExtras(s, cls, mx, my);
    if (TD && !s.shade && SMOKY.has(cls) && (cls !== 'mg' || Math.random() < 0.3)) {   // a puff that drifts off along the shot and rises
      const k = this.crowd;
      this.part('smoke', mx + Math.cos(s.aim) * 3 * px * k, my + Math.sin(s.aim) * 3 * px * k, { vx: Math.cos(s.aim) * 26 * px, vy: Math.sin(s.aim) * 26 * px - 6 * px, life: 0.45 + Math.random() * 0.25, s0: (2.2 * px * k) / 56, s1: (7 * px * k) / 56, damp: 4, v: 1, a: 0.45 });
      this.light(mx, my, 16 * k, 0xffc27a, 0.55, 0.05);
    }
    if (TD && fx) this.hitStatusFx(hits, fx);
    sfx.shot(SHOT_SFX[cls] ?? cls);
    if (cls !== 'bow' && cls !== 'drone' && cls !== 'farmer' && cls !== 'chemist' && cls !== 'banker' && cls !== 'zoo' && cls !== 'comms' && Math.random() < 0.35) this.light(mx, my, 22, 0xffc080, 0.5, 0.05);
    const fly = (key: string, x2: number, y2: number, ms: number, after?: () => void) => {
      const b = this.take(key).setPosition(mx, my).setRotation(Math.atan2(y2 - my, x2 - mx)).setScale(this.S * (key === 'arrow' ? 1.4 : 1)).setBlendMode(key === 'arrow' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD).setDepth(8600).setAlpha(1);
      this.tweens.add({ targets: b, x: x2, y: y2, duration: ms, onComplete: () => { this.give(b); after?.(); } });
    };
    if (evo !== undefined) this.ultShot(s, cls, evo, hits, mx, my);
    switch (cls) {
      case 'pistol': {   // a sharp crack: flash, a bright streak, a spark where it lands. Two pistols take turns
        s.flashT = 0.05; s.alt = !s.alt;
        const o = evo === 1 ? (s.alt ? -2.2 : 2.2) * px * this.crowd : 0, nx = -Math.sin(s.aim) * o, ny = Math.cos(s.aim) * o;
        this.tracer(mx + nx, my + ny, tx, ty, 1.2, fx?.col ?? 0xffe2b0, 0.09);
        this.hitFx(tx, ty); this.light(tx, ty, 9, fx?.col ?? 0xffd89a, 0.6, 0.07); this.light(mx + nx, my + ny, 12, 0xffd89a, 0.6, 0.05);
        break;
      }
      case 'engineer': {   // a nail gun: a quick pneumatic thud and a thin steel streak that pins into the target
        s.flashT = 0.03; this.tracer(mx, my, tx, ty, 0.7, fx?.col ?? 0xe8eef6, 0.08);
        this.spark(tx, ty); this.hitFx(tx, ty); this.part('smoke', mx, my, { vx: Math.cos(s.aim) * 20 * px, vy: Math.sin(s.aim) * 20 * px, life: 0.3, s0: (2 * px) / 56, s1: (6 * px) / 56, damp: 3, v: 1, a: 0.4 });
        break;
      }
      case 'heli': case 'plane': {
        if (fx?.rocket && Math.random() < 0.5) {   // a rocket streaks in on a smoke trail
          const r = this.take('shell').setPosition(mx, my).setScale(this.S * this.crowd).setRotation(Math.atan2(ty - my, tx - mx)).setDepth(8650).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
          this.tweens.add({ targets: r, x: tx, y: ty, duration: 170, onUpdate: () => { if (Math.random() < 0.7) this.part('smoke', r.x, r.y, { life: 0.4, s0: (2 * px) / 56, s1: (6 * px) / 56, rise: -6 * px, v: 1, a: 0.5 }); }, onComplete: () => this.give(r) });
          break;
        }
        s.flashT = 0.05;
        if (cls === 'plane') { for (const o of [-3, 3]) this.tracer(mx + o * px, my, tx + o * px, ty, 1.1, fx?.col ?? 0xfff0a0, 0.06); this.hitFx(tx, ty); }
        else { const ex = tx + (Math.random() - 0.5) * 5 * px, ey = ty + (Math.random() - 0.5) * 5 * px; this.tracer(mx, my, ex, ey, 1.2, fx?.col ?? 0xffd070, 0.06); this.hitFx(ex, ey); }
        break;
      }
      case 'zoo': {   // the keeper's animals go for the zombies (a thrown one only if it has none out)
        if (TD && this.petStrike(s, hits, fx)) break;
        const u = run.s?.soldiers.find((x) => this.shooters.get(`td-${x.id}`) === s), tr = u ? (u.hero ? heroTiers(u.hero, run.heroLevel(u)) : u.tiers) : [0, 0, 0], top = Math.max(tr[0], tr[1], tr[2]);
        const kind = top === 0 || tr[0] === top ? 'bird' : tr[1] === top ? 'ape' : 'cat', k = this.S * this.crowd * (0.9 + 0.2 * top) * (fx?.big ? 1.5 : 1);
        for (const z of hits.slice(0, 4)) {
          const [x, y] = this.zombieCenter(z), a = this.take(`pet-${kind}`).setPosition(s.body.x, s.body.y - 10 * px * this.crowd).setScale(x < s.body.x ? -k : k, k).setDepth(8630).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
          const y0 = a.y, arc = (kind === 'bird' ? 26 : 12) * px;
          this.tweens.add({ targets: a, x, duration: kind === 'bird' ? 240 : 300, ease: 'Quad.easeIn', onUpdate: (tw) => { a.y = y0 + (y - y0) * tw.progress - Math.sin(tw.progress * Math.PI) * arc; },
            onComplete: () => { this.hitFx(x, y, true); if (kind === 'ape') this.rings.push({ x, y: y + 8 * px, t: 0, life: 0.3, r: 18 * px }); this.tweens.add({ targets: a, alpha: 0, y: a.y - 8 * px, duration: 160, onComplete: () => { a.setScale(this.S); this.give(a); } }); } });
        }
        break;
      }
      case 'comms': {   // a signal goes out from the aerial, and a designator beam picks out the target
        const ax = s.body.x - (s.face ?? 1) * 4 * px * this.crowd, ay = s.body.y - 26 * px * this.crowd;
        this.rings.push({ x: ax, y: ay, t: 0, life: 0.4, r: 16 * px * this.crowd });
        this.tracer(mx, my, tx, ty, 0.8, fx?.col ?? 0x8af4ff, 0.14); this.light(tx, ty, 12, fx?.col ?? 0x8af4ff, 0.7, 0.14); this.rings.push({ x: tx, y: ty, t: 0, life: 0.3, r: 12 * px }); this.spark(tx, ty);
        break;
      }
      case 'banker': {   // a flick of the wrist: a gold coin spins through the air for each zombie it reaches
        s.swing = { t: 0, dur: 0.14, from: -1.5, to: 0.5 };
        const hx = s.gun.x, hy = s.gun.y - 3 * px * this.crowd;
        hits.slice(0, 4).forEach((z, i) => {
          const [x, y] = this.zombieCenter(z), c = this.take('coin').setPosition(hx, hy).setScale(this.S * this.crowd * (fx?.big ? 1.5 : 1.15)).setDepth(8620).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
          const k = c.scaleY, arc = (16 + i * 5) * px;
          this.tweens.add({ targets: c, x, duration: 260 + i * 40, onUpdate: (tw) => { c.y = hy + (y - hy) * tw.progress - Math.sin(tw.progress * Math.PI) * arc; c.setScale(k * Math.cos(tw.progress * 22), k); },   // spinning edge-on and back
            onComplete: () => { this.give(c.setScale(this.S)); this.burst(x, y, 0xffd23f, 5); this.spark(x, y); this.light(x, y, 14, 0xffe080, 0.6, 0.1);
              const up = this.take('coin').setPosition(x, y).setScale(k * 0.8).setDepth(8620).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);   // it bounces off, still spinning
              this.tweens.add({ targets: up, x: x + (Math.random() - 0.5) * 24 * px, y: y - 16 * px, alpha: 0, duration: 320, ease: 'Quad.easeOut', onComplete: () => this.give(up.setScale(this.S)) }); } });
        });
        break;
      }
      case 'farmer': case 'cryo': {   // (the Handyman swings his tools the same way)
        const pts = hits.map((z) => this.zombieCenter(z)), k = this.crowd, cx = s.body.x, cy = s.body.y - 12 * px * k;
        if (fx?.style === 'tractor') {   // the tractor lurches into them: dust off the wheels, everything in the way goes flying
          s.dash = 1; s.dashK = 2.2; s.recoil = 0;
          for (let i = 0; i < 5; i++) this.part('smoke', s.body.x - (s.face ?? 1) * 6 * px * k, s.body.y - 2 * px, { vx: -(s.face ?? 1) * (20 + Math.random() * 40) * px, vy: -8 * px, life: 0.5 + Math.random() * 0.4, s0: (4 * px * k) / 56, s1: (12 * px * k) / 56, damp: 2, rise: -8 * px, v: 0, a: 0.5 });
          for (const [x, y] of pts) { this.hitFx(x, y, true); this.rings.push({ x, y: y + 8 * px, t: 0, life: 0.25, r: 14 * px }); }
          this.shake(90, 0.003);
        } else if (fx?.style === 'sweep') {   // the fork (or scythe) swings right across the front: a bright arc through everything it reaches
          s.swing = { t: 0, dur: 0.18, from: -1.15, to: 1.15 }; s.recoil = 0;
          const reach = Math.max(18 * px * k, ...pts.map(([x, y]) => Math.hypot(x - cx, y - cy))) + 4 * px * k;
          const arc = this.add.graphics().setDepth(8700).setBlendMode(Phaser.BlendModes.ADD), a0 = s.aim - 1.15, a1 = s.aim + 1.15;
          for (const [w, col, al, r] of [[5, fx.col ?? 0xdfe8f4, 0.35, reach * 0.9], [2.2, 0xffffff, 0.9, reach]] as const) { arc.lineStyle(w * px * k, col, al); arc.beginPath(); arc.arc(cx, cy, r, a0, a1); arc.strokePath(); }
          this.tweens.add({ targets: arc, alpha: 0, duration: 200, onComplete: () => arc.destroy() });
          for (const [x, y] of pts) this.hitFx(x, y, true);
        } else {   // a jab: the fork thrusts straight out and back
          s.dash = 1; s.dashK = 0.7;
          this.tracer(cx, cy, tx, ty, 1.6, 0xf4f4f4, 0.08);
          for (const [x, y] of pts) this.hitFx(x, y, pts.length < 3);
        }
        break;
      }
      case 'chemist': {   // a flask tumbles over and bursts in a splash of whatever it's brewing
        s.swing = { t: 0, dur: 0.16, from: -1.4, to: 0.5 };   // an overarm throw
        const col = fx?.col ?? 0x8aff5a, f = this.take('grenade').setPosition(mx, my).setScale(this.S * 1.3 * this.crowd).setDepth(8600).setAlpha(1).setTint(col);
        this.tweens.add({ targets: f, x: tx, duration: 400, onUpdate: (tw) => { f.y = my + (ty - my) * tw.progress - Math.sin(tw.progress * Math.PI) * 30 * px; f.setRotation(tw.progress * 9); },
          onComplete: () => { f.clearTint(); this.give(f); this.burst(tx, ty, col, 10); this.light(tx, ty, 40, col, 0.7, 0.2); this.rings.push({ x: tx, y: ty + 6 * px, t: 0, life: 0.35, r: 26 * px });
            for (let i = 0; i < 5; i++) this.part('gas', tx + (Math.random() - 0.5) * 20 * px, ty + (Math.random() - 0.3) * 12 * px, { vx: (Math.random() - 0.5) * 30 * px, vy: -10 * px, life: 0.7 + Math.random() * 0.5, s0: (8 * px) / 56, s1: (22 * px) / 56, a: 0.6 }); } });
        break;
      }
      case 'rifle': {   // crisp single rounds: a hot core in a coloured sheath, and a flick of light on the hit
        s.flashT = 0.05; const c = fx?.col ?? 0xf2f6ff;   // (white until an upgrade colours it)
        this.tracer(mx, my, tx, ty, fx?.col ? 1.7 : 1.3, c, 0.08);
        this.hitFx(tx, ty); this.light(tx, ty, fx?.frost ? 14 : 9, c, 0.6, fx?.frost ? 0.16 : 0.07);
        if (fx?.frost) this.burst(tx, ty, 0xdff6ff, 3);
        break;
      }
      case 'bow': {   // the string snaps forward, the arrow leaves a pale wake and thuds home
        const last = this.zombieCenter(hits[hits.length - 1]);
        s.swing = { t: 0, dur: 0.12, from: 0.16, to: 0 }; s.recoil = -2;
        this.tracer(mx, my, last[0], last[1], 0.5, 0xf4f0e0, 0.16);
        const ar = this.take('arrow').setPosition(mx, my).setRotation(Math.atan2(last[1] - my, last[0] - mx)).setScale(this.S * 1.5 * this.crowd).setBlendMode(Phaser.BlendModes.NORMAL).setDepth(8600).setAlpha(1);
        this.tweens.add({ targets: ar, x: last[0], y: last[1], duration: 150, onComplete: () => { this.give(ar.setScale(this.S)); this.spark(last[0], last[1]); } });
        for (const z of hits) { const [x, y] = this.zombieCenter(z); this.time.delayedCall(110, () => this.hitFx(x, y)); }
        break;
      }
      case 'shotgun': {   // a wide gout of fire and smoke from the muzzle, pellets fanning out to everything in front
        s.flashT = 0.08; const k = this.crowd, c = fx?.col ?? 0xffc890;
        const cone = this.add.graphics().setDepth(8690).setBlendMode(Phaser.BlendModes.ADD), L = 44 * px * k;
        for (const [w, col, al] of [[0.36, c, 0.45], [0.2, 0xfff2c8, 0.85], [0.08, 0xffffff, 0.9]] as const) { cone.fillStyle(col, al); cone.beginPath(); cone.moveTo(mx, my); cone.arc(mx, my, L, s.aim - w, s.aim + w); cone.closePath(); cone.fillPath(); }
        this.tweens.add({ targets: cone, alpha: 0, duration: 110, onComplete: () => cone.destroy() });
        this.light(mx, my, 34, c, 0.8, 0.08);
        for (const z of hits) { const [x, y] = this.zombieCenter(z); for (let i = 0; i < 4; i++) this.tracer(mx, my, x + (Math.random() - 0.5) * 11 * px, y + (Math.random() - 0.5) * 11 * px, 1, c, 0.08); this.hitFx(x, y, true); }
        break;
      }
      case 'sniper': {   // a thunderclap: a ring off the muzzle, a white lance, and a thin trail of vapour hanging in the air
        s.flashT = 0.09; const ox = 0, oy = 0;   // the lance stops at the zombie it hits
        this.tracer(mx, my, tx + ox, ty + oy, fx?.big ? 4.5 : 2.2, fx?.big ? 0xff5a4a : fx?.col ?? 0xfff6e0, fx?.big ? 0.22 : 0.11); this.tracer(mx, my, tx + ox, ty + oy, 0.7, 0xffffff, 0.16);
        // the round lands under the zombie it hits: a ring and a kick of dust at its feet (not at the muzzle, where it read as the sniper shooting the ground)
        { const [zx, zy] = this.zScreen(hits[0]); this.rings.push({ x: zx, y: zy, t: 0, life: 0.26, r: 16 * px * this.zK() }); for (let i = 0; i < 3; i++) this.part('smoke', zx + (Math.random() - 0.5) * 8 * px, zy - 2 * px, { vx: (Math.random() - 0.5) * 30 * px, vy: -10 * px, life: 0.4 + Math.random() * 0.3, s0: (2 * px) / 56, s1: (7 * px) / 56, damp: 2, v: 0, a: 0.4 }); }
        for (let q = 0.08; q < 1; q += 0.13) this.part('smoke', mx + (tx - mx) * q, my + (ty - my) * q, { vy: -4 * px, life: 0.5 + Math.random() * 0.4, s0: (1.6 * px) / 56, s1: (5 * px) / 56, v: 1, a: 0.28 });
        this.hitFx(tx, ty, true); this.light(mx, my, fx?.big ? 60 : 34, 0xffd0a0, 0.7, 0.07); this.light(tx, ty, 16, 0xffffff, 0.7, 0.08);
        break;
      }
      case 'flamer': {   // the stream itself is drawn every frame while it's firing (flameStream): here it just follows the target
        const far = fx?.beam ? hits.map((z) => this.zombieCenter(z)).reduce((a, b) => (Math.hypot(b[0] - mx, b[1] - my) > Math.hypot(a[0] - mx, a[1] - my) ? b : a)) : [tx, ty];
        s.tx = far[0]; s.ty = far[1];
        if (fx?.beam) for (const z of hits) { const [x, y] = this.zombieCenter(z); this.part('fire', x, y, { vy: -20 * px, life: 0.3, s0: (4 * px) / 48, s1: (9 * px) / 48, hue: fx.hue }); }
        break;
      }
      case 'mg': {   // a hose of tracers: every third round burns brighter, the muzzle never stops flickering
        s.flashT = 0.06; s.flashK = 1 + Math.random() * 0.5; s.n = (s.n ?? 0) + 1;
        const ex = tx + (Math.random() - 0.5) * 5 * px, ey = ty + (Math.random() - 0.5) * 5 * px, hot = s.n % 3 === 0, c = fx?.col ?? (hot ? 0xff9a4a : 0xffc878);
        this.tracer(mx, my, ex, ey, hot ? 1.8 : 1.2, c, hot ? 0.09 : 0.07);
        this.hitFx(ex, ey); if (hot) this.light(ex, ey, 9, c, 0.5, 0.06);
        if ((s.spinUp ?? 0) > 0.8 && Math.random() < 0.3) this.light(mx, my, 18, 0xff7a3a, 0.5, 0.06);
        break;
      }
      case 'drone': {
        if (TD && this.petStrike(s, hits, fx)) break;
        const dr = this.drones.get(s);
        if (evo === 0 || !dr) {
          // Kamikaze Swarm: an extra drone dives into the target and blows up
          const d = this.take('drone-bot').setPosition(dr?.x ?? mx, dr?.y ?? my).setScale(this.S * 1.8).setDepth(8650).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
          const sx = d.x, sy = d.y;
          this.tweens.add({ targets: d, x: tx, duration: 420, onUpdate: (tw) => { d.y = sy + (ty - sy) * tw.progress - Math.sin(tw.progress * Math.PI) * 24 * px; },
            onComplete: () => { this.give(d); this.hitFx(tx, ty, true); this.light(tx, ty, 26, 0xff8a6a, 0.6, 0.1); } });
          break;
        }
        // the soldier's hovering drone drifts toward the fight and fires a laser bolt from where it is
        dr.tx = tx - 34 * px; dr.ty = ty - 26 * px;
        const col = evo === 1 ? 0xff5ad8 : 0xff6a6a;
        this.tracer(dr.x, dr.y + 2 * px, tx, ty, evo === 1 ? 1.3 : 1.1, col, 0.08);
        this.spark(tx, ty);
        if (Math.random() < 0.4) this.light(dr.x, dr.y, 14, col, 0.5, 0.06);
        break;
      }
      case 'mortar': {
        this.light(mx, my, 20, 0xffc080, 0.6, 0.06);
        const sh = this.take('shell').setPosition(mx, my).setScale(this.S * 1.6).setDepth(8650).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
        this.tweens.add({ targets: sh, x: tx, duration: 700, onUpdate: (tw) => { sh.y = my + (ty - my) * tw.progress - Math.sin(tw.progress * Math.PI) * 70 * px; sh.setRotation(-0.9 + 1.8 * tw.progress); if (Math.random() < 0.5) this.part('smoke', sh.x, sh.y, { life: 0.6 + Math.random() * 0.4, s0: (2.5 * px) / 56, s1: (7 * px) / 56, rise: -6 * px, v: 1, a: 0.6 }); },
          onComplete: () => {
            this.give(sh);
            this.explode(tx, ty + 10 * px, 1.1);
            sfx.boom();
          } });
        break;
      }
      case 'rail': {
        // an instant straight beam through the line of zombies it pierces
        s.flashT = 0.08;
        const far = hits.map((z) => this.zombieCenter(z)).reduce((a, b) => (b[0] > a[0] ? b : a));
        const beam = this.add.graphics().setDepth(8700).setBlendMode(Phaser.BlendModes.ADD);
        for (const [w, col, a] of [[3.5, 0x3a6aff, 0.4], [1.4, 0xd8ecff, 0.9]] as const) beam.lineStyle(w * px, col, a).lineBetween(mx, my, far[0] + 30 * px, far[1]);
        this.tweens.add({ targets: beam, alpha: 0, duration: 130, onComplete: () => beam.destroy() });
        // the air stays lit along the slug's path for a moment, with sparks shaken loose down its length
        const glowB = this.add.graphics().setDepth(8695).setBlendMode(Phaser.BlendModes.ADD); glowB.lineStyle(8 * px, 0x3a6aff, 0.18).lineBetween(mx, my, far[0] + 30 * px, far[1]);
        this.tweens.add({ targets: glowB, alpha: 0, duration: 420, onComplete: () => glowB.destroy() });
        for (let q = 0.15; q < 1; q += 0.2) this.part('spark', mx + (far[0] - mx) * q, my + (far[1] - my) * q, { vx: (Math.random() - 0.5) * 60 * px, vy: (Math.random() - 0.5) * 60 * px, vz: 30 * px, life: 0.35 });
        for (const z of hits) { const [x, y] = this.zombieCenter(z); this.spark(x, y); this.light(x, y, 12, 0x8ab4ff, 0.7, 0.1); }
        break;
      }
      case 'tesla': {
        // a jagged arc from the gun through every zombie it chains to
        const pts: [number, number][] = [[mx, my], ...hits.map((z) => this.zombieCenter(z))];
        const bolt = this.add.graphics().setDepth(8700).setBlendMode(Phaser.BlendModes.ADD);
        for (const [w, col, a] of [[3, 0x6a5aff, 0.5], [1.2, 0xe8e4ff, 1]] as const) {
          bolt.lineStyle(w * px, col, a).beginPath().moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
            for (let k = 1; k <= 4; k++) bolt.lineTo(x0 + ((x1 - x0) * k) / 4 + (k < 4 ? (Math.random() - 0.5) * 8 * px : 0), y0 + ((y1 - y0) * k) / 4 + (k < 4 ? (Math.random() - 0.5) * 8 * px : 0));
          }
          bolt.strokePath();
        }
        // forks branching off the main arc, and a second flicker a moment later
        bolt.lineStyle(0.8 * px, 0xc8c0ff, 0.8);
        for (let i = 1; i < pts.length; i++) for (let b2 = 0; b2 < 2; b2++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], q = 0.3 + Math.random() * 0.5; let bx = x0 + (x1 - x0) * q, by = y0 + (y1 - y0) * q; bolt.beginPath().moveTo(bx, by); for (let k2 = 0; k2 < 3; k2++) { bx += (Math.random() - 0.5) * 12 * px; by += (Math.random() - 0.5) * 12 * px; bolt.lineTo(bx, by); } bolt.strokePath(); }
        this.tweens.add({ targets: bolt, alpha: 0, duration: 170, onComplete: () => bolt.destroy() });
        this.time.delayedCall(60, () => { for (let i = 1; i < pts.length; i++) this.tracer(pts[i - 1][0] + (Math.random() - 0.5) * 4 * px, pts[i - 1][1], pts[i][0], pts[i][1] + (Math.random() - 0.5) * 4 * px, 0.9, 0xe8e4ff, 0.07); });
        this.light(mx, my, 24, 0x8a7aff, 0.8, 0.14);
        for (const [x, y] of pts.slice(1)) { this.spark(x, y); this.light(x, y, 14, 0xa89aff, 0.7, 0.12); }
        break;
      }
      case 'grenade': {
        this.light(mx, my, 20, 0xffc080, 0.6, 0.06);
        const g = this.take('grenade').setPosition(mx, my).setScale(this.S * 1.3).setDepth(8600).setAlpha(1);
        this.tweens.add({ targets: g, x: tx, duration: 380, onUpdate: (tw) => { g.y = my + (ty - my) * tw.progress - Math.sin(tw.progress * Math.PI) * 30 * px; if (Math.random() < 0.6) this.part('smoke', g.x, g.y, { life: 0.5 + Math.random() * 0.3, s0: (2 * px) / 56, s1: (6 * px) / 56, rise: -6 * px, v: 1, a: 0.55 }); },
          onComplete: () => {
            this.give(g);
            this.explode(tx, ty + 10 * px, 0.75);
            sfx.boom();
          } });
        break;
      }
    }
  }

  private streamG?: Phaser.GameObjects.Graphics;
  /** A flamethrower's stream, drawn every frame while it fires: a rippling ribbon of fire from the nozzle to the
   * target (a hot core inside a wider, darker flame), fed with flame puffs that billow as they travel. Blue Flame burns
   * blue; the Cutting Beam is a steady lance with a white core. */
  private flameStream(s: Shooter, fx: ShotFx | undefined, dt: number) {
    const g = this.streamG!, px = this.px, k = this.crowd, [mx, my] = this.muzzle(s), tx = s.tx!, ty = s.ty!, now = this.time.now;
    const d = Math.hypot(tx - mx, ty - my) || 1, ux = (tx - mx) / d, uy = (ty - my) / d, nx = -uy, ny = ux, hue = fx?.hue ?? '';
    const [cOut, cMid, cCore] = hue === 'b' ? [0x1a3aff, 0x3a8aff, 0xd8f0ff] : hue === 'w' ? [0x3a6aff, 0x9ad0ff, 0xffffff] : [0xff4a10, 0xff9a20, 0xfff0a0];
    if (fx?.beam) {
      const fl = 0.85 + 0.15 * Math.sin(now / 23), j = () => (Math.random() - 0.5) * 1.2 * px;
      g.lineStyle(7 * px * k * fl, cOut, 0.28).lineBetween(mx, my, tx + j(), ty + j());
      g.lineStyle(3.4 * px * k * fl, cMid, 0.7).lineBetween(mx, my, tx + j(), ty + j());
      g.lineStyle(1.3 * px * k, cCore, 1).lineBetween(mx, my, tx, ty);
      g.fillStyle(cCore, 0.9).fillCircle(tx, ty, (3 + Math.random() * 2) * px * k); g.fillStyle(cMid, 0.5).fillCircle(mx, my, 3.4 * px * k);
      if (Math.random() < dt * 30) this.part('spark', tx, ty, { vx: (Math.random() - 0.5) * 160 * px, vy: (Math.random() - 0.5) * 120 * px, vz: 50 * px, life: 0.3 });
      if (Math.random() < dt * 12) this.light(tx, ty, 26, HUE_LIGHT[hue], 0.6, 0.1);
      return;
    }
    // the ribbon: its width swells toward the far end and its edges ripple
    const N = 12, pts: [number, number, number][] = [];
    for (let i = 0; i <= N; i++) { const q = i / N, wob = Math.sin(now / 55 - i * 0.9) * q * 2.6 * px * k + Math.sin(now / 31 + i * 1.7) * q * 1.2 * px * k; pts.push([mx + ux * d * q + nx * wob, my + uy * d * q + ny * wob - q * q * 3 * px * k, (1.2 + 8.5 * Math.sqrt(q)) * px * k]); }
    const ribbon = (col: number, al: number, wk: number, upTo: number) => {
      g.fillStyle(col, al); g.beginPath();
      const n = Math.max(2, Math.round(N * upTo));
      for (let i = 0; i <= n; i++) { const [x, y, w] = pts[i]; if (i) g.lineTo(x + nx * w * wk, y + ny * w * wk); else g.moveTo(x + nx * w * wk, y + ny * w * wk); }
      for (let i = n; i >= 0; i--) { const [x, y, w] = pts[i]; g.lineTo(x - nx * w * wk, y - ny * w * wk); }
      g.closePath(); g.fillPath();
      const [ex, ey, ew] = pts[n]; g.fillCircle(ex, ey, ew * wk);   // a rounded tip
    };
    ribbon(cOut, 0.3, 1.25, 1); ribbon(cMid, 0.5, 0.8, 0.92); ribbon(cCore, 0.75, 0.36, 0.7);
    // puffs riding the stream, and the glow it throws
    let n = dt * 46; while (n > 0) { if (n >= 1 || Math.random() < n) this.flame(mx, my, tx + (Math.random() - 0.5) * 10 * px, ty + (Math.random() - 0.5) * 8 * px, 1, hue || undefined); n -= 1; }
    if (Math.random() < dt * 10) this.light(mx + ux * d * 0.6, my + uy * d * 0.6, 60, HUE_LIGHT[hue], 0.4, 0.1);
    if (Math.random() < dt * 5) this.part('smoke', tx, ty - 4 * px, { vy: -14 * px, life: 0.8 + Math.random() * 0.5, s0: (5 * px) / 56, s1: (14 * px) / 56, rise: -10 * px, v: 2, a: 0.35 });
  }
  /** What a shot's upgrades do, shown on every zombie it hits (owner 2026-11-29: Chilled Rounds must look chilled): a
   * puff of frost for slows, a lick of flame for burns, a crackle for stuns, a red flash for marks, a glint for bounties. */
  private hitStatusFx(hits: Zombie[], fx: ShotFx) {
    const px = this.px, R0 = Math.random;
    for (const z of hits.slice(0, 6)) {
      const [x, y] = this.zombieCenter(z);
      if (fx.frost) { this.burst(x, y, 0xdff6ff, 4); this.light(x, y, 16, 0x9fe4ff, 0.7, 0.22); for (let i = 0; i < 3; i++) this.part('glow', x + (R0() - 0.5) * 10 * px, y + (R0() - 0.5) * 8 * px, { vx: (R0() - 0.5) * 30 * px, vy: -14 * px, life: 0.45, s0: (5 * px) / 64, s1: (11 * px) / 64, a: 0.5, tint: 0xcfefff }); }
      if (fx.ember && !fx.hue) this.part('fire', x + (R0() - 0.5) * 6 * px, y, { vy: -26 * px, life: 0.35, s0: (3 * px) / 48, s1: (8 * px) / 48, rise: -8 * px });
      if (fx.stun) { this.spark(x, y - 6 * px); this.light(x, y, 12, 0xc8a0ff, 0.6, 0.12); }
      if (fx.mark) this.light(x, y, 12, 0xff4a3a, 0.55, 0.14);
      if (fx.gold && R0() < 0.5) this.burst(x, y, 0xffd23f, 2);
    }
  }
  /** How this soldier's upgrades colour its shots. */
  private shotFx(u: Placed, st: Stats): ShotFx | undefined {
    if (u.hero) return undefined;
    if (u.cls === 'flamer') { const pl = u.tiers[0];   // (Plasma, path 1)
      return pl >= 2 ? { hue: pl >= 5 ? 'w' : 'b', beam: pl >= 4 } : undefined; }
    const frost = st.slow > 0, ember = st.burn > 0, stun = st.stun > 0, mark = st.mark > 0, gold = (st.bounty ?? 0) > 0;
    const tint: ShotFx | undefined = frost || ember || stun || mark || gold ? { col: frost ? 0x9fe4ff : ember ? 0xff8a3a : stun ? 0xc8a0ff : gold ? 0xffd23f : undefined, frost, ember, stun, mark, gold } : undefined;
    // the Farmer jabs until Wide Sweep (or the scythe) makes it a sweep; on the tractor it charges
    if (u.cls === 'farmer') return { ...tint, style: u.tiers[1] >= 3 ? 'tractor' : u.tiers[0] >= 2 ? 'sweep' : 'stab' };
    // the Handyman jabs with the wrench and drill, and sweeps once he has a saw
    if (u.cls === 'cryo') return { ...tint, style: u.tiers[0] >= 4 || u.ultP === 0 ? 'sweep' : 'stab' };
    if ((u.cls === 'heli' || u.cls === 'plane') && st.blast) return { ...tint, rocket: true };
    // Rifleman bullets (owner 2026-12-05): white, yellow-orange from Firepower 1, red tracers at Firepower 5, blue at
    // Attack Speed 5 (an Ultimate keeps its path's colour)
    if (u.cls === 'rifle') {
      const p = u.ult ? u.ultP ?? 0 : -1, t = u.tiers;
      const col = p === 0 || (!u.ult && t[0] >= 5) ? 0xff3a2a : p === 1 || (!u.ult && t[1] >= 5) ? 0x4aa8ff : !u.ult && t[0] >= 1 ? 0xffb02a : undefined;
      if (col !== undefined) return { ...tint, col };
    }
    return tint;
  }
  /** What makes a shot feel like a shot: a spent case flipping out, a puff of smoke from the big guns. */
  private shotExtras(s: Shooter, cls: ClassId, mx: number, my: number) {
    const px = this.px, k = this.crowd, R = Math.random, back = -(s.face ?? 1);
    const brass = cls === 'pistol' || cls === 'rifle' || cls === 'mg' || cls === 'sniper' || cls === 'shotgun';
    if (brass && (cls !== 'mg' || R() < 0.5)) this.part('debris', s.gun.x, s.gun.y - 2 * px * k, { vx: back * (18 + R() * 26) * px, vy: (R() - 0.5) * 14 * px, z: 6 * px * k, vz: (55 + R() * 45) * px, life: 0.55, s0: px * 0.11 * k * (cls === 'shotgun' ? 1.6 : 1), tint: cls === 'shotgun' ? 0xd0382a : 0xe8c048 });
    if (cls === 'shotgun' || cls === 'sniper' || cls === 'grenade' || cls === 'mortar') for (let i = 0; i < 3; i++) this.part('smoke', mx, my, { vx: Math.cos(s.aim) * (14 + R() * 20) * px, vy: Math.sin(s.aim) * (14 + R() * 20) * px - 6 * px, life: 0.5 + R() * 0.4, s0: (3 * px * k) / 56, s1: (10 * px * k) / 56, damp: 2, rise: -10 * px, v: 1, a: 0.5 });
    if (cls === 'tesla' || cls === 'rail') this.light(mx, my, 26 * k, cls === 'tesla' ? 0x8a7aff : 0x6aa0ff, 0.7, 0.12);
  }
  // ---------- things soldiers leave on the road: napalm, frost, traps, mines, gas, shock fields, bombs ----------
  private zones: Zone[] = [];
  private zoneG?: Phaser.GameObjects.Graphics;
  // ---------- map features (owner 2026-12-09): drawbridges that take turns, and a train across the level crossings ----------
  private mapG?: Phaser.GameObjects.Graphics;
  private trainS?: Phaser.GameObjects.Image;
  private trainPass = -1;
  private trainBellAt = -1;
  private crossCache = new Map<string, Pt[]>();
  /** Where the railway crosses the roads (map points), once per map. */
  private crossings(m: Maze): Pt[] {
    let c = this.crossCache.get(m.def.id);
    if (c) return c;
    c = [];
    const T = m.def.train;
    if (T) {
      const [[ax, ay], [bx, by]] = T.line;
      for (const r of m.roads) for (let i = 0; i < r.pts.length - 1; i++) {
        const [cx, cy] = r.pts[i], [dx, dy] = r.pts[i + 1], den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
        if (!den) continue;
        const s = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
        if (s >= 0 && s <= 1 && u >= 0 && u < 1) { const pt: Pt = [ax + (bx - ax) * s, ay + (by - ay) * s]; if (!c.some(([x, y]) => Math.hypot(x - pt[0], y - pt[1]) < 40)) c.push(pt); }
      }
    }
    this.crossCache.set(m.def.id, c);
    return c;
  }
  /** Where the train is: which pass, how far its front has come (map units along the line), or null while none is out. */
  private trainAt(): { pass: number; head: number; len: number; warn: boolean } | null {
    const T = this.mz?.m.def.train;
    if (!T || this.phase !== 'wave' || !run.s) return null;
    const c = run.s.clock ?? 0, ph = c % T.every, pass = Math.floor(c / T.every);
    const [[ax, ay], [bx, by]] = T.line, L = Math.hypot(bx - ax, by - ay);
    if (ph >= T.every - TRAIN_WARN) return { pass: pass + 1, head: -1, len: TRAIN_LEN, warn: true };
    if (pass < 1 || ph >= TRAIN_SECS) return null;
    return { pass, head: (ph / TRAIN_SECS) * (L + TRAIN_LEN), len: TRAIN_LEN, warn: false };
  }
  // ---------- painted map features with rules (owner 2026-12-10) ----------
  private clearedKey = '';
  private clearTags: Phaser.GameObjects.Text[] = [];
  /** Soldiers stunned by lightning: id → run clock when they recover. */
  private zapped = new Map<number, number>();
  private stormPass = -1;
  private bolt: { x: number; y: number; until: number } | null = null;
  private graveCache = new Map<string, number[]>();
  /** Every fifth zombie on a map with open graves climbs out of one partway down the road (its road position). */
  private graveP(path: number, i: number): number | null {
    const m = this.mz?.m; if (!m?.def.graves || i % Math.round(1 / GRAVE_SHARE) !== 0) return null;
    const key = `${m.def.id}:${path}`; let ps = this.graveCache.get(key);
    if (!ps) {
      const r = m.roads[path]; ps = [];
      for (const [gx, gy] of m.def.graves) { let bd = Infinity, bp = 0; r.pts.forEach(([x, y], j) => { const dd = Math.hypot(x - gx, y - gy); if (dd < bd) { bd = dd; bp = r.cum[j] / r.len; } }); if (bd < 300 && bp > 0.05 && bp < 0.85) ps.push(bp); }
      this.graveCache.set(key, ps);
    }
    return ps.length ? ps[Math.floor(Math.random() * ps.length)] : null;
  }
  /** Can't fire right now: standing in a flood, or stunned by lightning. */
  private benched(u: Placed) { if (run.soaked(u)) return true; const t = this.zapped.get(u.id); return t !== undefined && (run.s?.clock ?? 0) < t; }
  private mapFeatures(g: Phaser.GameObjects.Graphics, m: Maze, now: number) {
    const s = run.s!, d = m.def, k = this.mz!.k, px = this.px, clock = s.clock ?? 0, wave = this.phase === 'wave', host = !run.mirror;
    if ((s.cleared ?? []).join('.') !== this.clearedKey) { this.relayout(); return; }   // a wreck was cleared: repaint the map
    const shapeOf = (b: { c?: [number, number, number]; r?: [number, number, number, number]; poly?: Pt[] }) => {
      if (b.c) { const [x, y] = this.mzScreen(b.c[0], b.c[1]); return { circle: [x, y, b.c[2] * k] as [number, number, number] }; }
      const P: Pt[] = b.poly ?? (b.r ? [[b.r[0], b.r[1]], [b.r[0] + b.r[2], b.r[1]], [b.r[0] + b.r[2], b.r[1] + b.r[3]], [b.r[0], b.r[1] + b.r[3]]] : []);
      return { pts: P.map(([x, y]) => { const [a, c] = this.mzScreen(x, y); return { x: a, y: c }; }) };
    };
    // wrecks you can pay to clear: a price tag on each
    const tags = d.clear ? clearList(m).map((b, i) => ({ b, i })).filter(({ i }) => !s.cleared?.includes(i)) : [];
    while (this.clearTags.length < tags.length) this.clearTags.push(this.add.text(0, 0, '', { fontFamily: 'Inter, system-ui, sans-serif', fontStyle: '800', color: '#ffe9a8', backgroundColor: 'rgba(20,16,10,.72)', padding: { x: 5, y: 2 } }).setOrigin(0.5).setDepth(8590));
    this.clearTags.forEach((t, j) => {
      const tg = tags[j]; if (!tg) { t.setVisible(false); return; }
      const [x, y] = shapeMid(tg.b), [sx, sy] = this.mzScreen(x, y);
      t.setVisible(true).setText(`🧹 $${run.clearCost(tg.i).toLocaleString()}`).setFontSize(Math.round(11 * px)).setPosition(sx, sy).setAlpha(wave ? 0.55 : 1);
    });
    // fog banks: drifting mist over the stretch that hides zombies
    if (d.fog) for (const b of d.fog) {
      const [x, y, r] = shapeMid(b);
      for (let i = 0; i < 4; i++) {
        const t = now / 9000 + i * 1.7, [sx, sy] = this.mzScreen(x + Math.cos(t) * r * 0.35, y + Math.sin(t * 1.3) * r * 0.25);
        g.fillStyle(0xe8eef2, 0.1).fillEllipse(sx, sy, r * k * (1.1 - i * 0.15), r * k * (0.7 - i * 0.08));
      }
    }
    // flood meadows under water on a flood wave
    if (d.flood && flooded(m, s.wave)) for (const b of d.flood.at) {
      const sh = shapeOf(b), wob = Math.sin(now / 700) * 0.05;
      g.fillStyle(0x3d86c8, 0.62 + wob);
      if (sh.circle) g.fillCircle(...sh.circle); else g.fillPoints(sh.pts!, true);
      const [x, y, r] = shapeMid(b), [sx, sy] = this.mzScreen(x, y);
      for (let i = 0; i < 3; i++) { const t = (now / 1600 + i / 3) % 1; g.lineStyle(1.5 * px, 0xcfe8ff, 0.5 * (1 - t)).strokeEllipse(sx, sy, r * k * t * 1.2, r * k * t * 0.6); }
    }
    // soldiers that can't fire: a blue drop (flooded) or a yellow spark (lightning)
    for (const u of s.soldiers) {
      if (!isSpot(u.slot) || !this.benched(u)) continue;
      const [x, y] = this.slotFeet(u.slot), wet = run.soaked(u), yy = y - 46 * px;
      g.fillStyle(0x000000, 0.45).fillCircle(x, yy, 8 * px);
      g.fillStyle(wet ? 0x5ab0ff : 0xffe14a, 1).fillCircle(x, yy, 6 * px);
      if (!wet && Math.random() < 0.3) this.part('spark', x + (Math.random() - 0.5) * 16 * px, y - 20 * px, { vx: 0, vy: -30 * px, life: 0.25, s0: 0.35, s1: 0.1 });
    }
    // searchlights: beams sweep round from the guard towers; a zombie in one is seen and takes more damage
    if (d.search) d.search.forEach(([tx, ty], i) => {
      const a = (wave ? clock : now / 1000) * SEARCH_SPIN * (i % 2 ? -1 : 1) + i * 2.1;
      const L = SEARCH_LEN, p1: Pt = [tx + Math.cos(a - SEARCH_HALF) * L, ty + Math.sin(a - SEARCH_HALF) * L], p2: Pt = [tx + Math.cos(a + SEARCH_HALF) * L, ty + Math.sin(a + SEARCH_HALF) * L];
      const [ax, ay] = this.mzScreen(tx, ty), [bx, by] = this.mzScreen(p1[0], p1[1]), [cx, cy] = this.mzScreen(p2[0], p2[1]);
      g.fillStyle(0xfff3b0, 0.13).fillTriangle(ax, ay, bx, by, cx, cy);
      g.fillStyle(0xfff3b0, 0.1).fillTriangle(ax, ay, (ax * 2 + bx + cx) / 4, (ay * 2 + by + cy) / 4, (bx + cx) / 2, (by + cy) / 2);
      g.fillStyle(0xfff8d0, 0.9).fillCircle(ax, ay, 5 * px);
      if (!wave || !host) return;
      for (const z of this.zombies) {
        if (!z.alive || z.p <= 0 || z.p >= 1 || z.tun) continue;
        const [zx, zy] = roadPoint(m, z.path ?? 0, z.p, z.l), dx = zx - tx, dy = zy - ty;
        if (Math.hypot(dx, dy) > L) continue;
        let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) < SEARCH_HALF) z.litT = Math.max(z.litT ?? 0, 0.25);
      }
    });
    // lightning: a strike lands on a scorch spot every few seconds of a wave; the spot crackles first
    const st = d.storm;
    if (st && st.spots.length) {
      const pass = Math.floor(clock / STORM_EVERY), ph = clock % STORM_EVERY, spot = (n: number) => st.spots[(n * 7 + 3) % st.spots.length];
      if (wave && pass >= 1 && ph > STORM_EVERY - 1.4) {
        const [x, y] = spot(pass + 1), [sx, sy] = this.mzScreen(x, y), pulse = 0.5 + 0.5 * Math.sin(now / 60);
        g.lineStyle(2 * px, 0xfff27a, 0.4 + 0.4 * pulse).strokeCircle(sx, sy, STORM_R * k);
        g.fillStyle(0xfff27a, 0.08 + 0.1 * pulse).fillCircle(sx, sy, STORM_R * k);
      }
      for (const [rx, ry] of st.rods) { const [sx, sy] = this.mzScreen(rx, ry); g.lineStyle(1.2 * px, 0x9ad8ff, 0.25).strokeCircle(sx, sy, ROD_R * k); }
      if (wave && pass >= 2 && pass !== this.stormPass) {
        this.stormPass = pass;
        const [x, y] = spot(pass), [sx, sy] = this.mzScreen(x, y);
        this.bolt = { x: sx, y: sy, until: now + 260 };
        sfx.thunder(); this.light(sx, sy, 90, 0xfff8c0, 1, 0.35);
        for (let i = 0; i < 14; i++) { const an = Math.random() * Math.PI * 2; this.part('spark', sx, sy, { vx: Math.cos(an) * 120 * px, vy: Math.sin(an) * 90 * px, life: 0.45, s0: 0.5, s1: 0.1, damp: 2 }); }
        if (host) {
          for (const z of this.zombies) {
            if (!z.alive || z.p <= 0 || z.p >= 1 || z.tun || z.under || z.boss) continue;
            const [zx, zy] = roadPoint(m, z.path ?? 0, z.p, z.l);
            if (Math.hypot(zx - x, zy - y) <= STORM_R) this.tdHit(z, z.big ? (z.hpMax ?? 1) * STORM_BIG : STORM_DMG, null, false, undefined, true, 'pct');
          }
          for (const u of s.soldiers) {
            if (!isSpot(u.slot) || FLYERS[u.cls]) continue;
            const [ux, uy] = slotSpot(u.slot);
            if (Math.hypot(ux - x, uy - y) > STORM_STUN_R || st.rods.some(([rx, ry]) => Math.hypot(ux - rx, uy - ry) <= ROD_R)) continue;
            this.zapped.set(u.id, clock + STORM_STUN);
          }
        }
      }
      if (this.bolt && now < this.bolt.until) {   // a jagged bolt from the top of the screen
        const { x, y } = this.bolt;
        g.lineStyle(4 * px, 0xfffbe0, 0.9).beginPath(); g.moveTo(x + (Math.random() - 0.5) * 60 * px, 0);
        for (let i = 1; i <= 7; i++) g.lineTo(x + (Math.random() - 0.5) * 40 * px * (1 - i / 7), (y * i) / 7);
        g.strokePath();
        g.fillStyle(0xffffff, 0.18).fillRect(0, 0, this.W, this.H);
      }
    }
    if (!wave) { this.zapped.clear(); this.stormPass = Math.floor(clock / STORM_EVERY); }
  }
  private tdMapFx() {
    const mz = this.mz, d = mz?.m.def;
    if (!this.mapG) this.mapG = this.add.graphics().setDepth(4);
    const g = this.mapG; g.clear();
    if (!mz || !d || !run.s) { this.trainS?.setVisible(false); return; }
    const px = this.px, k = mz.k, now = this.time.now;
    this.mapFeatures(g, mz.m, now);
    // a drawbridge that is up: open water where its deck was, and a striped barrier on each bank
    if (d.gates && d.routes) {
      const open = openRoads(mz.m, run.s.wave);
      for (const gt of d.gates) {
        if (open.includes(gt.path)) continue;
        const r = mz.m.roads[gt.path]; if (!r) continue;
        const at = mz.rot && d.artWide && gt.atWide ? gt.atWide : gt.at;
        let bi = 0, bd = Infinity; r.pts.forEach(([x, y], i) => { const dd = Math.hypot(x - at[0], y - at[1]); if (dd < bd) { bd = dd; bi = i; } });
        const a = along(r, r.cum[bi] / r.len), [cx, cy] = this.mzScreen(a.x, a.y);
        const [ux, uy] = this.mzScreen(a.x + a.dx, a.y + a.dy), dxs = ux - cx, dys = uy - cy, ln = Math.hypot(dxs, dys) || 1, fx = dxs / ln, fy = dys / ln, nx = -fy, ny = fx;
        const half = 52 * k, wide = ROAD_HW * 1.5 * k;
        g.fillStyle(0x2f6fb4, 0.92).fillPoints([{ x: cx - fx * half - nx * wide, y: cy - fy * half - ny * wide }, { x: cx + fx * half - nx * wide, y: cy + fy * half - ny * wide }, { x: cx + fx * half + nx * wide, y: cy + fy * half + ny * wide }, { x: cx - fx * half + nx * wide, y: cy - fy * half + ny * wide }], true);
        g.lineStyle(2 * px, 0x9ad0ff, 0.5).lineBetween(cx - fx * half * 0.6 - nx * wide * 0.3, cy - fy * half * 0.6 - ny * wide * 0.3, cx - fx * half * 0.2 - nx * wide * 0.3, cy - fy * half * 0.2 - ny * wide * 0.3);
        for (const s of [-1, 1]) {   // barriers on both banks, red and white, a lamp blinking on each
          const bx = cx + fx * (half + 14 * k) * s, by = cy + fy * (half + 14 * k) * s;
          for (let j = -4; j < 4; j++) { const x0 = bx + nx * wide * j / 4, y0 = by + ny * wide * j / 4; g.lineStyle(5 * k, j % 2 ? 0xffffff : 0xe23a2a, 1).lineBetween(x0, y0, x0 + nx * wide / 4, y0 + ny * wide / 4); }
          const on = Math.floor(now / 400) % 2 === (s > 0 ? 0 : 1), lx = bx + nx * wide * 1.1, ly = by + ny * wide * 1.1;
          g.fillStyle(0x000000, 0.5).fillCircle(lx, ly, 6 * k);
          g.fillStyle(on ? 0xff3020 : 0x5a1010, 1).fillCircle(lx, ly, 4.5 * k);
          if (on) g.fillStyle(0xff4020, 0.25).fillCircle(lx, ly, 12 * k);
        }
      }
    }
    // the train: lights flash and the bell rings for a few seconds, then it runs the line and flattens what's on the crossings
    const T = d.train, tr = this.trainAt();
    if (!T) { this.trainS?.setVisible(false); return; }
    const [[ax, ay], [bx, by]] = T.line, L = Math.hypot(bx - ax, by - ay), lx = (bx - ax) / L, ly = (by - ay) / L;
    const flash = Math.floor(now / 330) % 2;
    for (const [cx0, cy0] of this.crossings(mz.m)) for (const s of [-1, 1]) {
      const [sx, sy] = this.mzScreen(cx0 + lx * 58 * s - ly * 40 * s, cy0 + ly * 58 * s + lx * 40 * s), on = !!tr && (flash ? s > 0 : s < 0);
      g.fillStyle(0x1a1a1a, 1).fillCircle(sx, sy, 6.5 * k); g.fillStyle(on ? 0xff2a1a : 0x4a1410, 1).fillCircle(sx, sy, 4.6 * k);
      if (on) g.fillStyle(0xff3a20, 0.3).fillCircle(sx, sy, 16 * k);
    }
    if (tr?.warn && Math.floor(now / 600) !== this.trainBellAt) { this.trainBellAt = Math.floor(now / 600); sfx.trainBell(); }
    const ta = tr && !tr.warn ? this.artTex('maps/train', TRAIN_H * k * 1.4) : null;
    if (!tr || tr.warn || !ta) { this.trainS?.setVisible(false); return; }
    if (this.trainPass !== tr.pass) { this.trainPass = tr.pass; sfx.trainHorn(); }
    const [hx, hy] = this.mzScreen(ax + lx * tr.head, ay + ly * tr.head), [tx, ty] = this.mzScreen(ax + lx * (tr.head - tr.len), ay + ly * (tr.head - tr.len));
    if (!this.trainS) this.trainS = this.add.image(0, 0, ta.key).setDepth(8400);
    this.trainS.setTexture(ta.key).setVisible(true).setOrigin(ta.m[4], ta.m[3]).setPosition(hx, hy + 10 * k).setRotation(Math.atan2(hy - ty, hx - tx)).setScale(Math.hypot(hx - tx, hy - ty) / ta.w);
    if (run.mirror) return;   // guests see it; the host does the flattening
    for (const z of this.zombies) {
      if (!z.alive || z.p <= 0 || z.p >= 1 || z.tun || z.under || z.boss || z.trainHit === tr.pass) continue;
      const [zx, zy] = roadPoint(mz.m, z.path ?? 0, z.p, z.l), u = (zx - ax) * lx + (zy - ay) * ly, off = Math.abs(-(zx - ax) * ly + (zy - ay) * lx);
      if (off > 52 || u > tr.head || u < tr.head - tr.len) continue;
      z.trainHit = tr.pass;
      const [sx, sy] = this.zScreen(z); this.burst(sx, sy, 0x8a1010, 10);
      this.tdHit(z, z.big ? (z.hpMax ?? 1) * TRAIN_BIG : TRAIN_DMG, null, false, undefined, true, 'pct');
    }
  }
  private zoneId = 1;
  /** UI: the soldier whose aim is being picked (its reach is drawn), or -1. */
  tdAiming = -1;
  /** Where soldier u's aimed move lands: the spot the player picked, or the road nearest to it. */
  tdAimSpot(u: Placed, st: Stats): { path: number; p: number; l: number } {
    if (u.aim && this.tdAimOk(u, st, u.aim)) return u.aim;
    if (this.mz && isSpot(u.slot)) { const [x, y] = slotSpot(u.slot), n = nearest(this.mz.m, x, y); return { path: n.path, p: n.p, l: 0 }; }
    if (u.slot >= TOWER_SLOT) { const g = run.gadgets.find((x) => x.id === towerOf(u.slot)); return { path: g?.path ?? 0, p: g?.p ?? 0.5, l: 0 }; }
    return { path: 0, p: Math.max(0.05, 1 - st.range * 0.6), l: 0 };
  }
  /** How far soldier u can aim, in map units (Infinity: anywhere). */
  private aimReach(st: Stats) { return st.range >= 0.9 ? Infinity : Math.max(st.range * AIM_REACH, MIN_AIM) * RANGE_UNITS; }
  /** Can soldier u aim at road spot r? Maze maps: within reach of where it stands. Rooftop: anywhere on the street. */
  tdAimOk(u: Placed, st: Stats, r: { path?: number; p: number; l: number }) {
    if (!(r.p > 0.01 && r.p < 0.99)) return false;
    if (!this.mz || !isSpot(u.slot)) return true;
    const [sx, sy] = slotSpot(u.slot), [x, y] = roadPoint(this.mz.m, r.path ?? 0, r.p, r.l);
    return Math.hypot(x - sx, y - sy) <= this.aimReach(st);
  }
  /** A zone's radius on screen. */
  private zoneR(zn: { def: ZoneDef; path: number; p: number; l: number }) {
    if (this.mz) return zn.def.r * DIST_UNITS * this.mz.k;
    const [a] = this.toScreen(zn.p, 0, zn.path), [b] = this.toScreen(Math.min(1, zn.p + zn.def.r), 0, zn.path);
    return Math.max(8 * this.px, Math.abs(b - a));
  }
  /** An aimed move on its timer: throw the thing at the spot (only while there's something to fight). */
  private tdZoneAimed(u: Placed, st: Stats, s: Shooter, dt: number) {
    const def = st.zone!;
    s.zoneT = (s.zoneT ?? 1.2) - dt;
    if (s.zoneT > 0 || !this.zombies.some((z) => z.alive && z.wave && z.p < 1)) return;
    s.zoneT = def.every;
    const base = this.tdAimSpot(u, st), mine = def.kind === 'mine' || def.kind === 'trap';
    // traps and mines are scattered a little around the spot, so several can be out at once
    const at = mine ? { path: base.path, p: Math.max(0.02, Math.min(0.98, base.p + (Math.random() - 0.5) * 0.05 * this.pU(base.path))), l: Math.max(-0.9, Math.min(0.9, base.l + (Math.random() - 0.5) * 1.4)) } : base;
    const [tx, ty] = this.toScreen(at.p, at.l, at.path), px = this.px, [mx, my] = [s.gun.x, s.gun.y];
    const face = tx < s.body.x ? -1 : 1; s.face = face; s.aim = Math.atan2(ty - my, tx - mx); s.idle = 0; s.recoil = 3;
    const land = () => this.tdDrop(u.id, def, at);
    if (def.kind === 'water') { land(); return; }   // the pipe bursts where it's aimed: nothing is thrown
    if (def.kind === 'shock') {   // an arc straight to the spot
      this.tracer(mx, my, tx, ty, 2.4, 0x8a7aff, 0.16); this.tracer(mx, my, tx, ty, 1, 0xffffff, 0.16); land(); return;
    }
    const key = def.kind === 'gas' || def.kind === 'bomb' ? 'shell' : 'grenade';
    const img = this.take(key).setScale(this.S * (key === 'shell' ? 1.6 : 1.4) * this.crowd).setDepth(8650).setAlpha(1).setBlendMode(Phaser.BlendModes.NORMAL);
    const tint = def.kind === 'fire' ? 0xff8a3a : def.kind === 'frost' ? 0x9fe4ff : def.kind === 'gas' ? 0x9aff6a : 0xffffff; img.setTint(tint);
    // a bomb falls from the sky; everything else is lobbed in an arc
    const [x0, y0] = def.kind === 'bomb' ? [tx - 30 * px, ty - 150 * px] : [mx, my], arc = def.kind === 'bomb' ? 0 : Math.min(70, 24 + Math.hypot(tx - x0, ty - y0) / px * 0.25) * px;
    img.setPosition(x0, y0);
    if (def.kind !== 'bomb') sfx.shot('grenade');
    this.tweens.add({ targets: img, x: tx, duration: def.kind === 'bomb' ? 420 : 520,
      onUpdate: (tw) => { img.y = y0 + (ty - y0) * tw.progress - Math.sin(tw.progress * Math.PI) * arc; img.setRotation(def.kind === 'bomb' ? 1.2 : tw.progress * 7);
        if (def.kind === 'fire' && Math.random() < 0.6) this.part('fire', img.x, img.y, { life: 0.3, s0: (3 * px) / 48, s1: (7 * px) / 48, rise: -8 * px }); },
      onComplete: () => { img.clearTint(); this.give(img); land(); } });
  }
  /** Something lands on the road. Bombs go off at once; the rest stay a while. */
  private zoneGame = 0;
  private tdDrop(by: number, def: ZoneDef, at: { path: number; p: number; l: number }) {
    const px = this.px, [x, y] = this.toScreen(at.p, at.l, at.path), R = this.zoneR({ def, ...at });
    const zn: Zone = { id: this.zoneId++, by, def, path: at.path, p: at.p, l: at.l, t: def.dur, uses: def.uses ?? 0, seen: new Set(), pulse: 0, age: 0 };
    if (def.kind === 'bomb') { this.explode(x, y, Math.min(1.6, 0.6 + def.r * 8)); sfx.boom(); if (!run.mirror) for (const z of this.zoneIn(zn)) this.tdHit(z, def.dmg ?? 1, null, false, by, true, 'blast'); return; }
    if (def.kind === 'fire') { this.light(x, y, 60, 0xff8a3a, 0.8, 0.3); for (let i = 0; i < 10; i++) this.part('fire', x + (Math.random() - 0.5) * R * 1.6, y + (Math.random() - 0.5) * R, { vy: -30 * px, life: 0.5 + Math.random() * 0.3, s0: (5 * px) / 48, s1: (12 * px) / 48, rise: -10 * px }); this.stampAt('fx-scorch', x, y, R / 34, 0.6); }
    if (def.kind === 'frost') { this.light(x, y, 60, 0x9fe4ff, 0.8, 0.3); this.burst(x, y, 0xdff6ff, 12); }
    if (def.kind === 'gas') for (let i = 0; i < 8; i++) this.part('gas', x + (Math.random() - 0.5) * R, y + (Math.random() - 0.5) * R * 0.6, { vx: (Math.random() - 0.5) * 20 * px, vy: -6 * px, life: 1.6 + Math.random(), s0: R / 70, s1: R / 28, a: 0.7 });
    if (def.kind === 'shock') { this.light(x, y, 50, 0x8a7aff, 0.9, 0.25); this.spark(x, y); }
    if (def.kind === 'water') {   // one stream at a time per Handyman (a new burst replaces the old, so they never stack)
      const old = this.zones.find((o) => o.by === by && o.def.kind === 'water'); if (old) { zn.age = old.age; this.zones = this.zones.filter((o) => o !== old); }
    }
    if (def.kind === 'mine' || def.kind === 'trap') {   // only so many of one soldier's are out at a time: the oldest goes
      // Spike traps (owner 2026-12-05) stay until they are used up, wave after wave, up to TRAP_MAX per soldier (a basic
      // Bloons TD6 Spike Factory's peak: a pile every 1.75 s that lasts 50 s). Mines keep a few at a time.
      if (def.kind === 'trap') zn.t = Infinity;
      const mineOnes = this.zones.filter((o) => o.by === by && o.def.kind === def.kind);
      if (mineOnes.length >= (def.kind === 'trap' ? TRAP_MAX : 4)) this.zones = this.zones.filter((o) => o !== mineOnes[0]);
      this.burst(x, y, 0xb0a890, 4);
    }
    this.zones.push(zn);
  }
  /** The zombies standing in a zone. */
  private zoneIn(zn: Zone, k = 1) {
    return this.zombies.filter((z) => z.alive && z.wave && z.p < 1 && this.hittable(z) && this.dist(z, zn as unknown as Zombie) <= zn.def.r * k);
  }
  /** Every frame: draw what's on the road, and (host / solo) do what it does to the zombies in it. */
  private tdZones(dt: number) {
    if (!this.zoneG) this.zoneG = this.add.graphics().setDepth(3);
    const g = this.zoneG, px = this.px, now = this.time.now, R0 = Math.random;
    g.clear();
    if (!run.s || this.phase !== 'wave') { if (this.zones.length && !run.s) this.zones = []; }
    if ((run.s?.startedAt ?? 0) !== this.zoneGame) { this.zoneGame = run.s?.startedAt ?? 0; this.zones = []; }   // a new game: traps left out don't carry over
    const live = !run.mirror && dt > 0 && this.phase === 'wave';
    const keep: Zone[] = [];
    for (const zn of this.zones) {
      const d = zn.def, [x, y] = this.toScreen(zn.p, zn.l, zn.path), R = this.zoneR(zn), ry = R * 0.72;
      zn.t -= dt; zn.age += dt;
      const fade = Math.min(1, zn.t / 0.6, zn.age / 0.25);
      const inside = live || d.kind === 'fire' ? this.zoneIn(zn) : [];
      switch (d.kind) {
        case 'fire':
          g.fillStyle(0x1a0c06, 0.45 * fade).fillEllipse(x, y, R * 2, ry * 2);
          g.fillStyle(0xff5a1a, (0.3 + 0.12 * Math.sin(now / 90 + zn.id)) * fade).fillEllipse(x, y, R * 1.8, ry * 1.8);
          g.fillStyle(0xffc040, (0.26 + 0.1 * Math.sin(now / 60 + zn.id * 2)) * fade).fillEllipse(x, y, R * 1.1, ry * 1.1);
          if (R0() < dt * 26 * fade) { const a = R0() * 6.283, r = Math.sqrt(R0()); this.part('fire', x + Math.cos(a) * R * r * 0.9, y + Math.sin(a) * ry * r * 0.9, { vy: -34 * px, life: 0.45 + R0() * 0.35, s0: (6 * px) / 48, s1: (13 * px) / 48, rise: -14 * px }); }
          if (R0() < dt * 4) this.part('smoke', x + (R0() - 0.5) * R, y - 6 * px, { vy: -16 * px, life: 1 + R0(), s0: (6 * px) / 56, s1: (16 * px) / 56, rise: -12 * px, v: 2, a: 0.4 });
          if (R0() < dt * 6) this.light(x, y, R / px * 1.6, 0xff8a3a, 0.35, 0.12);
          if (live) for (const z of inside) { this.tdHit(z, (d.dps ?? 1) * dt, null, false, zn.by, false, 'fire'); if (!(z.kind && ztype(z.kind).immune)) { z.burn = Math.max(z.burn, 1.2); const bd = (d.dps ?? 1) * 0.5; if (bd >= (z.burnDps ?? 0)) { z.burnDps = bd; z.burnBy = zn.by; } } }
          break;
        case 'frost':
          g.fillStyle(0xbfeaff, 0.34 * fade).fillEllipse(x, y, R * 2, ry * 2);
          g.fillStyle(0xffffff, 0.3 * fade).fillEllipse(x - R * 0.15, y - ry * 0.2, R * 1.1, ry * 0.9);
          g.lineStyle(1.2 * px, 0xffffff, 0.8 * fade).strokeEllipse(x, y, R * 2, ry * 2);
          for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + zn.id, r = 0.55 + 0.25 * Math.sin(zn.id * 3 + i); g.lineStyle(px, 0xffffff, 0.7 * fade).lineBetween(x + Math.cos(a) * R * r - 2 * px, y + Math.sin(a) * ry * r, x + Math.cos(a) * R * r + 2 * px, y + Math.sin(a) * ry * r).lineBetween(x + Math.cos(a) * R * r, y + Math.sin(a) * ry * r - 2 * px, x + Math.cos(a) * R * r, y + Math.sin(a) * ry * r + 2 * px); }
          if (live) for (const z of inside) {
            if (this.noSlow(z)) continue;
            z.slow = Math.max(z.slow, z.boss ? (d.slow ?? 0.5) * 0.5 : d.slow ?? 0.5); z.slowT = Math.max(z.slowT ?? 0, 0.3);
            if (!zn.seen.has(z)) { zn.seen.add(z); if (d.stun && R0() < d.stun * (z.boss ? 0.25 : z.big ? 0.5 : 1)) { z.stun = Math.max(z.stun ?? 0, z.boss ? 0.4 : 1.2); const [zx, zy] = this.zombieCenter(z); this.burst(zx, zy, 0xdff6ff, 6); } }
          }
          break;
        case 'gas':
          g.fillStyle(0x6ad040, 0.2 * fade).fillEllipse(x, y, R * 2, ry * 2);
          if (R0() < dt * 9 * fade) this.part('gas', x + (R0() - 0.5) * R * 1.5, y + (R0() - 0.5) * ry * 1.4, { vx: (R0() - 0.5) * 12 * px, vy: -8 * px, life: 1.4 + R0(), s0: R / 80, s1: R / 30, a: 0.55 });
          if (live) for (const z of inside) {
            if (z.kind && ztype(z.kind).immune) continue;
            this.tdHit(z, (d.dps ?? 1) * dt, null, false, zn.by, false, 'pct');
            if (!this.noSlow(z)) { z.slow = Math.max(z.slow, z.boss ? (d.slow ?? 0.3) * 0.5 : d.slow ?? 0.3); z.slowT = Math.max(z.slowT ?? 0, 0.3); }
          }
          break;
        case 'shock': {
          g.fillStyle(0x6a5aff, (0.16 + 0.06 * Math.sin(now / 70)) * fade).fillEllipse(x, y, R * 2, ry * 2);
          g.lineStyle(1.2 * px, 0xc8c0ff, 0.7 * fade).strokeEllipse(x, y, R * 2, ry * 2);
          for (let k = 0; k < 3; k++) {   // little arcs crawling over the ground
            const a = R0() * 6.283, b = a + 1.5 + R0() * 2; let lx = x + Math.cos(a) * R * 0.85, ly = y + Math.sin(a) * ry * 0.85; const ex = x + Math.cos(b) * R * 0.85, ey = y + Math.sin(b) * ry * 0.85;
            g.lineStyle(px, 0xe8e4ff, 0.85 * fade).beginPath().moveTo(lx, ly);
            for (let i = 1; i <= 4; i++) { lx = lx + (ex - lx) / (5 - i) + (R0() - 0.5) * 5 * px; ly = ly + (ey - ly) / (5 - i) + (R0() - 0.5) * 5 * px; g.lineTo(lx, ly); }
            g.strokePath();
          }
          zn.pulse -= dt;
          const zap = zn.pulse <= 0; if (zap) zn.pulse = 0.8;
          if (live) for (const z of inside) {
            this.tdHit(z, (d.dps ?? 1) * dt, null, false, zn.by, false, 'pct');
            if (zap && d.stun && !this.noSlow(z) && R0() < d.stun * (z.boss ? 0.25 : z.big ? 0.5 : 1)) { z.stun = Math.max(z.stun ?? 0, z.boss ? 0.25 : 0.6); const [zx, zy] = this.zombieCenter(z); this.spark(zx, zy); }
          }
          break;
        }
        case 'water': {   // the Handyman's burst pipe (owner 2026-12-07): a stream from beside the road; from Frozen Spray on it ices the road
          const icy = (d.slow ?? 0) > 0;
          // the pipe stands just off the road: step sideways from the road's direction at the spot
          const [ax, ay] = this.toScreen(Math.max(0, zn.p - 0.01), zn.l, zn.path), [bx, by] = this.toScreen(Math.min(1, zn.p + 0.01), zn.l, zn.path);
          const tl = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / tl, ny = (bx - ax) / tl, off = R * 1.25 + 6 * px;
          const flip = ny < 0 ? -1 : 1, px0 = x + nx * off * flip, py0 = y + ny * off * flip * 0.72 + 4 * px;
          if (icy) {   // sheet ice: pale blue, a white glare and frost crosses
            g.fillStyle(0x8fd8ff, 0.5 * fade).fillEllipse(x, y, R * 2, ry * 2);
            g.fillStyle(0xe8f8ff, 0.55 * fade).fillEllipse(x - R * 0.2, y - ry * 0.2, R * 1.2, ry * 0.85);
            g.lineStyle(1.6 * px, 0xffffff, 0.9 * fade).strokeEllipse(x, y, R * 2, ry * 2);
            for (let i = 0; i < 7; i++) { const a2 = (i / 7) * 6.283 + zn.id, r = 0.5 + 0.3 * Math.sin(zn.id * 3 + i), cx2 = x + Math.cos(a2) * R * r, cy2 = y + Math.sin(a2) * ry * r; g.lineStyle(px, 0xffffff, 0.85 * fade).lineBetween(cx2 - 2.5 * px, cy2, cx2 + 2.5 * px, cy2).lineBetween(cx2, cy2 - 2.5 * px, cx2, cy2 + 2.5 * px); }
          } else {   // a spreading puddle with ripples
            g.fillStyle(0x1f6fd0, 0.5 * fade).fillEllipse(x, y, R * 2, ry * 2);
            g.fillStyle(0x5ab0ff, 0.35 * fade).fillEllipse(x, y, R * 1.3, ry * 1.3);
            for (let i = 0; i < 2; i++) { const q = ((now / 900 + i / 2 + zn.id * 0.13) % 1); g.lineStyle(1.4 * px, 0xcfeaff, 0.7 * (1 - q) * fade).strokeEllipse(x, y, R * 2 * q, ry * 2 * q); }
          }
          // the pipe: a stub out of the ground with a crack, and the stream arcing onto the road
          const pk = this.crowd, pw = 5 * px * pk, ph = 12 * px * pk;
          g.fillStyle(0x2a2f36, 0.5).fillEllipse(px0, py0 + 1 * px, pw * 2.4, pw * 1);
          g.fillStyle(0x5d6672, 1).fillRect(px0 - pw / 2, py0 - ph, pw, ph);
          g.fillStyle(0x8e98a6, 1).fillRect(px0 - pw * 0.75, py0 - ph - 2.5 * px * pk, pw * 1.5, 3.5 * px * pk);
          g.lineStyle(1.2 * px, 0x1a1d22, 1).strokeRect(px0 - pw / 2, py0 - ph, pw, ph);
          const col = icy ? 0xe6f8ff : 0x6ec0ff, sx = px0, sy = py0 - ph - 2 * px * pk;
          for (let k = 0; k < 3; k++) {
            const w = Math.sin(now / 90 + k * 2) * 3 * px, mx2 = (sx + x) / 2 + w, my2 = Math.min(sy, y) - 22 * px * pk - k * 3 * px;
            g.lineStyle((k ? 2.2 - k * 0.6 : 5) * px * pk, k ? 0xffffff : col, (k ? 0.6 : 0.85) * fade).beginPath().moveTo(sx, sy);
            for (let i = 1; i <= 8; i++) { const q = i / 8, a = 1 - q; g.lineTo(a * a * sx + 2 * a * q * mx2 + q * q * (x + w), a * a * sy + 2 * a * q * my2 + q * q * y); }
            g.strokePath();
          }
          if (R0() < dt * 16 * fade) this.part('spark', x + (R0() - 0.5) * R, y + (R0() - 0.5) * ry, { vx: (R0() - 0.5) * 60 * px, vy: -40 * px, vz: 40 * px, life: 0.35, tint: col });
          if (live) for (const z of inside) {
            if ((z.path ?? 0) !== zn.path) continue;
            const pushOk = !z.boss && !z.big && !(z.kind && ztype(z.kind).immune);
            if (pushOk && d.push) {   // shoved back at `push` times its own walk, up to pushMax of the road (a stronger pipe tops it up)
              const cap = (d.pushMax ?? 0.05) * this.pU(zn.path);
              if ((z.pushCap ?? 0) < cap) { z.pushLeft = (z.pushLeft ?? 0) + cap - (z.pushCap ?? 0); z.pushCap = cap; }
              const mv = Math.min(z.pushLeft ?? 0, d.push * z.speed * this.pK(zn.path) * dt);
              if (mv > 0) { z.p = Math.max(0, z.p - mv); z.pushLeft = (z.pushLeft ?? 0) - mv; }
            }
            if (icy && !this.noSlow(z)) {
              z.slow = Math.max(z.slow, z.boss ? (d.slow ?? 0) * 0.5 : d.slow ?? 0); z.slowT = Math.max(z.slowT ?? 0, 0.3);
              if (!zn.seen.has(z)) { zn.seen.add(z); if (d.stun && R0() < d.stun * (z.boss ? 0.25 : z.big ? 0.5 : 1)) { z.stun = Math.max(z.stun ?? 0, z.boss ? 0.4 : 1.2); const [zx, zy] = this.zombieCenter(z); this.burst(zx, zy, 0xdff6ff, 6); } }
            }
          }
          break;
        }
        case 'shredder': {   // a pit of spinning blades: it drags zombies toward it and grinds what's on top of it
          const spin = now / 60 + zn.id;
          g.fillStyle(0x15151a, 0.9 * fade).fillEllipse(x, y, R * 2, ry * 2);
          g.lineStyle(1.4 * px, 0xff8a3c, 0.8 * fade).strokeEllipse(x, y, R * 2, ry * 2);
          for (let i = 0; i < 6; i++) { const a = spin + (i / 6) * 6.283; g.fillStyle(i % 2 ? 0xc0c6ce : 0x8a9098, fade).fillTriangle(x, y, x + Math.cos(a) * R * 0.92, y + Math.sin(a) * ry * 0.92, x + Math.cos(a + 0.5) * R * 0.8, y + Math.sin(a + 0.5) * ry * 0.8); }
          g.fillStyle(0x3a3e47, fade).fillCircle(x, y, Math.max(2 * px, R * 0.16));
          if (R0() < dt * 14 * fade) this.part('spark', x + (R0() - 0.5) * R, y + (R0() - 0.5) * ry, { vx: (R0() - 0.5) * 160 * px, vy: (R0() - 0.5) * 90 * px, vz: 60 * px, life: 0.3 });
          if (live) {
            const pull = 0.035 * this.pU(zn.path) * dt;
            for (const z of this.zoneIn(zn, 2.6)) { if (z.boss || z.big || (z.kind && ztype(z.kind).immune) || (z.path ?? 0) !== zn.path) continue; const d = zn.p - z.p; z.p += Math.sign(d) * Math.min(Math.abs(d), pull + (d < 0 ? z.speed * this.pK(zn.path) * dt : 0)); }
            for (const z of inside) { this.tdHit(z, (d.dps ?? 1) * dt, null, false, zn.by, false, 'pct'); if (R0() < dt * 5) { const [zx, zy] = this.zombieCenter(z); this.bloodSpray(zx, zy + 8 * px, 3); } }
          }
          break;
        }
        case 'trap': {
          const r = Math.max(4 * px, R * 0.7);
          g.fillStyle(0x2a2a2e, 0.85).fillEllipse(x, y, r * 2, r * 1.5);
          g.fillStyle(0xd8dce4, 1); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, sx = x + Math.cos(a) * r * 0.62, sy = y + Math.sin(a) * r * 0.45; g.fillTriangle(sx - 1.2 * px, sy, sx + 1.2 * px, sy, sx, sy - 3.4 * px); }
          g.fillTriangle(x - 1.4 * px, y, x + 1.4 * px, y, x, y - 4 * px);
          if (live) for (const z of inside) {
            if (zn.seen.has(z) || zn.uses <= 0) continue;
            zn.seen.add(z); zn.uses -= z.boss || z.big ? 2 : 1;
            this.tdHit(z, d.dmg ?? 1, null, false, zn.by, true, 'pct');
            if (z.alive && !z.boss && !z.big && !(z.kind && ztype(z.kind).immune)) z.stun = Math.max(z.stun ?? 0, d.stun ?? 1);
            const [zx, zy] = this.zombieCenter(z); this.hitFx(zx, zy + 8 * px, true);
          }
          if (zn.uses <= 0) zn.t = Math.min(zn.t, 0);
          break;
        }
        case 'mine': {
          const r = Math.max(3.4 * px, 4.5 * px * this.crowd);
          g.fillStyle(0x15151a, 0.5).fillEllipse(x + px, y + px, r * 2.2, r * 1.4);
          g.fillStyle(0x4a5232, 1).fillEllipse(x, y, r * 2, r * 1.5); g.lineStyle(px * 0.8, 0x2a2e1c, 1).strokeEllipse(x, y, r * 2, r * 1.5);
          g.fillStyle(Math.floor(now / 350 + zn.id) % 2 ? 0xff3a2a : 0x6a1410, 1).fillCircle(x, y - px * 0.6, r * 0.34);
          if (live && zn.age > 0.4 && this.zoneIn(zn, 0.35).length) {
            this.explode(x, y, Math.min(1.5, 0.6 + d.r * 7)); sfx.boom();
            for (const z of inside) this.tdHit(z, d.dmg ?? 1, null, false, zn.by, true, 'blast');
            zn.t = 0;
          }
          break;
        }
      }
      if (zn.t > 0) keep.push(zn);
    }
    this.zones = keep;
    // the selected soldier's aim: a crosshair on its spot, and (while picking) how far it can reach
    const u = this.tdSel >= 0 ? run.soldierAt(this.tdSel) : undefined;
    if (u && !u.hero) {
      const st = run.stats(u);
      const flies = false;
      if (st.zone?.aimed || flies) {
        const at = this.tdAimSpot(u, st), [ax, ay] = this.toScreen(at.p, at.l, at.path), [fx, fy] = this.slotFeet(u.slot), R = st.zone?.aimed ? this.zoneR({ def: st.zone, ...at }) : 14 * px;
        const pick = this.tdAiming === u.id, col = pick ? 0xffd34d : 0xffffff;
        g.lineStyle(px, col, 0.5); for (let i = 0; i < 10; i += 2) g.lineBetween(fx + ((ax - fx) * i) / 10, fy - 10 * px + ((ay - fy + 10 * px) * i) / 10, fx + ((ax - fx) * (i + 1)) / 10, fy - 10 * px + ((ay - fy + 10 * px) * (i + 1)) / 10);
        g.lineStyle(1.4 * px, col, 0.9).strokeEllipse(ax, ay, R * 2, R * 1.44);
        g.lineBetween(ax - R * 0.5, ay, ax + R * 0.5, ay).lineBetween(ax, ay - R * 0.36, ax, ay + R * 0.36);
        if (pick && this.mz && isSpot(u.slot) && !flies) { const reach = this.aimReach(st); if (Number.isFinite(reach)) { const [sx, sy] = this.mzScreen(...slotSpot(u.slot)), rr = reach * this.mz.k, pulse = 0.5 + 0.3 * Math.sin(now / 200); g.lineStyle(1.6 * px, 0xffd34d, pulse).strokeCircle(sx, sy, rr); g.fillStyle(0xffd34d, 0.05).fillCircle(sx, sy, rr); } }
      }
    }
  }

  /** Extra effects of an ultimate form's shot, on top of the gun's own (track colour, blasts, fire, pierce lines, frost). */
  private ultShot(s: Shooter, cls: ClassId, evo: 0 | 1, hits: Zombie[], mx: number, my: number) {
    const d = M.ULTS[cls][evo], f = d.fx, col = Phaser.Display.Color.HexStringToColor(d.color).color, px = this.px;
    const pts = hits.map((z) => this.zombieCenter(z));
    const [tx, ty] = pts[0];
    if (f.rate < 1) { s.recoil = 4; this.light(mx, my, 26, col, 0.55, 0.08); }
    if (f.hit === 'pierce') { const far = pts.reduce((a, b) => (b[0] > a[0] ? b : a)); this.tracer(mx, my, far[0] + 24 * px, far[1] + (far[1] - my) * 0.1, 2.2, col, 0.12); }
    else if (f.hit === 'splash') {
      const go = () => { this.explode(tx, ty + 8 * px, cls === 'grenade' || cls === 'mortar' ? 1.25 : 0.6); if (f.burn) for (let i = 0; i < 8; i++) this.part('fire', tx + (Math.random() - 0.5) * 30 * px, ty + (Math.random() - 0.2) * 12 * px, { vy: -30 * px, life: 0.5 + Math.random() * 0.4, s0: (4 * px) / 48, s1: (9 * px) / 48, rise: -10 * px }); };
      if (cls === 'grenade' || cls === 'mortar') this.time.delayedCall(cls === 'mortar' ? 700 : 380, () => this.light(tx, ty, 50, col, 0.7, 0.2));
      else this.time.delayedCall(cls === 'drone' ? 420 : 120, go);
    } else if (f.rate > 1 && cls !== 'flamer') this.tracer(mx, my, tx, ty, 0.9, col, 0.06);
    if (cls === 'flamer' && evo === 1) this.light((mx + tx) / 2, (my + ty) / 2, 60, col, 0.5, 0.08);
    for (const [x, y] of pts) {
      if (f.burn && !f.hit) for (let i = 0; i < 2; i++) this.part('fire', x + (Math.random() - 0.5) * 8 * px, y + (Math.random() - 0.3) * 8 * px, { vy: -26 * px, life: 0.4, s0: (3 * px) / 48, s1: (7 * px) / 48, rise: -8 * px });
      if (f.slow) this.light(x, y, 12, col, 0.6, 0.18);
      if (f.knock) this.light(x, y, 10, 0xffffff, 0.4, 0.06);
    }
  }
  /** A unit type just evolved: every visible soldier of it flares up in its new colour. */
  private evolveFx(cls: ClassId) {
    const u = game.unit(cls);
    if (u.evo === undefined) return;
    const col = ULT_TINT(u), px = this.px;
    for (const [key, s] of this.shooters) {
      if (!key.startsWith(`${cls}-`)) continue;
      const x = s.body.x, y = s.body.y - 8 * px;
      this.light(x, y, 60, col, 0.9, 0.6);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; this.part('spark', x, y, { vx: Math.cos(a) * 70 * px, vy: Math.sin(a) * 50 * px, life: 0.6, s0: 0.5, s1: 0.1, damp: 2 }); }
      s.hop = 0.24;
    }
    this.cameras.main.flash(250, 255, 255, 255, false);
  }

  /** Keep a Drone Operator's drone hovering: it bobs, drifts back toward its station over the road between shots, and
   * eases toward the last target it fired at. */
  private tickDrone(s: Shooter, fx: number, fy: number, dt: number, hidden: boolean) {
    const px = this.px;
    let d = this.drones.get(s);
    const hx = fx + (34 + ((d?.seed ?? Math.random()) * 40)) * px, hy = fy - 30 * px;
    if (!d) { const img = this.add.image(hx, hy, 'drone-bot').setScale(this.S * 1.8).setDepth(8650); d = { img, x: hx, y: hy, hx, hy, tx: hx, ty: hy, aim: 0, seed: Math.random() }; this.drones.set(s, d); }
    d.hx = hx; d.hy = hy;
    if (hidden) { d.img.setVisible(false); d.x = hx; d.y = hy; return; }
    // go part of the way toward the target (they don't leave the squad's side), then ease home
    const gx = d.hx + (d.tx - d.hx) * 0.45, gy = d.hy + (d.ty - d.hy) * 0.45;
    const k = Math.min(1, dt * 3);
    d.x += (gx - d.x) * k; d.y += (gy - d.y) * k;
    d.tx += (d.hx - d.tx) * Math.min(1, dt * 0.8); d.ty += (d.hy - d.ty) * Math.min(1, dt * 0.8);
    const t = this.time.now / 1000 + d.seed * 10;
    d.img.setVisible(true).setPosition(d.x + Math.sin(t * 1.3) * 3 * px, d.y + Math.sin(t * 3.1) * 2.5 * px).setScale(this.S * 1.8 * this.crowd)
      .setRotation(Math.sin(t * 2) * 0.08).setDepth(8650);
  }

  /** A Sniper headshot: a little skull and crossbones rises off the zombie and fades away (pooled, at most a few at once). */
  private skulls = 0;
  private skullPop(x: number, y: number) {
    if (this.skulls >= 10) return;
    this.skulls++;
    const px = this.px, img = this.take('skull').setPosition(x, y).setDepth(9450).setAlpha(0).setScale(this.S * 0.6).setBlendMode(Phaser.BlendModes.NORMAL);
    if (fxLevel) {   // reduced effects: it appears where the zombie was, then disappears there (no tweens)
      img.setAlpha(1).setScale(this.S * 1.2).setAngle(0);
      this.time.delayedCall(650, () => { this.give(img); this.skulls--; });
      return;
    }
    this.tweens.add({ targets: img, scale: this.S * 1.4, alpha: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: img, y: y - 34 * px, angle: (Math.random() - 0.5) * 24, delay: 120, duration: 1100, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, delay: 750, duration: 500, onComplete: () => { this.give(img); this.skulls--; } });
  }

  // ---------- rooftop-siege effects ----------
  /** The decal layer (blood, bodies, scorch marks) at the field's size. Re-made rather than resized. */
  private newDecals() {
    if (this.decals) { this.tweens.killTweensOf(this.decals); this.decals.destroy(); }   // a running fade must not touch the old layer
    this.decals = this.add.renderTexture(0, 0, this.W, this.H).setOrigin(0, 0).setDepth(1);
    this.stamps = 0; this.stampQ.length = 0;
  }
  private part(kind: Part['kind'], x: number, y: number, o: Partial<Part> = {}) {
    if (this.fxThin()) return;
    if (kind === 'glow' && this.glows >= MAX_GLOWS * FX_GLOW[fxLevel]) return;
    if ((kind === 'fire' || kind === 'flame') && this.fires >= MAX_FIRE * FX_CAP[fxLevel]) return;
    if (fxLevel && kind !== 'glow' && kind !== 'fire' && kind !== 'flame' && Math.random() > FX_KEEP[fxLevel]) return;
    // full: background puffs (smoke, gas, debris, lights) are skipped; anything else replaces the oldest particle
    if (this.parts.length >= MAX_PARTS * FX_CAP[fxLevel]) { if (kind === 'smoke' || kind === 'gas' || kind === 'debris' || kind === 'glow') return; const old = this.parts.shift(); if (old) this.dropPart(old); }
    if (kind === 'glow') this.glows++; else if (kind === 'fire' || kind === 'flame') this.fires++;
    this.parts.push({ kind, x, y, vx: 0, vy: 0, z: 0, vz: 0, t: 0, life: 0.5, s0: 1, s1: 1, a: 1, damp: 0, rise: 0, v: 0, tint: 0xffffff, ...o });
  }
  /** A soft light that brightens everything around it for a moment (drawn over the dusk grade). */
  /** Screen shake, skipped at FPS Stability level 2 and above. */
  private shake(ms: number, amt: number, force = false) { if (TD && !force) return; if (fxLevel < 2) this.cameras.main.shake(ms, amt); }
  private light(x: number, y: number, r: number, tint: number, a = 0.8, life = 0.12) { const s = (r * this.px) / 64; this.part('glow', x, y, { s0: s, s1: s * 1.15, a, life, tint }); }
  private stampAt(key: string, x: number, y: number, scale: number, alpha = 1, angle = 0, tint = 0xffffff, flip = false) {
    if (fxLevel >= 2 && Math.random() > FX_STAMP[fxLevel]) return;
    if (this.stampQ.length < 120) this.stampQ.push([key, x, y, scale, alpha, angle, tint, flip]);
    if (++this.stamps > 2600) {   // keep the street readable: old gore fades out and the slate is wiped
      this.stamps = 0;
      const d = this.decals;
      if (d) this.tweens.add({ targets: d, alpha: 0, duration: 1400, onComplete: () => { if (d !== this.decals || !d.active) return; d.clear(); d.setAlpha(1); } });   // the layer may have been re-made (screen resized) meanwhile
    }
  }
  private bloodSpray(x: number, y: number, n: number, dir = 1) {
    const px = this.px;
    for (let i = 0; i < n; i++) this.part('blood', x, y, { vx: (Math.random() * 60 + 5) * dir * px, vy: (Math.random() - 0.5) * 40 * px, z: (4 + Math.random() * 6) * px, vz: (20 + Math.random() * 60) * px, life: 0.7, s0: 0.12 + Math.random() * 0.12 });
  }
  /** Fireball, smoke, sparks, debris, a shockwave, a scorch mark, a flash of light and a shake. */
  private explode(x: number, y: number, s = 1) {
    const px = this.px, R = Math.random;
    if (TD) {
      // tower defense (owner 2026-12-01): blasts go off all the time and on top of the zombies, so they're a quick
      // flash, a ring, a few licks of fire and sparks; no bright glow or smoke hanging over the road
      const k = Math.min(1.2, s);
      this.light(x, y, 46 * k, 0xffaa50, 0.4, 0.14);
      for (let i = 0; i < 6 * k; i++) { const a = R() * 6.283, v = (20 + R() * 55) * k * px; this.part('fire', x + (R() - 0.5) * 6 * k * px, y - R() * 4 * k * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 14 * px, life: 0.22 + R() * 0.2, s0: (5 + R() * 4) * k * px / 48, s1: (8 + R() * 6) * k * px / 48, damp: 3.6, rise: -14 * px, a: 0.7 }); }
      for (let i = 0; i < 2 * k; i++) { const a = R() * 6.283, v = (10 + R() * 25) * k * px; this.part('smoke', x + (R() - 0.5) * 8 * k * px, y - R() * 6 * k * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 8 * px, life: 0.5 + R() * 0.4, s0: (8 + R() * 5) * k * px / 56, s1: (16 + R() * 8) * k * px / 56, damp: 1.8, rise: -14 * px, v: Math.floor(R() * 3), a: 0.28 }); }
      for (let i = 0; i < 10 * k; i++) { const a = R() * 6.283, v = (80 + R() * 200) * k * px; this.part('spark', x, y - 4 * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55, vz: (30 + R() * 120) * px, life: 0.25 + R() * 0.35 }); }
      this.rings.push({ x, y, t: 0, life: 0.34, r: 40 * s * px });
      this.stampAt('fx-scorch', x, y, (0.7 * k * px) / 2, 0.6);
      return;
    }
    this.light(x, y, 110 * s, 0xffaa50, 1, 0.5);
    this.part('glow', x, y - 4 * px, { s0: 30 * s * px / 64, s1: 44 * s * px / 64, a: 1, life: 0.12, tint: 0xffffff });
    for (let i = 0; i < 22 * s; i++) { const a = R() * 6.283, v = (25 + R() * 90) * s * px; this.part('fire', x + (R() - 0.5) * 8 * s * px, y - R() * 6 * s * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 20 * px, life: 0.45 + R() * 0.5, s0: (9 + R() * 8) * s * px / 48, s1: (15 + R() * 13) * s * px / 48, damp: 3.2, rise: -18 * px }); }
    for (let i = 0; i < 14 * s; i++) { const a = R() * 6.283, v = (15 + R() * 45) * s * px; this.part('smoke', x + (R() - 0.5) * 10 * s * px, y - R() * 8 * s * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 6 * px, t: -0.05 - R() * 0.25, life: 1.4 + R() * 1.6, s0: (12 + R() * 8) * s * px / 56, s1: (30 + R() * 20) * s * px / 56, damp: 1.6, rise: -12 * px, v: Math.floor(R() * 3), a: 0.85 }); }
    for (let i = 0; i < 26 * s; i++) { const a = R() * 6.283, v = (90 + R() * 260) * s * px; this.part('spark', x, y - 4 * px, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55, vz: (30 + R() * 150) * px, life: 0.3 + R() * 0.6 }); }
    for (let i = 0; i < 6 * s; i++) { const a = R() * 6.283, v = (50 + R() * 110) * px; this.part('debris', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55, z: 2 * px, vz: (60 + R() * 150) * px, life: 0.6 + R() * 0.5, s0: px * (0.15 + R() * 0.15) }); }
    this.rings.push({ x, y, t: 0, life: 0.42, r: 46 * s * px });
    this.stampAt('fx-scorch', x, y, (0.9 * s * px) / 2, 0.85);
    this.shake(160 + 120 * s, 0.003 * s);
  }
  /** One burst of a flamethrower stream from the muzzle toward a point. */
  private flame(mx: number, my: number, tx: number, ty: number, n = 6, hue?: string) {
    const px = this.px, a = Math.atan2(ty - my, tx - mx), dist = Math.hypot(tx - mx, ty - my), v = Math.max(140, dist * 2.2);
    for (let i = 0; i < n; i++) { const aa = a + (Math.random() - 0.5) * 0.2, vv = v * (0.85 + Math.random() * 0.3); this.part('flame', mx, my, { vx: Math.cos(aa) * vv, vy: Math.sin(aa) * vv, life: 0.42 + Math.random() * 0.16, s0: (2.5 * px) / 48, s1: (17 * px) / 48, damp: 1.4, rise: -24 * px, hue }); }
    this.light((mx + tx) / 2, (my + ty) / 2, 70, HUE_LIGHT[hue ?? ''] ?? 0xff9a40, 0.45, 0.08);
  }
  private tracer(x1: number, y1: number, x2: number, y2: number, w = 1, col = 0xffd69a, life = 0.07) { if (!this.fxThin() && this.tracers.length < 160 * FX_CAP[fxLevel]) this.tracers.push({ x1, y1, x2, y2, t: 0, life, w, col }); }
  /** A bullet hit: a spark, a puff of blood (not every hit, so a machine gun doesn't flood the screen). */
  private hitFx(x: number, y: number, big = false) {
    this.spark(x, y);
    if (big || Math.random() < 0.45) this.bloodSpray(x, y, big ? 6 : 3);
    if (big || Math.random() < 0.15) this.stampAt(`fx-blood${Math.floor(Math.random() * 2)}`, x + (Math.random() - 0.5) * 8 * this.px, y + 12 * this.px, this.px / 2 * 0.7, 0.8);
  }
  private glows = 0;
  private fires = 0;
  private lo?: Phaser.GameObjects.RenderTexture;
  private loPool: Phaser.GameObjects.Image[] = [];
  private loDraw: Phaser.GameObjects.Image[] = [];
  /** Pure additive blending (ONE, ONE) for drawing into the light layer, so overlapping glows build up exactly as on screen. */
  private addBlend = -1;
  private newLo() {
    if (this.addBlend < 0 && this.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) { const gl = this.renderer.gl; this.addBlend = this.renderer.addBlendMode([gl.ONE, gl.ONE], gl.FUNC_ADD); }
    this.lo?.destroy();
    this.lo = this.add.renderTexture(0, 0, Math.ceil(this.W / LO_DIV), Math.ceil(this.H / LO_DIV)).setOrigin(0, 0).setDisplaySize(this.W, this.H).setDepth(8560).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
  }
  private dropPart(p: Part) { if (!p.img) return; if (isLo(p.kind)) { p.img.setVisible(false); this.loPool.push(p.img); } else this.give(p.img); p.img = undefined; }
  private tickParts(dt: number) {
    const keep: Part[] = [];
    let glows = 0, fires = 0;
    for (const p of this.parts) if (p.kind === 'glow') glows++; else if (p.kind === 'fire' || p.kind === 'flame') fires++;
    this.glows = glows; this.fires = fires;
    for (const p of this.parts) {
      p.t += dt;
      if (p.t < 0) { keep.push(p); continue; }
      if (p.t >= p.life) { this.dropPart(p); continue; }
      if (p.damp) { const f = Math.exp(-p.damp * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt; p.y += (p.vy + p.rise) * dt;
      if (p.kind === 'spark' || p.kind === 'blood' || p.kind === 'debris') {
        p.vz -= 520 * this.px * dt; p.z += p.vz * dt;
        if (p.z < 0) {
          p.z = 0;
          if (p.kind === 'blood') { this.stampAt(`fx-blood${Math.floor(Math.random() * 2)}`, p.x, p.y, this.px / 2 * (0.18 + Math.random() * 0.25), 0.7); this.dropPart(p); continue; }
          p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6;
        }
      }
      const f = p.t / p.life;
      if (!p.img) {
        const key = p.kind === 'fire' || p.kind === 'flame' ? 'fx-fire0' : p.kind === 'smoke' ? `fx-smoke${p.v}` : p.kind === 'gas' ? 'fx-gas' : p.kind === 'spark' ? 'fx-spark' : p.kind === 'glow' ? 'fx-glow' : 'pix';
        if (isLo(p.kind)) { const im = this.loPool.pop() ?? this.make.image({ x: 0, y: 0, key }, false); p.img = im.setTexture(key).setVisible(true).setRotation(0); }
        else p.img = this.take(key);
        p.img.setOrigin(0.5);
        const add = p.kind === 'fire' || p.kind === 'flame' || p.kind === 'spark' || p.kind === 'glow';
        p.img.setBlendMode(add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
          .setDepth(p.kind === 'smoke' || p.kind === 'gas' ? 8450 : p.kind === 'blood' || p.kind === 'debris' ? 8400 : p.kind === 'glow' ? 8550 : 8600);
        if (p.kind === 'glow') p.img.setTint(p.tint); else if (p.kind === 'blood') p.img.setTint(0x7a0a0a); else if (p.kind === 'debris') p.img.setTint(p.tint === 0xffffff ? 0x2a2622 : p.tint); else if (p.kind === 'spark' && p.tint !== 0xffffff) p.img.setTint(p.tint); else p.img.clearTint();
      }
      const img = p.img;
      const sc = p.s0 + (p.s1 - p.s0) * (p.kind === 'fire' || p.kind === 'flame' ? Math.sqrt(f) : f);
      img.setPosition(p.x, p.y - p.z);
      switch (p.kind) {
        case 'fire': case 'flame': img.setTexture(`fx-fire${p.hue ?? ''}${f < 0.12 ? 0 : f < 0.32 ? 1 : f < 0.6 ? 2 : 3}`).setScale(sc).setAlpha((p.kind === 'flame' ? 0.8 : 0.95) * (1 - f * f)); break;
        case 'smoke': case 'gas': img.setScale(sc).setAlpha(p.a * Math.min(1, f * 6) * (1 - f)); break;
        case 'spark': img.setScale(((9 * this.px) / 32) * (1 - f * 0.5), this.px / 8).setRotation(Math.atan2(p.vy - p.vz * 0.3, p.vx)).setAlpha(1 - f); break;
        case 'glow': img.setScale(sc).setAlpha(p.a * (1 - f)); break;
        case 'blood': img.setScale(this.px * 0.28 * (1 + p.s0)).setAlpha(1); break;
        case 'debris': img.setScale(p.s0 * 1.6 / 1, p.s0).setRotation(p.t * 9).setAlpha(1 - f); break;
      }
      if (p.kind === 'flame' && f > 0.9 && !p.landed) { p.landed = true; if (Math.random() < 0.25) this.part('smoke', p.x, p.y, { vx: p.vx * 0.2, vy: -8 * this.px, life: 0.9 + Math.random() * 0.6, s0: (6 * this.px) / 56, s1: (16 * this.px) / 56, damp: 1, rise: -12 * this.px, v: 2, a: 0.6 }); if (Math.random() < 0.06) this.stampAt('fx-scorch', p.x, p.y + 6 * this.px, this.px * 0.12, 0.25); }
      if (isLo(p.kind)) { if (this.addBlend >= 0) img.setBlendMode(this.addBlend); img.setPosition(img.x / LO_DIV, img.y / LO_DIV).setScale(img.scaleX / LO_DIV, img.scaleY / LO_DIV); this.loDraw.push(img); }
      keep.push(p);
    }
    this.parts = keep;
    // the half-resolution light/fire layer: black (adds nothing), plus this frame's soft effects, added over the scene
    const lo = this.lo;
    if (lo) {
      lo.setVisible(this.loDraw.length > 0);
      if (this.loDraw.length) { lo.fill(0x000000, 1); lo.beginDraw(); lo.batchDraw(this.loDraw); lo.endDraw(); }
      this.loDraw.length = 0;
    }
    // Shots are drawn on the real clock, not the game clock (owner 2026-12-05: at 2x the Rifleman's tracer was gone
    // before it was ever drawn): a tracer lasts its life in real seconds whatever the speed, and always shows for at
    // least one frame (it ages after it is drawn, below).
    const vdt = TD ? dt / Math.max(1, run.speed) : dt;
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.life);
    if (this.stampQ.length && this.decals) {
      const tex = this.decals;
      tex.beginDraw();
      for (const [key, x, y, scale, alpha, angle, tint, flip] of this.stampQ) { this.stamp.setTexture(key).setFlipX(flip).setScale(scale).setAlpha(alpha).setAngle(angle).setTint(tint).setPosition(x, y).setOrigin(0.5); tex.batchDraw(this.stamp); }
      tex.endDraw();
      this.stampQ.length = 0;
    }
    // tracers: a short bright dash flying from the muzzle to the target
    const g = this.glowG; g.clear();
    for (const t of this.tracers) {
      // a glowing streak with a white-hot core (owner 2026-12-05: thin 1 px dashes looked lacklustre next to painted soldiers)
      const f = t.t / t.life, a = Math.min(1, f * 2.2), b = Math.min(1, f * 2.2 + 0.55), W = t.w * this.px * (TD ? 1.25 * this.crowd : 0.7);
      const ax = t.x1 + (t.x2 - t.x1) * a, ay = t.y1 + (t.y2 - t.y1) * a, bx = t.x1 + (t.x2 - t.x1) * b, by = t.y1 + (t.y2 - t.y1) * b, fade = 1 - Math.max(0, f - 0.6) / 0.4;
      if (TD) g.lineStyle(W * 2.6, t.col, 0.28 * fade).lineBetween(ax, ay, bx, by);
      g.lineStyle(W, t.col, 0.95 * fade).lineBetween(ax, ay, bx, by);
      if (TD && t.w >= 1) g.lineStyle(Math.max(1, W * 0.38), 0xffffff, 0.9 * fade).lineBetween(ax + (bx - ax) * 0.35, ay + (by - ay) * 0.35, bx, by);
    }
    for (const t of this.tracers) t.t += vdt;
    this.tracers = this.tracers.filter((t) => t.t < t.life);
    for (const r of this.rings) { const f = r.t / r.life; g.lineStyle(this.px * (2.4 * (1 - f) + 0.4), 0xffe6be, 0.55 * (1 - f)).strokeEllipse(r.x, r.y, r.r * f * 2, r.r * f * 1.1); }
  }

  /** At high game speeds (4× and up) many more shots and hits happen each real second: skip a share of the purely
   * visual effects so the frame rate holds (owner 2026-12-01: wave 150+ at 16× lagged). True means: skip this one. */
  private fxThin() { return TD && run.speed > 2 && Math.random() > 2 / run.speed; }
  private sparksLive = 0;
  private spark(x: number, y: number) {
    if (this.sparksLive >= 60 * FX_CAP[fxLevel] || this.fxThin()) return;
    this.sparksLive++;
    const s = this.take('spark').setPosition(x, y).setScale(this.S * (TD ? 1.5 + Math.random() * 0.6 : 1)).setRotation(Math.random() * 6.28).setBlendMode(Phaser.BlendModes.ADD).setDepth(8700).setAlpha(1);
    this.tweens.add({ targets: s, alpha: 0, scale: s.scale * 1.3, duration: TD ? 120 : 90, onComplete: () => { this.sparksLive--; this.give(s); } });
  }
  private burst(x: number, y: number, color: number, n: number) { if (this.fxThin()) return; n = Math.round(n * FX_KEEP[fxLevel]); if (n < 1) return; this.gibs.setParticleTint(color); this.gibs.explode(n, x, y); }
  private take(key: string) {
    const pool = this.pools.get(key) ?? [];
    this.pools.set(key, pool);
    const img = pool.pop() ?? this.add.image(0, 0, key);
    this.tweens.killTweensOf(img);
    return img.setVisible(true).setRotation(0);
  }
  private give(img: Phaser.GameObjects.Image) { img.setVisible(false); this.pools.get(img.texture.key)?.push(img); }

  // ---------- effects ----------
  /** A green arrow that pops up over a soldier, rises and fades, with how much it grew (owner 2026-12-06: "a little
   * animation like an up arrow on units when they get their power increases every round"). */
  private powerUp(u: Placed, v: { n: number; cap: number; dmg: number; rate: number }) {
    const [x, y] = this.slotFeet(u.slot), px = this.px, k = Math.max(0.8, this.crowd || 1);
    const pct = Math.round((v.dmg || v.rate) * 100), top = y - 52 * px * k;
    const what = v.n >= v.cap ? 'MAX' : pct ? `+${pct}%` : '';
    const a = this.add.text(x, top, '▲', { fontFamily: NUM_FONT, fontStyle: '900', fontSize: `${Math.round(26 * px * k)}px`, color: '#5dff7a', stroke: '#0b3a14', strokeThickness: Math.max(2, Math.round(3 * px)) })
      .setOrigin(0.5).setDepth(9390).setScale(0.3).setAlpha(0);
    const t = what ? this.add.text(x, top + 17 * px * k, what, { fontFamily: NUM_FONT, fontStyle: '800', fontSize: `${Math.round(10 * px * k)}px`, color: '#d9ffe0', stroke: '#0b3a14', strokeThickness: Math.max(2, Math.round(2.5 * px)) })
      .setOrigin(0.5).setDepth(9390).setAlpha(0) : null;
    this.light(x, y - 20 * px * k, 34, 0x5dff7a, 0.5, 0.4);
    const parts = t ? [a, t] : [a];
    this.tweens.add({ targets: a, scale: 1, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    if (t) this.tweens.add({ targets: t, alpha: 1, duration: 180, delay: 60 });
    this.tweens.add({ targets: parts, y: `-=${22 * px * k}`, duration: 1100, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: parts, alpha: 0, duration: 380, delay: 820, onComplete: () => parts.forEach((p) => p.destroy()) });
  }
  private floatText(s: string, x: number, y: number, crit: boolean) {
    if (!crit && this.fxThin()) return;
    const want = `${crit ? 1 : 0}@${this.px}`;
    let ft = this.texts.find((t) => t.t <= 0 && t.style === want) ?? this.texts.find((t) => t.t <= 0);
    if (!ft) {
      if (this.texts.length >= MAX_TEXTS * Math.max(0.2, FX_CAP[fxLevel])) return;
      const obj = this.add.text(0, 0, '', { fontFamily: NUM_FONT, fontStyle: '800', stroke: '#000000' }).setOrigin(0.5).setDepth(9400);
      ft = { obj, t: 0, vy: 0 };
      this.texts.push(ft);
    }
    // damage numbers: condensed white digits with a dark outline; crits are bigger, red, with "!" - each pops in, then rises
    // restyle only when it changes (each style change redraws the text), so a number costs one redraw
    const style = `${crit ? 1 : 0}@${this.px}`;
    if (ft.style !== style) {
      ft.style = style;
      ft.obj.setStyle({ fontFamily: NUM_FONT, fontStyle: '800', color: crit ? '#ff3b30' : '#ffffff', fontSize: `${Math.round(this.px * (crit ? 10 : 7))}px`, stroke: '#000000', strokeThickness: Math.max(2, this.px * (crit ? 1.5 : 1.15)) });
    }
    ft.obj.setText(s)
      .setPosition(Math.round(x + (Math.random() - 0.5) * 12 * this.px), Math.round(y)).setAlpha(1).setVisible(true).setScale(0.55);
    this.tweens.killTweensOf(ft.obj);
    if (fxLevel) ft.obj.setScale(1);   // no pop-in: it just appears and rises
    else this.tweens.add({ targets: ft.obj, scale: { from: 0.55, to: 1.25 }, duration: 90, ease: 'Quad.easeOut', yoyo: false, onComplete: () => this.tweens.add({ targets: ft.obj, scale: 1, duration: 140 }) });
    ft.t = crit ? 0.95 : 0.75;
    ft.vy = -22 * this.px;
  }

  private tickEffects(dt: number) {
    this.textCd -= dt; this.critCd -= dt;
    this.tickParts(dt);
    for (const ft of this.texts) {
      if (ft.t <= 0) continue;
      ft.t -= dt;
      ft.obj.y += ft.vy * dt;
      ft.obj.setAlpha(Math.max(0, Math.min(1, ft.t / 0.25)));
      if (ft.t <= 0) ft.obj.setVisible(false);
    }
    for (const c of this.crates) c.t += dt;
    this.zombies = this.zombies.filter((z) => z.alive);
  }

  /** Zombies at the shredder queue up in a few rows instead of all standing on the same spot, and walkers stop
   *  behind the queue on screen. Drawing only: the maths still treats them all as at the shredder. */
  private static readonly QUEUE_ROWS = 5;
  private static readonly QUEUE_GAP = 9;   // art px between queued zombies
  private layoutQueue() {
    const rows = BattleScene.QUEUE_ROWS, gap = BattleScene.QUEUE_GAP;
    const row = (z: Zombie) => Math.min(rows - 1, Math.floor(((z.l + 1) / 2) * rows));
    const tail = new Array(rows).fill(0);
    for (const z of this.zombies) {
      if (!z.alive || z.p < 1 || z.horde) continue;
      const r = row(z);
      z.back = tail[r] * gap; tail[r]++;
    }
    const { spawnX, stopX } = this.lay;
    for (const z of this.zombies) {
      if (!z.alive || z.p >= 1) continue;
      const wx = spawnX + (stopX - spawnX) * z.p, end = stopX + tail[row(z)] * gap;
      z.back = Math.max(0, end - wx);
    }
  }

  private drawZombies() {
    const px = this.px;
    this.layoutQueue();
    // soft contact shadows under every zombie and soldier
    const sh = this.shadows; sh.clear(); sh.fillStyle(0x000000, 0.34);
    if (this.mz) for (const z of this.zombies) z.tun = inTunnel(this.mz.m, z.path ?? 0, z.p);   // in a tunnel: out of sight
    for (const z of this.zombies) { if (!z.alive || (z.fog && z.p < 0.5) || z.tun) continue; const [x, y] = this.zScreen(z); const sc = (z.scale ?? (z.boss ? 2 : 1 + 0.12 * z.variety)) * this.zK(), st = TD && z.p < 1 ? 0.9 + 0.1 * Math.abs(Math.sin(z.phase * Math.PI)) : 1; sh.fillEllipse(x + px, y - px * 0.5, 13 * sc * px * st, 3.6 * sc * px * st, 10); }
    for (const s of this.shooters.values()) if (!s.shade) sh.fillEllipse(s.body.x + px, s.body.y - px * 0.5, 12 * px * this.crowd, 3.4 * px * this.crowd, 10);
    // ultimate-form zombies: a toxic glow in their colour at their feet
    for (const z of this.zombies) {
      if (!z.alive || !z.ult || (z.fog && z.p < 0.5)) continue;
      const [x, y] = this.zScreen(z), sc = z.scale ?? 1;
      sh.fillStyle(ULT_Z_TINT[M.familyOf(z.strain)] ?? 0x9cff5a, 0.5).fillEllipse(x + px, y - px * 0.5, 19 * sc * px, 5.4 * sc * px, 10);
    }
    sh.fillStyle(0x000000, 0.34);
    // ultimate forms: a ring in the track's colour under each soldier
    for (const u of game.owned) {
      if (u.evo === undefined) continue;
      sh.fillStyle(ULT_TINT(u), 0.42);
      for (let k = 0; k < Math.min(u.count, BattleScene.VISIBLE_PER_TYPE); k++) { const s = this.shooters.get(`${u.cls}-${k}`); if (s?.body.visible) sh.fillEllipse(s.body.x + px, s.body.y - px * 0.5, 15 * px * this.crowd, 4.6 * px * this.crowd, 10); }
      sh.fillStyle(0x000000, 0.34);
    }
    this.zMeshLive = 0; for (const z of this.zombies) if (z.mesh) this.zMeshLive++;
    for (const z of this.zombies) {
      const [x, y0] = this.zScreen(z);
      const y = y0 - this.lift(z) * px;
      const look = z.look ?? z.strain;
      if (!z.sprite) z.sprite = this.add.sprite(x, y, `z-${look}-0`).setOrigin(0.5, 1);
      const crouch = z.bossKind === 'leaper' && !(z.air && z.air > 0);
      const frame = z.p >= 1 || crouch ? (Math.floor(z.phase) % 2) * 2 : Math.floor(z.phase) % ZOMBIE_FRAMES;
      const sc = (z.scale ?? (z.boss ? 2 : 1 + 0.12 * z.variety)) * this.zK();
      if (this.mz) { const [ax, ay] = this.toScreen(Math.max(0, z.p - 0.004), 0, z.path ?? 0), [bx, by] = this.toScreen(Math.min(1, z.p + 0.004), 0, z.path ?? 0); if (Math.abs(bx - ax) > 0.5 || Math.abs(by - ay) > 0.5) { z.goRight = bx > ax; z.dang = Math.atan2(by - ay, bx - ax); } }
      let tex = `z-${look}-${frame}`;
      if (TD) {   // tower defense: each kind's own outfit, an 8-step shamble, and a lurch from side to side
        const f8 = z.p >= 1 || crouch ? (Math.floor(z.phase) % 2) * 4 : Math.floor(z.phase * 2) % TD_ZOMBIE_FRAMES;
        const t = tdZombie(z.boss ? 'boss' : z.kind ?? 'old', look, z.kind === 'green' ? this.gLook(z) || 1 : 0, f8);
        if (!this.textures.exists(t.key)) this.textures.addCanvas(t.key, t.canvas);
        tex = t.key;
        z.sprite.setRotation((z.stun ?? 0) > 0 ? 0.22 * (z.sprite.flipX ? -1 : 1) : Math.sin(z.phase * Math.PI * 0.5) * (z.boss || z.big ? 0.035 : 0.07));
      }
      // painted art: one picture per kind (greens by level, bosses by kind), walked with a bob, a sway and a squash
      const zp = TD ? zombieArt(z.boss ? undefined : z.kind, z.kind === 'green' ? this.gLook(z) || 1 : 0, z.boss ? z.bossKind : undefined) : null;
      const zH = ZOMBIE_H * RES * sc * this.S * ART_ZOMBIE * (z.boss ? 1.1 : z.big ? 0.85 : 1);   // the painted big ones are bulkier
      const za = zp ? this.artTex(zp, zH) : null;
      if (za) {
        const k = zH / (za.m[1] * za.m[3]) * (za.m[1] / za.h), step = Math.sin(z.phase * Math.PI), goRight = !!z.goRight;
        const crouchK = crouch && (z.hopT ?? 1) < 0.5 ? 0.85 : 1;
        z.sprite.setTexture(za.key).setOrigin(goRight ? za.m[2] : 1 - za.m[2], za.m[3]).setPosition(x, y - Math.abs(step) * 1.6 * px * sc).setDepth(y0)
          .setScale(k * (1 + step * 0.03), k * crouchK * (1 - Math.abs(step) * 0.04));
        z.sprite.setFlipX(!goRight);   // the painted ones face right
        const walk = !z.under && (artMeta(`${zp}-w0-0`) || artMeta(`${zp}-j0-0`)) ? this.zWalkFrame(z, zp!, zH, x, y) : null;
        if (walk) {   // 2.5D pilot: a walk cycle drawn for the way it is heading
          // (a rendered jump has its own height and crouch: no lift or squash on top)
          z.sprite.setTexture(walk.key).setOrigin(walk.right ? walk.m[2] : 1 - walk.m[2], walk.m[3]).setFlipX(!walk.right).setPosition(x, walk.jump ? y0 : y).setScale(walk.k, walk.k * (walk.jump ? 1 : crouchK));
          this.zUnmesh(z);
        } else if (fxLevel < 2 && !z.under && (z.mesh || this.zMeshLive < ZWALK_MAX)) this.zWalkMesh(z, za.key, za.m, k, crouchK, x, y, y0, goRight);
        else this.zUnmesh(z);
      } else z.sprite.setTexture(tex).setFlipX(!!z.goRight).setOrigin(0.5, 1).setPosition(x, y).setScale(sc * this.S, sc * this.S * (crouch && (z.hopT ?? 1) < 0.5 ? 0.85 : 1)).setDepth(y0);
      z.meshA = z.fog && z.p < 0.5 ? 0.22 : z.camo ? 0.45 + 0.1 * Math.sin(this.time.now / 260 + z.phase) : 1;
      if (z.tun) z.meshA = 0;
      z.sprite.setAlpha(z.mesh ? 0 : z.meshA);
      if (z.mesh) z.mesh.setAlpha(z.meshA);
      if (z.under) {   // underground: just a mound of earth ploughing along the road
        z.sprite.setAlpha(0);
        sh.fillStyle(0x4a3420, 0.95).fillEllipse(x, y - px, 15 * px * this.zK(), 6 * px * this.zK(), 12); sh.fillStyle(0x7a5a36, 0.95).fillEllipse(x - px, y - 2.2 * px, 10 * px * this.zK(), 3.6 * px * this.zK(), 12); sh.fillStyle(0x000000, 0.34);
        if (Math.random() < 0.3) this.part('debris', x + (Math.random() - 0.5) * 10 * px, y, { vx: (Math.random() - 0.5) * 40 * px, vy: 0, z: px, vz: (30 + Math.random() * 40) * px, life: 0.4, s0: px * 0.14, tint: 0x6a4a2a });
      }
      if (z.mesh) { z.mesh.tintFill = z.flash > 0; z.mesh.setTint(z.flash > 0 ? 0xffffff : z.boss || !z.kind ? 0xffffff : z.regrow && Math.floor(this.time.now / 500 + z.phase) % 3 === 0 ? 0xff8ad0 : (z.stun ?? 0) > 0 ? 0xc8d8ff : z.slow > 0.05 ? 0x7fbcff : z.burn > 0 ? 0xffb07a : 0xffffff); }
      if (z.flash > 0) z.sprite.setTintFill(0xffffff);
      else if (z.boss) z.sprite.setTint(za ? 0xffffff : z.tint ?? 0xff9a9a);   // painted bosses keep their own colours
      else if (z.kind) z.sprite.setTint(z.regrow && Math.floor(this.time.now / 500 + z.phase) % 3 === 0 ? 0xff8ad0 : (z.stun ?? 0) > 0 ? 0xc8d8ff : z.slow > 0.05 ? 0x7fbcff : z.burn > 0 ? 0xffb07a : z.big && !za ? z.tint ?? 0xffffff : 0xffffff);
      if (TD && z.alive && !z.under && !z.tun) {
        if (z.slow > 0.05 && Math.random() < 0.04) this.part('glow', x + (Math.random() - 0.5) * 8 * px, y - 10 * px * this.zK(), { vy: -10 * px, life: 0.5, s0: (3 * px) / 64, s1: (7 * px) / 64, a: 0.45, tint: 0xcfefff });
        if ((z.mark ?? 0) > 0) { sh.lineStyle(1.2 * px, 0xff4a3a, 0.85).strokeEllipse(x, y0 - px, 13 * px * this.zK(), 4.4 * px * this.zK()); sh.lineBetween(x - 9 * px * this.zK(), y0 - px, x - 5 * px * this.zK(), y0 - px).lineBetween(x + 5 * px * this.zK(), y0 - px, x + 9 * px * this.zK(), y0 - px); }
        if ((z.bounty ?? 0) > 0) sh.lineStyle(px, 0xffd23f, 0.8).strokeEllipse(x, y0 - px, 16 * px * this.zK(), 5.4 * px * this.zK());
        sh.fillStyle(0x000000, 0.34);
      }
      else if (z.special) z.sprite.setTint(M.specialById(z.special).tint);
      else if (z.variety === 1) z.sprite.setTint(0xffb4a4);
      else if (z.variety === 2) z.sprite.setTint(0xc8b8ff);
      else if (z.horde && !z.wave) z.sprite.setTint(0xffc0c0);
      else z.sprite.clearTint();
    }
  }

  private zMeshPool: Phaser.GameObjects.Mesh[] = [];
  private zMeshLive = 0;
  /** Hand a zombie's walking mesh back to the pool; its sprite takes over (a dying zombie topples as the sprite). */
  private zUnmesh(z: Zombie, s?: Phaser.GameObjects.Sprite) {
    if (!z.mesh) return;
    z.mesh.setVisible(false); this.zMeshPool.push(z.mesh); z.mesh = undefined; z.meshKey = undefined;
    (s ?? z.sprite)?.setAlpha(z.meshA ?? 1);
  }
  /** Where a zombie picture's two feet are (fractions of its width): from its bottom rows, once per picture. */
  /** 2.5D pilot (owner 2026-12-05): a zombie with walk-cycle pictures (`<art>-w<dir>-<frame>`, dir 0 down ... 4 up, the
   * left side mirrored) shows the frame for the way the road takes it, stepping through the cycle by distance walked
   * (one cycle = two steps = about 0.8 of its height), so its feet keep pace with the ground. */
  private zWalkN = new Map<string, number>();
  private zWalkFrame(z: Zombie, zp: string, zH: number, x: number, y: number) {
    const a = z.dang ?? (z.goRight ? 0 : Math.PI), right = Math.cos(a) >= -0.02;
    const di = Math.max(0, Math.min(4, Math.round((Math.PI / 2 - Math.atan2(Math.sin(a), Math.abs(Math.cos(a)))) / (Math.PI / 4))));
    // The Leaper jumps (owner 2026-12-07: it shouldn't run, it should jump): its rendered jump plays in step with `leap`,
    // landing and getting up after it comes down, standing, crouching for the last moments before take-off, then up
    const jk = `${zp}-j${di}`;
    let jn = this.zWalkN.get(jk);
    if (jn === undefined) { jn = 0; while (artMeta(`${jk}-${jn}`)) jn++; this.zWalkN.set(jk, jn); }
    const jumping = z.bossKind === 'leaper' && jn > 0;
    const nk = jumping ? jk : `${zp}-w${di}`;
    let n = jumping ? jn : this.zWalkN.get(nk);
    if (n === undefined) { n = 0; while (artMeta(`${nk}-${n}`)) n++; this.zWalkN.set(nk, n); }
    if (!n) return null;
    if (jumping) {   // (frames of a 16-frame jump: 0 standing, 1-4 crouch, 5-8 in the air, 9-15 landing and standing up)
      const CROUCH = 1.6, AIR = 0.8, e = CROUCH - (z.hopT ?? CROUCH);
      const f16 = z.air && z.air > 0 ? 5 + Math.min(3, Math.floor((1 - z.air / AIR) * 4))
        : e < 0.55 && z.p > 0 ? 9 + Math.min(6, Math.floor(e / 0.55 * 7)) : (z.hopT ?? CROUCH) < 0.32 ? 1 + Math.min(3, Math.floor((0.32 - (z.hopT ?? 0)) / 0.32 * 4)) : 0;
      z.wd = Math.round(f16 * (n - 1) / 15) / n + 0.5 / n;
    }
    const moved = z.wx === undefined ? 0 : Math.min(zH * 0.5, Math.hypot(x - z.wx, y - (z.wy ?? y)));
    z.wx = x; z.wy = y;
    const still = z.p >= 1 || (z.stun ?? 0) > 0;
    // a loop covers its own stride (owner 2026-12-06: each kind its own walk; measured when rendered, the 7th meta entry),
    // else 1.4 heights for the 3D run and 0.8 for a 4-frame walk
    const stride = artMeta(`${nk}-0`)?.[6] || (n >= 8 ? 1.4 : 0.8);
    if (!still && !jumping) z.wd = ((z.wd ?? Math.random()) + moved / (zH * stride)) % 1;
    const base = artMeta(zp)!, fk = `${nk}-${Math.floor((z.wd ?? 0) * n) % n}`, fm = artMeta(fk)!;
    const h = zH * fm[1] / base[1], t = this.artTex(fk, h);
    for (let i = 0; i < n; i++) this.artTex(`${nk}-${i}`, zH * artMeta(`${nk}-${i}`)![1] / base[1]);   // (load the rest of the cycle)
    if (!t) return null;
    z.wzp = zp; z.wdi = di; z.wright = right; z.wzH = zH;   // (a death animation picks up from here)
    return { key: t.key, m: t.m, right, k: h / (base[3] * t.h), jump: jumping };   // one scale for every frame (each frame's own anchor made it grow and shrink: a bob)
  }
  /** A 3D zombie's death (owner 2026-12-05): the rendered fall plays where it died, facing the way it walked, then the
   * body lying on the road is stamped into the decal layer (darkened, like every corpse) and the sprite fades off it. */
  private zDieN = new Map<string, number>();
  private zDie(z: Zombie, s: Phaser.GameObjects.Sprite, dk: string, x: number, y: number) {
    let n = this.zDieN.get(dk);
    if (n === undefined) { n = 0; while (artMeta(`${dk}-${n}`)) n++; this.zDieN.set(dk, n); }
    const base = artMeta(z.wzp!)!, right = z.wright ?? true, zH = z.wzH ?? 40;
    const show = (i: number) => {
      const fm = artMeta(`${dk}-${i}`)!, h = zH * fm[1] / base[1], t = this.artTex(`${dk}-${i}`, h);
      if (!t || !s.active) return false;
      s.setTexture(t.key).setOrigin(right ? t.m[2] : 1 - t.m[2], t.m[3]).setFlipX(!right).setScale(h / (base[3] * t.h)).setAngle(0).setPosition(x, y);
      return true;
    };
    for (let i = 1; i < n; i++) this.artTex(`${dk}-${i}`, zH * artMeta(`${dk}-${i}`)![1] / base[1]);   // (load the whole fall)
    s.clearTint(); show(0);
    let i = 0;
    const FALL = 750, HOLD = 250;
    this.time.addEvent({ delay: FALL / n, repeat: n - 1, callback: () => {
      if (!s.active) return;
      i++; show(Math.min(i, n - 1));
      if (i < n - 1) return;
      const c = s.getCenter();
      this.stampAt(s.texture.key, c.x, c.y, s.scaleX, 0.85, 0, 0x8a7c74, s.flipX);
      this.tweens.add({ targets: s, alpha: 0, delay: HOLD, duration: 300, onComplete: () => s.destroy() });
    } });
  }
  private zFeetOf = new Map<string, [number, number, number]>();
  private zFeet(key: string, src: { width: number; height: number }, fx: number): [number, number, number] {
    let f = this.zFeetOf.get(key);
    if (f) return f;
    f = [Math.max(0.05, fx - 0.12), fx, Math.min(0.95, fx + 0.12)];
    try {
      const c = src as HTMLCanvasElement, W = c.width, H = c.height, y0 = Math.floor(H * 0.86), h = Math.max(1, Math.floor(H * 0.11));
      const d = c.getContext('2d')!.getImageData(0, y0, W, h).data, col = new Array<boolean>(W).fill(false);
      for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 100) col[x] = true;
      const runs: [number, number][] = []; let st = -1;
      for (let x = 0; x <= W; x++) { if (x < W && col[x]) { if (st < 0) st = x; } else if (st >= 0) { if (x - st > W * 0.03) runs.push([st, x - 1]); st = -1; } }
      if (runs.length >= 2) {   // the two biggest runs are the feet, back one first
        const two = runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).sort((a, b) => a[0] - b[0]);
        const a = (two[0][0] + two[0][1]) / 2 / W, b = (two[1][0] + two[1][1]) / 2 / W;
        if (b - a > 0.08 && a > 0.03 && b < 0.97) f = [a, (two[0][1] + two[1][0]) / 2 / W, b];
      }
    } catch { /* keep the guess */ }
    this.zFeetOf.set(key, f);
    return f;
  }
  /** A painted zombie's walk (owner 2026-12-05: they slid along like cut-outs, then took "baby steps"). The picture is
   * a mesh with a column through each foot and one through the gap between them. The walk cycle is driven by how far
   * the zombie actually moves on screen, so a planted foot stays put on the ground while the body passes over it and
   * then swings forward (lifting) to the next step: nothing slides. Step length comes from speed in body heights a
   * second (of game time, so 4x doesn't make walkers run): slow ones take short plodding steps, faster ones jog with
   * longer strides and lean in, the fastest run with long strides, high knees, a deep lean and more bounce. One leg
   * drags a little (`z.gait` sets each zombie's limp and lean); big ones and bosses stomp. */
  private zWalkMesh(z: Zombie, key: string, m: number[], k: number, crouchK: number, x: number, y: number, y0: number, goRight: boolean) {
    let me = z.mesh;
    if (!me) {
      me = this.zMeshPool.pop() ?? (() => { const n = this.add.mesh(0, 0, key); n.hideCCW = false; n.ignoreDirtyCache = true; return n; })();
      me.setVisible(true); z.mesh = me; z.meshKey = undefined; z.lx = undefined;
    }
    if (z.meshKey !== key) {
      const src = this.textures.get(key).getSourceImage() as { width: number; height: number }, W = src.width, H = src.height;
      const [fa, gap, fb] = this.zFeet(key, src, m[2]);
      const us = [0, fa, gap, fb, 1], vs = [0, 0.2, 0.38, 0.52, 0.64, 0.76, 0.88, 1];
      const verts: number[] = [], uvs: number[] = [], idx: number[] = [];
      for (const vv of vs) for (const uu of us) { verts.push((uu - m[2]) * W, (m[3] - vv) * H); uvs.push(uu, vv); }
      const C = us.length;
      for (let r = 0; r < vs.length - 1; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + 1, d = a + C, e = d + 1; idx.push(a, d, b, b, d, e); }
      me.clear(); me.setTexture(key); me.addVertices(verts, uvs, idx); me.setOrtho(me.width, me.height);
      const top = Math.max(1, m[3] * H), rest = new Float32Array(me.vertices.length * 4);
      // which leg each column follows: -1 the back foot, 1 the front foot, 0 the gap between them (half of each)
      me.vertices.forEach((v, i) => { const uu = v.u; rest[i * 4] = v.x; rest[i * 4 + 1] = v.y; rest[i * 4 + 2] = Math.max(0, v.y) / top; rest[i * 4 + 3] = uu < (fa + gap) / 2 ? -1 : uu > (gap + fb) / 2 ? 1 : 0; });   // (Phaser keeps a corner per triangle, so go by where it is in the picture)
      z.rest = rest; z.meshKey = key; z.feetGap = (fb - fa) * W;
    }
    const g = z.gait ??= Math.random();
    const rest = z.rest!, top = rest[1];   // model units: texture pixels; on screen they are k times that
    const hScr = top * k;   // the zombie's height on screen
    // how far it moved on screen this frame, and how fast that is in body heights a second of game time
    const dt = Math.min(0.1, this.game.loop.delta / 1000), moved = z.lx === undefined ? 0 : Math.min(hScr * 0.5, Math.hypot(x - z.lx, y - (z.ly ?? y)));
    z.lx = x; z.ly = y;
    const still = z.p >= 1 || (z.stun ?? 0) > 0 || !!z.under;
    const vh = dt > 0 ? moved / dt / hScr / Math.max(0.25, TD ? run.speed : 1) : 0;
    z.vh = (z.vh ?? vh) + (vh - (z.vh ?? vh)) * Math.min(1, dt * 4);   // smoothed, so a corner doesn't flicker the gait
    const heavy = z.boss || z.big;
    // its own speed (1 = a level-1 green; slows count): about 1 walks, 1.5-1.9 jogs, 2.2 and up runs (Yellows sprint)
    const f = z.speed * C.walkSec * (z.slow > 0 ? Math.max(0.2, 1 - z.slow) : 1);
    const pace = still ? 0 : Math.min(1, Math.max(0, (f - 1.05) / 1.3));   // 0 a shuffling walk ... 1 a flat-out run
    // step length (one foot to the other) on screen, and the walk cycle: one stride = two steps = 2 pi
    const step = hScr * (heavy ? 0.3 + 0.1 * pace : 0.45 + 0.35 * pace);
    if (!still) z.wph = ((z.wph ?? g * 6.28) + Math.PI * moved / Math.max(1, step)) % (Math.PI * 2);
    const ph = z.wph ?? 0, D = step / k;   // the step in model units
    const lift = top * (heavy ? 0.035 : 0.04 + 0.08 * pace), bobH = top * (heavy ? 0.03 : 0.018 + 0.03 * pace);
    const lean = (heavy ? 0.04 : 0.05 + 0.03 * g + 0.13 * pace) + (z.flash > 0 ? -0.06 : 0);
    // each foot: on the ground it moves back under the body at exactly the ground speed; in the air it swings forward
    const foot = (u: number, drag: number): [number, number] => {
      u = ((u % 1) + 1) % 1;
      if (u < 0.5) return [D * (0.5 - 2 * u), 0];
      const w = (u - 0.5) * 2, e = w * w * (3 - 2 * w);   // swing: ease out and in, lifted in the middle
      return [D * (-0.5 + e), Math.sin(w * Math.PI) * lift * drag];
    };
    const settle = still ? 0 : 1;
    let [ax, ay] = foot(ph / (Math.PI * 2), 1), [bx, by] = foot(ph / (Math.PI * 2) + 0.5, 0.55 + 0.25 * g);   // the front leg drags
    // the legs may never slide past each other, or the picture folds over itself and tears (owner 2026-12-05: a boss
    // was sliced up with the map showing through): each foot moves at most 40% of the gap between the painted feet,
    // and big ones and bosses only stomp in place (their pictures are wide; scissoring them warps the whole body)
    const sc = heavy ? 0 : Math.min(1, ((z.feetGap ?? 0) * 0.4) / Math.max(1e-6, D * 0.5));
    ax *= sc; bx *= sc; if (heavy) { ay = 0; by = 0; }
    const u2 = ph / Math.PI;   // the body is lowest as a foot lands, highest as the legs pass
    const bob = still ? 0 : bobH * (0.5 - 0.5 * Math.cos(u2 * Math.PI * 2));
    const rock = still ? 0 : 0.025 * Math.sin(ph * 2 + 0.6) * (heavy ? 0.6 : 1);
    const LEG = 0.4;
    me.vertices.forEach((v, i) => {
      const x0 = rest[i * 4], y0v = rest[i * 4 + 1], t = rest[i * 4 + 2], side = rest[i * 4 + 3];
      const legW = Math.max(0, 1 - t / LEG), upW = Math.min(1, t / LEG);
      const fx2 = side < 0 ? ax : side > 0 ? bx : (ax + bx) / 2, fy2 = side < 0 ? ay : side > 0 ? by : (ay + by) / 2;
      let dx = fx2 * legW * settle, dy = fy2 * legW * settle;
      dy += bob * upW;
      dx += top * (lean + rock) * Math.pow(t, 1.5);
      if (t > 0.55 && side > 0) dy += top * (0.012 + 0.02 * pace) * Math.sin(ph * 2 + 1.3) * settle;   // arms swing
      if (t > 0.9) dx += top * 0.02 * Math.sin(this.time.now / 700 + g * 9);   // the head lolls
      v.x = x0 + dx; v.y = y0v * (y0v > 0 ? crouchK : 1) + dy;
    });
    me.setPosition(x, y).setDepth(y0).setScale(k * (goRight ? 1 : -1), k).setRotation((z.stun ?? 0) > 0 ? 0.18 * (goRight ? -1 : 1) : 0);
    (me as unknown as { preUpdate(): void }).preUpdate();
  }


  /** One dashed line per hired unit type at the edge of its range, with that type's gun as a marker. */
  private rangeIcons = new Map<ClassId, Phaser.GameObjects.Image>();
  /** Tutorial: show the range lines for a while even if they're switched off in Settings. */
  private rangeFlash = 0;
  flashRanges(sec: number) { this.rangeFlash = this.time.now + sec * 1000; }
  /** Tutorial: the shredder strip and the squad's rooftop as fractions of the field's width. */
  layoutFractions() { return { shred0: this.lay.shredX * this.px / this.W, shred1: (this.lay.shredX + 26) * this.px / this.W, roof1: this.lay.bunkerRight * this.px / this.W }; }
  private drawRanges(g: Phaser.GameObjects.Graphics) {
    if (!showRanges() && this.time.now > this.rangeFlash) { for (const icon of this.rangeIcons.values()) icon.setVisible(false); return; }
    const px = this.px;
    const top = this.lay.roadTop * px, bot = this.lay.roadBot * px;
    const owned = game.owned.filter((u) => u.count > 0);
    const seen = new Set<ClassId>();
    const placed: number[] = [];
    owned.forEach((u, i) => {
      const range = Math.min(1, game.stats(u).range);
      let [rx] = this.toScreen(1 - range, 0);
      rx = Math.min(rx, this.W - 3 * px);
      const col = RANGE_COLOR[u.cls];
      g.fillStyle(col, 0.38);
      const off = (i * 2) % 6;
      for (let y = top + off * px; y < bot; y += 6 * px) g.fillRect(Math.round(rx), y, px, 3 * px);
      // marker: alternate top/bottom; nudge if another marker on the same end is too close
      const atTop = i % 2 === 0;
      // keep badges on screen; when they crowd, step back toward the wall
      let ix = Math.min(rx, this.W - 14 * px);
      for (let guard = 0; guard < 20 && placed.some((p) => Math.abs(p - (atTop ? ix : -ix)) < 26 * px); guard++) ix -= 26 * px;
      placed.push(atTop ? ix : -ix);
      let icon = this.rangeIcons.get(u.cls);
      if (!icon) { icon = this.add.image(0, 0, `gun-${u.cls}`).setDepth(9001); this.rangeIcons.set(u.cls, icon); }
      icon.setScale(this.S * 0.9).setPosition(Math.round(ix), Math.round(atTop ? top + 7 * px : bot - 7 * px)).setVisible(true).setAlpha(0.9);
      g.fillStyle(0x0d1117, 0.55).fillRoundedRect(ix - 12 * px, (atTop ? top + 7 * px : bot - 7 * px) - 6 * px, 24 * px, 12 * px, 3 * px);
      g.lineStyle(px * 0.6, col, 0.8).strokeRoundedRect(ix - 12 * px, (atTop ? top + 7 * px : bot - 7 * px) - 6 * px, 24 * px, 12 * px, 3 * px);
      seen.add(u.cls);
    });
    for (const [cls, icon] of this.rangeIcons) if (!seen.has(cls)) icon.setVisible(false);
  }

  private drawFx() {
    const g = this.fx, px = this.px;
    g.clear();
    if (TD) this.tdDrawSlots(g); else this.drawRanges(g);
    if (this.phase === 'intro') {
      // horde warning: a pulsing red wash and scrolling hazard stripes at the top and bottom of the road
      const pulse = 0.5 + 0.5 * Math.sin(this.phaseT * Math.PI * 6);
      g.fillStyle(0xc81020, 0.1 + 0.12 * pulse).fillRect(0, 0, this.W, this.H);
      const band = 7 * px, shift = (this.phaseT * 60 * px) % (14 * px);
      for (const y of [this.lay.roadTop * px, this.lay.roadBot * px - band]) {
        g.fillStyle(0x18160f, 0.9).fillRect(0, y, this.W, band);
        g.fillStyle(0xffd34d, 1);
        for (let x = -14 * px + (y > this.H / 2 ? -shift : shift); x < this.W + 14 * px; x += 14 * px) g.fillTriangle(x, y + band, x + 7 * px, y + band, x + 7 * px + band, y).fillTriangle(x, y + band, x + band, y, x + 7 * px + band, y);
      }
    }
    // Fog March: a bank of fog over the far half of the road
    if ((this.phase === 'horde' || this.phase === 'intro') && this.horde.kind === 'fog') {
      const [fx0] = this.toScreen(0.5, 0), top = this.lay.roadTop * px, h = (this.lay.roadBot - this.lay.roadTop) * px;
      for (let i = 0; i < 8; i++) g.fillStyle(0xc8d0d8, 0.06 + i * 0.012).fillRect(fx0 + i * 6 * px, top, this.W - fx0 - i * 6 * px, h);
    }
    for (const z of this.zombies) {
      if (!z.alive || !z.bossKind) continue;
      const [bx, by] = this.zScreen(z);
      // Leaper: a shadow on the ground while it's in the air
      if (z.air && z.air > 0) g.fillStyle(0x000000, 0.35).fillEllipse(bx, by - px, 26 * px, 7 * px);
      // Screamer King: a pulsing ring (the whole horde runs faster while it lives)
      if (z.bossKind === 'screamer' && z.p > 0) {
        const pu = (this.time.now / 600) % 1;
        g.lineStyle(2 * px, 0xff80e0, 0.6 * (1 - pu)).strokeCircle(bx, by - 30 * px, (20 + pu * 60) * px);
      }
    }
    if (this.overrun > 0.02) {
      const pulse = 0.6 + 0.4 * Math.sin(this.time.now / 140);
      const x0 = (this.lay.shredX + 26) * px;
      for (let i = 0; i < 6; i++) g.fillStyle(0xff2a2a, 0.18 * this.overrun * pulse * (1 - i / 6)).fillRect(x0 + i * 4 * px, this.lay.roadTop * px, 4 * px, (this.lay.roadBot - this.lay.roadTop) * px);
    }
    for (const c of this.crates) g.fillStyle(c.color, 0.35 + 0.25 * Math.sin(c.t * 10)).fillRect(c.img.x - 2 * px, c.img.y - 44 * px, 4 * px, 40 * px);
    // special zombies: a pulsing ring at their feet in their colour
    const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 160);
    for (const z of this.zombies) {
      if (!z.alive || z.variety !== 2 || z.special) continue;
      const [x, y] = this.zScreen(z);
      g.fillStyle(0x6a2aff, 0.22).fillEllipse(x, y - px, 18 * px, 6 * px);
    }
    for (const z of this.zombies) {
      if (!z.alive || !z.special) continue;
      const [x, y] = this.zScreen(z);
      const col = M.specialById(z.special).tint;
      g.lineStyle(px, col, 0.5 + 0.4 * pulse).strokeEllipse(x, y - px, (14 + 2 * pulse) * px, 5 * px);
      if (z.special === 'screamer' || z.special === 'medic') g.lineStyle(px * 0.6, col, 0.18).strokeCircle(x, y - 12 * px, 0.15 * (this.lay.spawnX - this.lay.stopX) * px);
    }
    for (const z of this.zombies) {
      if (!z.alive || z.hp >= 1 || !z.sprite) continue;
      const [x, y] = this.zScreen(z);
      if (z.fog && z.p < 0.5) continue;
      const sc = z.scale ?? (z.boss ? 2 : 1 + 0.12 * z.variety);
      const bw = (z.boss ? 30 : 14) * px, top = y - this.lift(z) * px - 29 * sc * px;
      if (z.armour && z.armour > 0) {   // Iron Juggernaut's armour bar above its HP bar
        g.fillStyle(0x140c1c, 1).fillRect(x - bw / 2 - px, top - 5 * px, bw + 2 * px, 3 * px);
        g.fillStyle(0xa8b4c8, 1).fillRect(x - bw / 2, top - 4 * px, Math.ceil((bw * Math.min(1, z.armour / (z.armourMax ?? 0.6 / M.BOSSES.juggernaut.hp))) / px) * px, 2 * px);
      }
      g.fillStyle(0x140c1c, 1).fillRect(x - bw / 2 - px, top - px, bw + 2 * px, 3 * px);
      g.fillStyle(z.horde ? 0xff4a4a : 0xe04848, 1).fillRect(x - bw / 2, top, Math.ceil((bw * Math.max(0, z.hp)) / px) * px, z.boss ? 2 * px : px);
    }
    const h = this.horde;
    const show = this.phase === 'horde' || this.phase === 'intro';
    this.hordeText.setVisible(show);
    if (show) {
      const left = h.queue.length + this.zombies.filter((z) => z.alive && z.horde).length;
      const bzNow = this.zombies.find((z) => z.alive && z.boss), boss = h.queue.length ? 'BOSS COMING' : bzNow ? `${M.BOSSES[bzNow.bossKind!].name.toUpperCase()} ${Math.ceil(Math.max(0, bzNow.hp) * 100)}%` : 'BOSS DOWN';
      const bz = this.zombies.find((z) => z.alive && z.boss);
      this.hordeText.setText(`HORDE ${h.k}  ·  ${left} LEFT  ·  BREACHES ${h.breaches}/${C.breachLimit}\n${boss}${bz ? ` · ${Math.round(Math.max(0, 1 - bz.p) * 100)}% FROM THE SHREDDER` : ''}`)
        .setFontSize(Math.max(12, Math.round(px * 6))).setStroke('#140c1c', Math.max(3, px * 1.4)).setLineSpacing(2)
        .setPosition(Math.round(this.lay.shredX * px + 8 * px), Math.round(this.lay.roadTop * px + 6 * px))
        .setColor((bz && bz.p > 0.65) || h.breaches >= C.breachLimit * 0.7 ? '#ff6b6b' : '#ffd34d');
    }
    // the boss's health bar, pinned at the top of the road (with a pale trail showing recent damage, and armour above)
    const bb = this.bossBar; bb.clear();
    const bossNow = show ? this.zombies.find((z) => z.alive && z.boss) : undefined;
    if (bossNow) {
      const hp = Math.max(0, Math.min(1, bossNow.hp));
      this.bossTrail = Math.max(hp, this.bossTrail - (this.bossTrail - hp) * 0.04 - 0.002);
      const x0 = Math.round(this.lay.shredX * px + 8 * px), w = Math.round(Math.max(60 * this.dpr, Math.min(this.W - x0 - 132 * this.dpr, (this.lay.spawnX - this.lay.shredX) * px * 0.62)));   // stops short of the quick rail
      const y0 = Math.round(this.hordeText.y + this.hordeText.height + 3 * px), h = Math.round(4 * px);
      bb.fillStyle(0x140c1c, 0.92).fillRoundedRect(x0 - px, y0 - px, w + 2 * px, h + 2 * px, 2 * px);
      bb.fillStyle(0x4a1414, 1).fillRect(x0, y0, w, h);
      bb.fillStyle(0xffe0c0, 0.85).fillRect(x0, y0, Math.round(w * this.bossTrail), h);
      bb.fillStyle(bossNow.flash > 0 ? 0xffffff : 0xff3b30, 1).fillRect(x0, y0, Math.round(w * hp), h);
      bb.fillStyle(0xffffff, 0.25).fillRect(x0, y0, Math.round(w * hp), Math.max(1, Math.round(h * 0.35)));
      for (let i = 1; i < 10; i++) bb.fillStyle(0x140c1c, 0.5).fillRect(x0 + Math.round((w * i) / 10), y0, Math.max(1, Math.round(px * 0.4)), h);
      if (bossNow.armour && bossNow.armour > 0) {
        const a = Math.min(1, bossNow.armour / (bossNow.armourMax ?? 0.6 / M.BOSSES.juggernaut.hp));
        bb.fillStyle(0x140c1c, 0.92).fillRect(x0 - px, y0 - 4 * px, w + 2 * px, 3 * px);
        bb.fillStyle(0xa8b4c8, 1).fillRect(x0, y0 - 3 * px, Math.round(w * a), px * 1.5);
      }
    } else this.bossTrail = 1;
    // boss distance bar along the bottom: empties as the boss nears the shredder
    const bossZ = this.phase === 'horde' ? this.zombies.find((z) => z.alive && z.boss) : undefined;
    if (bossZ) {
      const f = Math.max(0, Math.min(1, bossZ.p));
      g.fillStyle(0x140c1c, 1).fillRect(0, this.H - 4 * px, this.W, 4 * px);
      g.fillStyle(f > 0.65 ? 0xe04848 : 0xe0a548, 1).fillRect(0, this.H - 4 * px, Math.round((this.W * (1 - f)) / px) * px, 4 * px);
    }
  }
}
