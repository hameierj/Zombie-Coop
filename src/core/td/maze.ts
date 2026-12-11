// Maze maps: winding roads across a portrait map, soldiers placed freely on the ground beside them (circular range).
// Rules only (no rendering), so a co-op host can run them: the roads' shapes, where a road position is, what's on a
// road or in a no-build area, where soldiers may stand, and the co-op build zones.
//
// Coordinates are map units: the map is MW × MH (portrait). A map has 1–4 roads; a zombie walks one of them (its
// `path`), with road position p (0 = where it comes in, 1 = the barricade) and lane l (−1…1 across the road), so
// targeting, leaks, gadgets and the co-op snapshots work as on the straight road; only drawing and distances change.
import type { GroundTheme } from '../../game/art.ts';
import { MAZES50 } from './maps50.ts';

export const MW = 1000, MH = 1600;
/** Half a road's width. */
export const ROAD_HW = 46;
/** A soldier's footprint (no two closer than twice this). */
export const SPOT_R = 30;
/** Range: a soldier's range stat × this many map units is the radius of its circle (0.95 and up covers the map). */
export const RANGE_UNITS = 600;
/** Splash and multi-hit distances were fractions of the straight road; on a maze they're this many map units each. */
export const DIST_UNITS = 1000;
/** A placed soldier on a maze map: slot = MAZE_SLOT + x × 2000 + y (whole map units). */
export const MAZE_SLOT = 100000;
export const spotSlot = (x: number, y: number) => MAZE_SLOT + Math.round(Math.max(0, Math.min(MW, x))) * 2000 + Math.round(Math.max(0, Math.min(MH, y)));
export const slotSpot = (slot: number): [number, number] => { const v = slot - MAZE_SLOT; return [Math.floor(v / 2000), v % 2000]; };
export const isSpot = (slot: number) => slot >= MAZE_SLOT;

export type Pt = [number, number];
/** 'Legacy' maps were replaced by the 50-map set (owner 2026-12-09); they stay so old saves and medals load, but no picker
 * offers them. */
