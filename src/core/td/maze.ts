// Maze maps: winding roads across a portrait map, soldiers placed freely on the ground beside them (circular range).
// Rules only (no rendering), so a co-op host can run them: the roads' shapes, where a road position is, what's on a
// road or in a no-build area, where soldiers may stand, and the co-op build zones.
//
// Coordinates are map units: the map is MW × MH (portrait). A map has 1–4 roads; a zombie walks one of them (its
// `path`), with road position p (0 = where it comes in, 1 = the barricade) and lane l (−1…1 across the road), so
// targeting, leaks, gadgets and the co-op snapshots work as on the straight road; only drawing and distances change.
import type { GroundTheme } from '../../game/art.ts';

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
export type Tier = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export const TIERS: Tier[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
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
}
/** Range on high ground. */
export const HIGH_RANGE = 1.2;

/** A spiral of corner points around (cx, cy), from radius r0 to r1 over `turns` turns, starting at angle a0. */
function spiral(cx: number, cy: number, r0: number, r1: number, turns: number, a0: number, steps = 12): Pt[] {
  const out: Pt[] = [], n = Math.round(turns * steps);
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; out.push([Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 1.45)]); }
  return out;
}
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [MW - x, y]);

export const MAZES: MazeDef[] = [
  // ---------- New maps (painted, with tunnels, switching routes, hazards and high ground) ----------
  { id: 'acres', name: 'Sunny Acres', tier: 'Beginner', look: 'farm', theme: 'swamp', art: 'maps/acres', artWide: 'maps/acres-wide',
    paths: [[[-80, 640], [-39, 640], [4, 640], [50, 639], [90, 639], [133, 640], [177, 641], [226, 643], [266, 645], [308, 647], [350, 649], [391, 650], [440, 650], [489, 649], [537, 649], [586, 648], [632, 644], [675, 637], [713, 624], [754, 598], [785, 570], [813, 538], [836, 502], [854, 459], [861, 415], [857, 376], [846, 333], [829, 290], [806, 250], [778, 216], [746, 191], [706, 171], [659, 155], [618, 146], [576, 140], [536, 138], [489, 139], [445, 146], [400, 160], [356, 178], [315, 201], [280, 227], [250, 260], [235, 298], [232, 341], [236, 387], [244, 434], [250, 480], [256, 524], [265, 568], [274, 612], [283, 656], [290, 700], [294, 743], [295, 786], [296, 829], [297, 873], [300, 920], [302, 962], [304, 1006], [306, 1051], [310, 1096], [318, 1140], [330, 1180], [347, 1219], [367, 1259], [391, 1296], [417, 1330], [447, 1359], [487, 1383], [527, 1396], [573, 1404], [621, 1406], [668, 1402], [711, 1393], [753, 1372], [785, 1344], [814, 1308], [839, 1268], [857, 1225], [868, 1183], [868, 1136], [858, 1093], [839, 1049], [815, 1006], [785, 968], [753, 939], [710, 917], [667, 909], [619, 907], [569, 911], [521, 918], [478, 928], [433, 944], [391, 966], [353, 993], [318, 1024], [285, 1055], [255, 1087], [227, 1121], [201, 1158], [180, 1196], [162, 1234], [149, 1273], [138, 1315], [131, 1358], [130, 1398], [140, 1440], [163, 1477], [191, 1506], [226, 1530], [265, 1550], [307, 1561], [354, 1563], [398, 1558], [443, 1550], [489, 1540], [534, 1533], [577, 1528], [620, 1523], [664, 1516], [707, 1511], [754, 1510], [794, 1518], [830, 1542], [856, 1580], [873, 1617], [890, 1659], [900, 1680]]] },
  { id: 'junction', name: 'Hollow Hill Junction', tier: 'Advanced', look: 'farm', theme: 'swamp', art: 'maps/junction', artWide: 'maps/junction-wide',
    paths: [[[500, -80], [500, 170], [230, 250], [200, 560], [300, 700], [500, 760], [500, 1515], [830, 1515], [850, 1300], [830, 1150], [170, 1150], [150, 1350], [170, 1560]],
      [[500, -80], [500, 170], [770, 250], [800, 560], [700, 700], [500, 760], [500, 1515], [830, 1515], [850, 1300], [830, 1150], [170, 1150], [150, 1350], [170, 1560]]],
    tunnels: [0, 1].flatMap((path) => [{ path, from: [500, 985] as Pt, to: [500, 1275] as Pt }, { path, from: [705, 1150] as Pt, to: [300, 1150] as Pt }]),
    routes: [[0, 1], [0], [0, 1], [1]],
    gates: [{ path: 0, at: [212, 410], atWide: [200, 403] }, { path: 1, at: [792, 450], atWide: [784, 411] }],
    train: { line: [[-160, 1440], [1160, 1440]], every: 22 },
    blocks: [{ kind: 'water', poly: [[-10, 345], [1010, 350], [1010, 440], [-10, 440]] }],
    high: [{ kind: 'rock', c: [500, 1135, 215] }, { kind: 'rock', c: [500, 531, 110] }] },
  // ---------- Beginner: one long road ----------
  { id: 'street', name: 'Main Street', tier: 'Beginner', look: 'street', theme: 'street', paths: [[[-80, 150], [820, 150], [820, 430], [180, 430], [180, 710], [820, 710], [820, 990], [180, 990], [180, 1270], [820, 1270], [820, 1470], [500, 1470], [500, 1560]]] },
  { id: 'swamp', name: 'The Swamp', tier: 'Beginner', look: 'swamp', theme: 'swamp', paths: [[[-80, 260], [320, 220], [570, 360], [480, 610], [190, 730], [220, 990], [510, 1090], [790, 960], [870, 1210], [650, 1410], [330, 1480], [180, 1560]]],
    blocks: [{ kind: 'water', poly: [[640, 520], [820, 470], [930, 600], [880, 780], [700, 760]] }, { kind: 'water', poly: [[60, 1160], [230, 1240], [200, 1380], [50, 1360]] }] },
  { id: 'cemetery', name: 'Cemetery Lawn', tier: 'Beginner', look: 'graveyard', theme: 'swamp', paths: [[[-80, 200], [200, 200], [200, 1350], [800, 1350], [800, 500], [350, 500], [350, 1150], [650, 1150], [650, 700], [500, 700], [500, 1560]]],
    blocks: [{ kind: 'grave', c: [500, 300, 34] }, { kind: 'grave', c: [700, 300, 34] }, { kind: 'grave', c: [900, 420, 34] }, { kind: 'grave', c: [500, 920, 30] }, { kind: 'grave', c: [80, 820, 34] }, { kind: 'grave', c: [920, 1000, 34] }] },
  { id: 'oak', name: 'Old Oak', tier: 'Beginner', look: 'forest', theme: 'swamp', paths: [[[-80, 1400], [800, 1400], [880, 1300], [880, 350], [800, 250], [200, 250], [120, 350], [120, 1150], [700, 1150], [700, 450], [300, 450], [300, 950], [1080, 950]]],
    blocks: [{ kind: 'stump', c: [500, 700, 105] }] },
  { id: 'corn', name: 'Corn Maze', tier: 'Beginner', look: 'farm', theme: 'badlands', paths: [[[-80, 110], [880, 110], [880, 310], [120, 310], [120, 510], [880, 510], [880, 710], [120, 710], [120, 910], [880, 910], [880, 1110], [120, 1110], [120, 1310], [880, 1310], [880, 1490], [500, 1490], [500, 1560]]] },
  { id: 'beach', name: "Dead Man's Beach", tier: 'Beginner', look: 'beach', theme: 'badlands', paths: [[[-80, 180], [560, 180], [620, 360], [300, 480], [230, 700], [560, 800], [600, 1000], [250, 1120], [200, 1320], [520, 1420], [560, 1560]]],
    blocks: [{ kind: 'water', poly: [[760, -10], [1010, -10], [1010, 1610], [800, 1610], [850, 1300], [760, 1000], [820, 700], [740, 400]] }] },
  // ---------- Intermediate: tighter, or split across two roads ----------
  { id: 'chem', name: 'Chem Works', tier: 'Intermediate', look: 'chem', theme: 'chem', paths: [[[500, -80], [500, 170], [860, 170], [860, 1440], [140, 1440], [140, 360], [680, 360], [680, 1240], [320, 1240], [320, 570], [500, 570], [500, 940]]],
    blocks: [{ kind: 'water', c: [500, 1080, 70] }] },
  { id: 'badlands', name: 'Badlands Quarry', tier: 'Intermediate', look: 'badlands', theme: 'badlands', paths: [[[1080, 210], [150, 210], [150, 520], [850, 520], [850, 840], [150, 840], [150, 1160], [850, 1160], [850, 1460], [500, 1460], [500, 1560]]],
    blocks: [{ kind: 'rock', c: [500, 365, 60] }, { kind: 'rock', c: [500, 1000, 60] }] },
  { id: 'neon', name: 'Neon District', tier: 'Intermediate', look: 'neon', theme: 'neon', paths: [[[-80, 1400], [300, 1400], [300, 1050], [700, 1050], [700, 1400], [880, 1400], [880, 700], [150, 700], [150, 350], [600, 350], [600, 120], [930, 120]]] },
  { id: 'ring', name: 'Ring Road', tier: 'Intermediate', look: 'street', theme: 'street', paths: [[[500, -80], [500, 420], [780, 560], [830, 820], [700, 1080], [460, 1140], [220, 1020], [170, 760], [300, 520], [540, 470], [720, 300], [900, 250], [1080, 250]]],
    blocks: [{ kind: 'water', c: [500, 800, 120] }] },
  { id: 'crevasse', name: 'Frozen Crevasse', tier: 'Intermediate', look: 'snow', theme: 'street', paths: [[[-80, 700], [250, 600], [400, 300], [650, 250], [800, 450], [700, 750], [400, 850], [300, 1100], [500, 1350], [800, 1300], [930, 1160]]],
    blocks: [{ kind: 'water', poly: [[40, 1200], [180, 1180], [230, 1400], [60, 1520]] }, { kind: 'water', poly: [[820, 650], [960, 620], [960, 900], [860, 960]] }] },
  { id: 'carnival', name: 'Carnival Row', tier: 'Advanced', look: 'carnival', theme: 'neon', paths: [[[300, -80], [300, 500], [150, 700], [150, 1100], [300, 1300], [300, 1560]], mirror([[300, -80], [300, 500], [150, 700], [150, 1100], [300, 1300], [300, 1560]])],
    blocks: [{ kind: 'tent', c: [500, 450, 70] }, { kind: 'tent', c: [500, 1150, 70] }] },
  { id: 'clock', name: 'The Clockworks', tier: 'Intermediate', look: 'factory', theme: 'scrapyard', paths: [[[1080, 800], ...spiral(500, 800, 420, 90, 2.25, 0)]],
    blocks: [{ kind: 'pillar', c: [500, 800, 50] }] },
  // ---------- Advanced: several roads, crossings ----------
  { id: 'hive', name: 'The Hive', tier: 'Advanced', look: 'hive', theme: 'hive', paths: [[[200, -80], [200, 450], [800, 1050], [800, 1350], [500, 1480], [200, 1350], [200, 1050], [800, 450], [800, 260], [930, 260]]] },
  { id: 'tour', name: 'City Tour', tier: 'Advanced', look: 'street', theme: 'street', paths: [[[1080, 1300], [620, 1300], [380, 1460], [140, 1260], [240, 920], [640, 960], [860, 660], [720, 360], [380, 300], [180, 420], [140, 160], [70, 120]]] },
  { id: 'moon', name: 'Moon Base', tier: 'Advanced', look: 'moon', theme: 'scrapyard', paths: [[[500, -80], [500, 250], [200, 400], [180, 700], [500, 820], [820, 950], [800, 1250], [500, 1380], [500, 1560]]],
    blocks: [{ kind: 'crater', c: [760, 360, 110] }, { kind: 'crater', c: [260, 1120, 120] }, { kind: 'crater', c: [520, 600, 60] }, { kind: 'crater', c: [600, 1150, 55] }] },
  { id: 'manor', name: 'Midnight Manor', tier: 'Advanced', look: 'castle', theme: 'hive', paths: [[[150, -80], [150, 500], [400, 500], [400, 900], [150, 900], [150, 1300], [500, 1400], [500, 1560]], mirror([[150, -80], [150, 500], [400, 500], [400, 900], [150, 900], [150, 1300], [500, 1400], [500, 1560]])],
    blocks: [{ kind: 'wall', r: [460, 200, 80, 900] }] },
  { id: 'crossroads', name: 'Crossroads', tier: 'Expert', look: 'badlands', theme: 'badlands',
    paths: [[[500, -80], [500, 300], [330, 480], [500, 640], [500, 800]], [[1080, 800], [780, 800], [660, 640], [500, 800]], [[500, 1680], [500, 1300], [670, 1120], [500, 960], [500, 800]], [[-80, 800], [220, 800], [340, 960], [500, 800]]],
    blocks: [{ kind: 'rock', c: [200, 330, 80] }, { kind: 'rock', c: [800, 1270, 80] }] },
  // ---------- Expert: short roads, little room ----------
  { id: 'scrapyard', name: 'The Scrapyard', tier: 'Expert', look: 'scrapyard', theme: 'scrapyard', paths: [[[-80, 800], [300, 800], [380, 470], [620, 1130], [700, 800], [930, 800]]],
    blocks: [{ kind: 'rock', c: [150, 400, 90] }, { kind: 'rock', c: [850, 1250, 90] }] },
  { id: 'xmarks', name: 'X Marks the Spot', tier: 'Expert', look: 'beach', theme: 'badlands', paths: [[[-80, 250], [400, 700], [600, 900], [930, 1350]], [[1080, 250], [600, 700], [400, 900], [70, 1350]]],
    blocks: [{ kind: 'water', poly: [[-10, 1450], [1010, 1450], [1010, 1610], [-10, 1610]] }, { kind: 'water', poly: [[-10, -10], [1010, -10], [1010, 120], [-10, 120]] }] },
  { id: 'hellmouth', name: 'Hellmouth', tier: 'Expert', look: 'lava', theme: 'hive', paths: [[[500, -80], [500, 500], [300, 700], [500, 900], [700, 1100], [500, 1300], [500, 1560]]],
    blocks: [{ kind: 'lava', poly: [[-10, -10], [380, -10], [380, 380], [140, 560], [-10, 560]] }, { kind: 'lava', poly: [[620, -10], [1010, -10], [1010, 700], [760, 700], [620, 420]] }, { kind: 'lava', poly: [[-10, 1000], [300, 1000], [380, 1300], [-10, 1610]] }, { kind: 'lava', poly: [[1010, 1250], [820, 1300], [700, 1610], [1010, 1610]] }] },
  { id: 'puddles', name: 'Blood Puddles', tier: 'Expert', look: 'graveyard', theme: 'hive',
    paths: [[[-80, 400], [300, 520], [500, 900], [500, 1400]], [[500, -80], [500, 500], [500, 900], [500, 1400]], [[1080, 400], [700, 520], [500, 900], [500, 1400]]],
    blocks: [{ kind: 'water', c: [220, 1050, 90] }, { kind: 'water', c: [780, 1050, 90] }, { kind: 'water', c: [250, 200, 70] }, { kind: 'water', c: [750, 200, 70] }] },
  { id: 'killing', name: 'Killing Floor', tier: 'Expert', look: 'factory', theme: 'scrapyard', paths: [[[-80, 800], [250, 800], [250, 500], [750, 500], [750, 1100], [930, 1100]]],
    blocks: [{ kind: 'pillar', r: [120, 200, 90, 90] }, { kind: 'pillar', r: [450, 180, 90, 90] }, { kind: 'pillar', r: [800, 220, 90, 90] }, { kind: 'pillar', r: [450, 700, 90, 90] }, { kind: 'pillar', r: [120, 1100, 90, 90] }, { kind: 'pillar', r: [450, 1250, 90, 90] }, { kind: 'pillar', r: [800, 1350, 90, 90] }] },
];