export type Tier = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Nightmare' | 'Legacy';
export const TIERS: Tier[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert', 'Nightmare'];
/** A map's look (ground, road, props and no-build areas are drawn in it). */
export type LookId = 'street' | 'chem' | 'swamp' | 'badlands' | 'hive' | 'neon' | 'scrapyard' | 'graveyard' | 'forest' | 'beach' | 'snow' | 'carnival' | 'moon' | 'lava' | 'castle' | 'factory' | 'farm';
/** Ground nobody can build on: water, lava, rocks, pits, pillars, tents, a tree stump… drawn by kind. */
export interface Block { kind: 'water' | 'lava' | 'rock' | 'pit' | 'pillar' | 'tent' | 'stump' | 'crater' | 'grave' | 'wall'; c?: [number, number, number]; r?: [number, number, number, number]; poly?: Pt[] }
export interface MazeDef {
  id: string; name: string; tier: Tier; look: LookId;
  /** The battle's colour grade and bosses' battleground. */
  theme: GroundTheme;
  /** Each road as corner points (rounded), from off the map to its barricade. Zombies take turns between roads. */
  paths: Pt[][];
  blocks?: Block[];
  /** A painted picture of the whole map (art name), drawn instead of the tiled ground, road and props. */
  art?: string;
  /** The same map painted for wide screens (the map turned on its side), so buildings stay upright. */
  artWide?: string;
  /** Stretches of road under ground (from and to are points on that road): zombies there can't be seen or hit. */
  tunnels?: { path: number; from: Pt; to: Pt }[];
  /** Which roads are open, wave by wave (wave 1 uses the first set, then round again). Every road when not set. */
  routes?: number[][];
  /** Where a closed road is shut (a drawbridge, a gate): one point per road. */
  gates?: { path: number; at: Pt; /** where it is in the wide painting, if the bridge sits elsewhere there */ atWide?: Pt }[];
  /** A railway: a train crosses along `line` every `every` seconds of a wave, flattening what's on the crossings. */
  train?: { line: [Pt, Pt]; every: number };
  /** High ground (hills, rooftops): soldiers standing there get HIGH_RANGE times their range. */
  high?: Block[];
  /** On a map that is mostly water: the only ground soldiers can stand on (islands, the dockside). */
  land?: Block[];
  /** Tall things (buildings, towers, tanks): ground soldiers can't shoot across them. High ground and aircraft see over. */
  tall?: Block[];
  /** Obstacles in the way of building (wrecks, rubble) that a player can pay `cost` each to clear. */
  clear?: { cost: number; at: Block[]; wide?: Block[] };
  /** Stretches where zombies walk faster (ski runs, ice, `k` > 1) or slower (mud, `k` < 1). */
  pace?: (Block & { k: number })[];
  /** Fog banks: zombies inside can only be shot by soldiers that detect stealth (or in a searchlight / Floodlight). */
  fog?: Block[];
  /** A dark map: these are the pools of lamplight; a soldier standing outside them has DARK_RANGE of its range. */
  dark?: Block[];
  /** Low ground that floods every `every` waves: soldiers standing there can't fire, and nobody can be placed there. */
  flood?: { every: number; at: Block[] };
  /** Guard towers whose searchlights sweep the map: a zombie in a beam is seen (stealth or fog) and takes more damage. */
  search?: Pt[];
  /** Lightning: strikes land on the scorch spots; a soldier near a strike is stunned unless a lightning rod is close. */
  storm?: { spots: Pt[]; rods: Pt[] };
  /** Open graves: a share of each wave climbs out of the nearest road to one of these instead of the road's start. */
  graves?: Pt[];
  /** Features only the upright painting has, and only the wide painting has (owner 2026-12-11: the two paintings put
   * their hills, buildings and trees in different places, and the rules must match the picture on screen). */
  upFeat?: MapFeat;
  wideFeat?: MapFeat;
}
/** A painting's own no-build areas, tall things and high ground (added to the map's shared ones). */
export interface MapFeat { blocks?: Block[]; tall?: Block[]; high?: Block[] }
/** Range for a soldier standing outside the lamplight on a dark map. */
export const DARK_RANGE = 0.75;
/** Map features' numbers: searchlight beam length, its half-angle and turn speed (radians a second), extra damage. */
export const SEARCH_LEN = 520, SEARCH_HALF = 0.22, SEARCH_SPIN = 0.55, SEARCH_DMG = 1.25;
/** Lightning: seconds between strikes, hit radius on the road, damage (levels, and share of a big one's health), how far
 * from a strike a soldier is stunned and for how long, and how close a lightning rod must be to protect it. */
export const STORM_EVERY = 7, STORM_R = 110, STORM_DMG = 25, STORM_BIG = 0.08, STORM_STUN_R = 170, STORM_STUN = 3, ROD_R = 260;
/** Share of each wave that climbs out of open graves. */
export const GRAVE_SHARE = 0.2;
/** Range on high ground. */
export const HIGH_RANGE = 1.2;

export const MAZES: MazeDef[] = [
  // ---------- The 50 maps (maps50.ts holds all but these two) ----------
  { id: 'acres', name: 'Sunny Acres', tier: 'Beginner', look: 'farm', theme: 'swamp', art: 'maps/acres', artWide: 'maps/acres-wide',
    upFeat: {"blocks":[{"kind":"water","poly":[[810,700],[880,655],[1000,650],[1000,910],[900,915],[820,850]]},{"kind":"rock","r":[365,260,80,90]},{"kind":"rock","r":[635,345,125,120]},{"kind":"stump","c":[45,70,80]},{"kind":"stump","c":[935,60,75]},{"kind":"stump","c":[955,1460,70]}],"tall":[{"kind":"wall","poly":[[440,250],[530,155],[700,155],[730,270],[720,470],[470,470]]},{"kind":"wall","r":[0,710,120,290]}],"high":[{"kind":"rock","poly":[[480,300],[575,180],[635,185],[680,240],[705,325],[650,395],[590,330]]},{"kind":"rock","poly":[[0,740],[60,735],[100,775],[110,820],[0,880]]}]},
    wideFeat: {"blocks":[{"kind":"water","poly":[[720,690],[780,650],[860,650],[880,760],[860,860],[760,870],[720,800]]},{"kind":"stump","c":[40,90,90]},{"kind":"stump","c":[930,80,90]},{"kind":"stump","c":[930,1540,80]},{"kind":"stump","c":[40,1530,70]}],"tall":[{"kind":"wall","poly":[[480,330],[540,250],[650,230],[760,280],[750,480],[690,560],[600,550],[460,530]]}],"high":[{"kind":"rock","poly":[[505,310],[580,260],[665,375],[590,430]]}]},
    paths: [[[-80, 640], [-39, 640], [4, 640], [50, 639], [90, 639], [133, 640], [177, 641], [226, 643], [266, 645], [308, 647], [350, 649], [391, 650], [440, 650], [489, 649], [537, 649], [586, 648], [632, 644], [675, 637], [713, 624], [754, 598], [785, 570], [813, 538], [836, 502], [854, 459], [861, 415], [857, 376], [846, 333], [829, 290], [806, 250], [778, 216], [746, 191], [706, 171], [659, 155], [618, 146], [576, 140], [536, 138], [489, 139], [445, 146], [400, 160], [356, 178], [315, 201], [280, 227], [250, 260], [235, 298], [232, 341], [236, 387], [244, 434], [250, 480], [256, 524], [265, 568], [274, 612], [283, 656], [290, 700], [294, 743], [295, 786], [296, 829], [297, 873], [300, 920], [302, 962], [304, 1006], [306, 1051], [310, 1096], [318, 1140], [330, 1180], [347, 1219], [367, 1259], [391, 1296], [417, 1330], [447, 1359], [487, 1383], [527, 1396], [573, 1404], [621, 1406], [668, 1402], [711, 1393], [753, 1372], [785, 1344], [814, 1308], [839, 1268], [857, 1225], [868, 1183], [868, 1136], [858, 1093], [839, 1049], [815, 1006], [785, 968], [753, 939], [710, 917], [667, 909], [619, 907], [569, 911], [521, 918], [478, 928], [433, 944], [391, 966], [353, 993], [318, 1024], [285, 1055], [255, 1087], [227, 1121], [201, 1158], [180, 1196], [162, 1234], [149, 1273], [138, 1315], [131, 1358], [130, 1398], [140, 1440], [163, 1477], [191, 1506], [226, 1530], [265, 1550], [307, 1561], [354, 1563], [398, 1558], [443, 1550], [489, 1540], [534, 1533], [577, 1528], [620, 1523], [664, 1516], [707, 1511], [754, 1510], [794, 1518], [830, 1542], [856, 1580], [873, 1617], [890, 1659], [900, 1680]]] },
  { id: 'junction', name: 'Hollow Hill Junction', tier: 'Advanced', look: 'farm', theme: 'swamp', art: 'maps/junction', artWide: 'maps/junction-wide',
    upFeat: {"blocks":[{"kind":"rock","r":[0,640,150,105]},{"kind":"rock","poly":[[120,760],[230,720],[280,770],[260,830],[150,845],[115,810]]},{"kind":"rock","r":[0,860,140,95]},{"kind":"rock","r":[905,760,95,95]},{"kind":"rock","r":[900,615,100,95]},{"kind":"rock","r":[865,875,105,90]},{"kind":"wall","r":[90,1530,160,70]},{"kind":"stump","c":[45,120,110]},{"kind":"stump","c":[45,520,75]},{"kind":"stump","c":[950,1020,70]},{"kind":"stump","c":[40,1020,60]},{"kind":"stump","c":[900,1560,100]}],"tall":[{"kind":"wall","r":[835,0,165,185]},{"kind":"stump","poly":[[575,800],[640,765],[740,770],[770,830],[720,895],[620,895],[575,860]]},{"kind":"wall","poly":[[400,400],[440,365],[490,385],[545,375],[620,430],[610,500],[500,550],[450,600],[400,575]]}],"high":[{"kind":"rock","poly":[[920,15],[1000,15],[1000,110],[965,100],[940,50]]},{"kind":"rock","poly":[[495,430],[550,405],[595,440],[500,480]]}]},
    wideFeat: {"blocks":[{"kind":"rock","r":[815,630,110,120]},{"kind":"rock","r":[725,785,110,110]},{"kind":"rock","r":[895,890,105,140]},{"kind":"rock","r":[50,640,90,120]},{"kind":"rock","r":[35,1000,80,110]},{"kind":"stump","c":[100,90,110]},{"kind":"stump","poly":[[600,0],[1000,0],[1000,320],[860,320],[780,200],[760,90],[600,80]]},{"kind":"stump","c":[950,600,70]},{"kind":"stump","r":[0,1110,70,180]},{"kind":"stump","r":[925,1030,75,330]},{"kind":"stump","c":[950,1550,90]}],"tall":[{"kind":"wall","r":[0,765,130,235]},{"kind":"wall","poly":[[330,525],[400,485],[555,485],[555,600],[480,620],[400,615]]}],"high":[{"kind":"rock","poly":[[0,800],[35,800],[50,880],[85,955],[75,985],[0,985]]},{"kind":"rock","r":[405,560,90,45]}]},
    paths: [[[500, -80], [500, 170], [230, 250], [200, 560], [300, 700], [500, 760], [500, 1515], [830, 1515], [850, 1300], [830, 1150], [170, 1150], [150, 1350], [170, 1560]],
      [[500, -80], [500, 170], [770, 250], [800, 560], [700, 700], [500, 760], [500, 1515], [830, 1515], [850, 1300], [830, 1150], [170, 1150], [150, 1350], [170, 1560]]],
    tunnels: [0, 1].flatMap((path) => [{ path, from: [500, 985] as Pt, to: [500, 1275] as Pt }, { path, from: [705, 1150] as Pt, to: [300, 1150] as Pt }]),
    routes: [[0, 1], [0], [0, 1], [1]],
    gates: [{ path: 0, at: [212, 410] }, { path: 1, at: [792, 450] }],
    train: { line: [[-160, 1440], [1160, 1440]], every: 22 },
    blocks: [{ kind: 'water', poly: [[-10, 345], [1010, 350], [1010, 440], [-10, 440]] }],
    high: [{ kind: 'rock', c: [500, 1135, 215] }] },
  ...MAZES50,
  // ---------- Legacy: replaced by the 50 maps, kept so old saves load ----------
  { id: 'oak', name: 'Old Oak', tier: 'Legacy', look: 'forest', theme: 'swamp', paths: [[[-80, 1400], [800, 1400], [880, 1300], [880, 350], [800, 250], [200, 250], [120, 350], [120, 1150], [700, 1150], [700, 450], [300, 450], [300, 950], [1080, 950]]],
    blocks: [{ kind: 'stump', c: [500, 700, 105] }] },
  { id: 'beach', name: "Dead Man's Beach", tier: 'Legacy', look: 'beach', theme: 'badlands', paths: [[[-80, 180], [560, 180], [620, 360], [300, 480], [230, 700], [560, 800], [600, 1000], [250, 1120], [200, 1320], [520, 1420], [560, 1560]]],
    blocks: [{ kind: 'water', poly: [[760, -10], [1010, -10], [1010, 1610], [800, 1610], [850, 1300], [760, 1000], [820, 700], [740, 400]] }] },
  { id: 'ring', name: 'Ring Road', tier: 'Legacy', look: 'street', theme: 'street', paths: [[[500, -80], [500, 420], [780, 560], [830, 820], [700, 1080], [460, 1140], [220, 1020], [170, 760], [300, 520], [540, 470], [720, 300], [900, 250], [1080, 250]]],
    blocks: [{ kind: 'water', c: [500, 800, 120] }] },
];

export interface Road { pts: Pt[]; cum: number[]; len: number }
export interface Maze { def: MazeDef; roads: Road[]; /** per road, the stretches under ground (road positions p0..p1) */ hid: [number, number][][];
  /** Per road, every PACE_STEP map units: the walking speed factor there (1 when the map has no fast or slow stretches). */
  pace?: Float32Array[];
  /** Per road, every PACE_STEP map units: 1 where the road is in fog. */
  fogAt?: Uint8Array[] }
const PACE_STEP = 10;
const built = new Map<string, Maze>();
/** Round each corner with a curve (quadratic), then sample the road every few units. */
function build(P: Pt[]): Road {
  const out: Pt[] = [], R = 90;
  const push = (p: Pt) => { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) out.push(p); };
  const seg = (x: Pt, y: Pt) => { const n = Math.max(1, Math.ceil(Math.hypot(y[0] - x[0], y[1] - x[1]) / 8)); for (let k = 1; k <= n; k++) push([x[0] + ((y[0] - x[0]) * k) / n, x[1] + ((y[1] - x[1]) * k) / n]); };
  push(P[0]);
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(R, d1 / 2, d2 / 2);
    if (!d1 || !d2) continue;
    const s: Pt = [b[0] + ((a[0] - b[0]) * r) / d1, b[1] + ((a[1] - b[1]) * r) / d1], e: Pt = [b[0] + ((c[0] - b[0]) * r) / d2, b[1] + ((c[1] - b[1]) * r) / d2];
    seg(out[out.length - 1], s);
    for (let k = 1; k <= 10; k++) { const t = k / 10, u = 1 - t; push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
  }
  seg(out[out.length - 1], P[P.length - 1]);
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, cum, len: cum[cum.length - 1] };
}
export const mazeDef = (id: string | undefined) => MAZES.find((m) => m.id === id);
/** The map to preselect: the last one played if a picker still offers it, else the first map. */
export const offeredMap = (id: string | undefined) => { const t = mazeDef(id)?.tier; return id && t && t !== 'Legacy' ? id : 'acres'; };
/** A maze map's roads (undefined for Rooftop Classic or an unknown map). */
export function maze(id: string | undefined): Maze | undefined {
  if (!id) return undefined;
  let m = built.get(id);
  if (!m) {
    const d = mazeDef(id); if (!d) return undefined;
    const roads = d.paths.map(build), hid: [number, number][][] = roads.map(() => []);
    for (const t of d.tunnels ?? []) {   // each end is the nearest point on that road (the second one further along)
      const r = roads[t.path]; if (!r) continue;
      const at = (pt: Pt, from: number) => { let bi = from, bd = Infinity; for (let i = from; i < r.pts.length; i++) { const dd = Math.hypot(r.pts[i][0] - pt[0], r.pts[i][1] - pt[1]); if (dd < bd - 0.01) { bd = dd; bi = i; } } return bi; };
      const a = at(t.from, 0), b = at(t.to, a + 1);
      hid[t.path].push([r.cum[a] / r.len, r.cum[b] / r.len]);
    }
    m = { def: d, roads, hid };
    if (d.pace || d.fog) {
      const sample = (r: Road, f: (x: number, y: number) => number) => { const n = Math.ceil(r.len / PACE_STEP) + 1, a = new Float32Array(n); for (let i = 0; i < n; i++) { const q = along(r, (i * PACE_STEP) / r.len); a[i] = f(q.x, q.y); } return a; };
      if (d.pace) m.pace = roads.map((r) => sample(r, (x, y) => { for (const b of d.pace!) if (inShapes([b], x, y, 0)) return b.k; return 1; }));
      if (d.fog) m.fogAt = roads.map((r) => Uint8Array.from(sample(r, (x, y) => (inShapes(d.fog, x, y, 0) ? 1 : 0))));
    }
    built.set(id, m);
  }
  return m;
}
/** Is road position p on road `path` under ground (in a tunnel)? */
export function inTunnel(m: Maze, path: number, p: number) { for (const [a, b] of m.hid[path] ?? []) if (p > a && p < b) return true; return false; }
/** The walking speed factor at road position p (fast and slow stretches). */
export function paceAt(m: Maze, path: number, p: number) { const a = m.pace?.[path]; if (!a) return 1; const r = m.roads[path]; return a[Math.max(0, Math.min(a.length - 1, Math.round((p * r.len) / PACE_STEP)))] ?? 1; }
/** Is road position p in fog? */
export function fogAt(m: Maze, path: number, p: number) { const a = m.fogAt?.[path]; if (!a) return false; const r = m.roads[path]; return !!a[Math.max(0, Math.min(a.length - 1, Math.round((p * r.len) / PACE_STEP)))]; }
/** Can a ground soldier at (ax, ay) see (bx, by)? Tall things in between block it (not one it stands in or on). */
export function sightClear(m: Maze, ax: number, ay: number, bx: number, by: number) {
  const T = tallOf(m); if (!T) return true;
  const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L / 14);
  for (const b of T) {
    if (inShapes([b], ax, ay, 4) || inShapes([b], bx, by, 0)) continue;
    for (let i = 1; i < n; i++) { const t = i / n; if (inShapes([b], ax + (bx - ax) * t, ay + (by - ay) * t, 0)) return false; }
  }
  return true;
}
/** Is wave w a flood wave on this map? */
export const flooded = (m: Maze, w: number) => !!m.def.flood && w > 0 && w % m.def.flood.every === 0;
/** Is (x, y) in the flood meadows? */
export const inFlood = (m: Maze, x: number, y: number, pad = 0) => inShapes(m.def.flood?.at, x, y, pad);
/** Is (x, y) in lamplight (or the map isn't dark)? */
export const inLight = (m: Maze, x: number, y: number) => !m.def.dark || inShapes(m.def.dark, x, y, 0);
/** True while the battlefield shows a map's wide painting, which puts its wrecks elsewhere (`clear.wide`). Set by the scene. */
let wideArt = false;
/** Returns true when the painting on screen changed (so cached sight lines and ranges must be worked out again). */
export function setWideArt(v: boolean) { const was = wideArt; wideArt = v; return was !== v; }
const featCache = new Map<string, Block[]>();
function feat(m: Maze, k: keyof MapFeat): Block[] | undefined {
  const own = (wideArt ? m.def.wideFeat : m.def.upFeat)?.[k], base = m.def[k];
  if (!own?.length) return base;
  const key = `${m.def.id}|${wideArt ? 1 : 0}|${k}`;
  let v = featCache.get(key); if (!v) featCache.set(key, (v = [...(base ?? []), ...own]));
  return v;
}
/** The map's high ground, tall things and no-build areas for the painting on screen. */
export const highOf = (m: Maze) => feat(m, 'high');
export const tallOf = (m: Maze) => feat(m, 'tall');
export const blocksOf = (m: Maze) => feat(m, 'blocks');
/** The clearable obstacles as painted in the picture on screen (same order in both paintings). */
export function clearList(m: Maze): Block[] { const c = m.def.clear; return !c ? [] : wideArt && c.wide ? c.wide : c.at; }
/** Which clearable obstacle (index) is at (x, y), if any. */
export function clearAt(m: Maze, x: number, y: number, pad = 0) { const A = clearList(m); for (let i = 0; i < A.length; i++) if (inShapes([A[i]], x, y, pad)) return i; return -1; }
/** A shape's centre and rough radius (for drawing marks on it). */
export function shapeMid(b: Block): [number, number, number] {
  if (b.c) return [b.c[0], b.c[1], b.c[2]];
  if (b.r) return [b.r[0] + b.r[2] / 2, b.r[1] + b.r[3] / 2, Math.max(b.r[2], b.r[3]) / 2];
  const P = b.poly ?? [[0, 0]], xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2];
}
/** Which roads are open on wave w (every road on a map without switching routes). */
export function openRoads(m: Maze, w: number): number[] {
  const R = m.def.routes; return R?.length ? R[(Math.max(1, w) - 1) % R.length] : m.roads.map((_, i) => i);
}
/** Is (x, y) on high ground? */
export function onHigh(m: Maze, x: number, y: number) { return inShapes(highOf(m), x, y, 0); }
/** Where road position p is on a road, the road's direction there. */
export function along(r: Road, p: number): { x: number; y: number; dx: number; dy: number } {
  const s = Math.max(0, Math.min(1, p)) * r.len;
  let lo = 0, hi = r.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (r.cum[mid] <= s) lo = mid; else hi = mid; }
  const a = r.pts[lo], b = r.pts[hi], seg = r.cum[hi] - r.cum[lo] || 1, t = (s - r.cum[lo]) / seg;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / seg, dy: (b[1] - a[1]) / seg };
}
/** A road position and lane on road `path` as a map point. */
export function roadPoint(m: Maze, path: number, p: number, l: number): Pt {
  const a = along(m.roads[path] ?? m.roads[0], p);
  return [a.x - a.dy * l * ROAD_HW * 0.8, a.y + a.dx * l * ROAD_HW * 0.8];
}
/** The nearest road point to (x, y): which road, its road position p, lane l and the distance. */
export function nearest(m: Maze, x: number, y: number, open = false): { path: number; p: number; l: number; d: number } {
  let best = { path: 0, p: 0, l: 0, d: Infinity };
  m.roads.forEach((r, path) => {
    let bd = Infinity, bi = 0, bt = 0;
    const hid = open ? m.hid[path] ?? [] : [];
    for (let i = 0; i < r.pts.length - 1; i++) {
      if (hid.length && inTunnel(m, path, r.cum[i] / r.len) && inTunnel(m, path, r.cum[i + 1] / r.len)) continue;   // under ground
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2)), d = (x - ax - vx * t) ** 2 + (y - ay - vy * t) ** 2;
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    if (Math.sqrt(bd) < best.d) {
      const p = (r.cum[bi] + (r.cum[bi + 1] - r.cum[bi]) * bt) / r.len, a = along(r, p), side = (x - a.x) * -a.dy + (y - a.y) * a.dx;
      best = { path, p, l: Math.max(-1, Math.min(1, side / (ROAD_HW * 0.8))), d: Math.sqrt(bd) };
    }
  });
  return best;
}
/** Is (x, y) inside a no-build area? */
export function blocked(m: Maze, x: number, y: number, pad = 0): boolean {
  if (m.def.train) { const [[ax, ay], [bx, by]] = m.def.train.line, vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2)); if (Math.hypot(x - ax - vx * t, y - ay - vy * t) < 34 + pad) return true; }   // the railway
  if (inShapes(blocksOf(m), x, y, pad)) return true;
  return inShapes(tallOf(m), x, y, pad) && !onHigh(m, x, y);   // tall things can't be stood in (a flat roof that is high ground can)
}
export function inShapes(list: Block[] | undefined, x: number, y: number, pad: number): boolean {
  for (const b of list ?? []) {
    if (b.c && Math.hypot(x - b.c[0], y - b.c[1]) < b.c[2] + pad) return true;
    if (b.r && x > b.r[0] - pad && x < b.r[0] + b.r[2] + pad && y > b.r[1] - pad && y < b.r[1] + b.r[3] + pad) return true;
    if (b.poly) { let inside = false; const P = b.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside; } if (inside) return true; }
  }
  return false;
}
/** The co-op build zone of a map point: the map split into one zone per player (2: top/bottom, 3: thirds, 4: quarters). */
export function zoneOf(x: number, y: number, players: number) {
  if (players <= 1) return 0;
  if (players === 4) return (y < MH / 2 ? 0 : 2) + (x < MW / 2 ? 0 : 1);
  return Math.min(players - 1, Math.floor((y / MH) * players));
}
/** The rectangles of each zone (for drawing them). */
export function zoneRects(players: number): [number, number, number, number][] {
  if (players <= 1) return [[0, 0, MW, MH]];
  if (players === 4) return [[0, 0, MW / 2, MH / 2], [MW / 2, 0, MW / 2, MH / 2], [0, MH / 2, MW / 2, MH / 2], [MW / 2, MH / 2, MW / 2, MH / 2]];
  return Array.from({ length: players }, (_, k) => [0, (MH * k) / players, MW, MH / players]);
}
/** Is (x, y) open ground: on the map, off every road and no-build area, and not on top of another soldier? */
export function spotFree(m: Maze, x: number, y: number, others: number[], cleared: number[] = []): boolean {
  if (x < SPOT_R || x > MW - SPOT_R || y < SPOT_R + 10 || y > MH - SPOT_R) return false;
  if (nearest(m, x, y, true).d < ROAD_HW + SPOT_R * 0.6 || blocked(m, x, y, SPOT_R * 0.5)) return false;
  if (m.def.land && !inShapes(m.def.land, x, y, -SPOT_R * 0.5)) return false;
  const c = clearAt(m, x, y, SPOT_R * 0.5); if (c >= 0 && !cleared.includes(c)) return false;   // a wreck still in the way
  return others.every((s) => { if (!isSpot(s)) return true; const [ox, oy] = slotSpot(s); return Math.hypot(ox - x, oy - y) >= SPOT_R * 2; });
}