export interface Road { pts: Pt[]; cum: number[]; len: number }
export interface Maze { def: MazeDef; roads: Road[]; /** per road, the stretches under ground (road positions p0..p1) */ hid: [number, number][][] }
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
    m = { def: d, roads, hid }; built.set(id, m);
  }
  return m;
}
/** Is road position p on road `path` under ground (in a tunnel)? */
export function inTunnel(m: Maze, path: number, p: number) { for (const [a, b] of m.hid[path] ?? []) if (p > a && p < b) return true; return false; }
/** Which roads are open on wave w (every road on a map without switching routes). */
export function openRoads(m: Maze, w: number): number[] {
  const R = m.def.routes; return R?.length ? R[(Math.max(1, w) - 1) % R.length] : m.roads.map((_, i) => i);
}
/** Is (x, y) on high ground? */
export function onHigh(m: Maze, x: number, y: number) { return inShapes(m.def.high, x, y, 0); }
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
  return inShapes(m.def.blocks, x, y, pad);
}
function inShapes(list: Block[] | undefined, x: number, y: number, pad: number): boolean {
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
export function spotFree(m: Maze, x: number, y: number, others: number[]): boolean {
  if (x < SPOT_R || x > MW - SPOT_R || y < SPOT_R + 10 || y > MH - SPOT_R) return false;
  if (nearest(m, x, y, true).d < ROAD_HW + SPOT_R * 0.6 || blocked(m, x, y, SPOT_R * 0.5)) return false;
  return others.every((s) => { if (!isSpot(s)) return true; const [ox, oy] = slotSpot(s); return Math.hypot(ox - x, oy - y) >= SPOT_R * 2; });
}
