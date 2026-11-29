// Maze maps: a winding road across a portrait map, soldiers placed freely on the ground beside it (circular range).
// Rules only (no rendering), so a co-op host can run them: the road's shape, where a road position is, what's on the
// road, where soldiers may stand, and the co-op build zones.
//
// Coordinates are map units: the map is MW × MH (portrait). A zombie's road position p (0 = where it comes in,
// 1 = the barricade) and lane l (−1…1 across the road) stay as on the straight road, so targeting, leaks, gadgets and
// the co-op snapshots work the same; only drawing and distances change.
import type { MapId } from './data.ts';

export const MW = 1000, MH = 1600;
/** Half the road's width. */
export const ROAD_HW = 46;
/** A soldier's footprint (no two closer than twice this). */
export const SPOT_R = 24;
/** Range: a soldier's range stat × this many map units is the radius of its circle (0.95 and up covers the map). */
export const RANGE_UNITS = 520;
/** Splash and multi-hit distances were fractions of the straight road; on a maze they're this many map units each. */
export const DIST_UNITS = 1000;
/** A placed soldier on a maze map: slot = MAZE_SLOT + x × 2000 + y (whole map units). */
export const MAZE_SLOT = 100000;
export const spotSlot = (x: number, y: number) => MAZE_SLOT + Math.round(Math.max(0, Math.min(MW, x))) * 2000 + Math.round(Math.max(0, Math.min(MH, y)));
export const slotSpot = (slot: number): [number, number] => { const v = slot - MAZE_SLOT; return [Math.floor(v / 2000), v % 2000]; };
export const isSpot = (slot: number) => slot >= MAZE_SLOT;

type Pt = [number, number];
export interface MazeDef { id: MapId; name: string; pts: Pt[]; difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' }
/** The road of each maze map, as corner points (corners are rounded). It starts off the map and ends at the barricade. */
export const MAZES: MazeDef[] = [
  { id: 'street', name: 'Main Street', difficulty: 'Beginner', pts: [[-80, 150], [820, 150], [820, 430], [180, 430], [180, 710], [820, 710], [820, 990], [180, 990], [180, 1270], [820, 1270], [820, 1470], [500, 1470], [500, 1560]] },
  { id: 'chem', name: 'Chem Works', difficulty: 'Intermediate', pts: [[500, -80], [500, 170], [860, 170], [860, 1440], [140, 1440], [140, 360], [680, 360], [680, 1240], [320, 1240], [320, 570], [500, 570], [500, 940]] },
  { id: 'swamp', name: 'The Swamp', difficulty: 'Beginner', pts: [[-80, 260], [320, 220], [570, 360], [480, 610], [190, 730], [220, 990], [510, 1090], [790, 960], [870, 1210], [650, 1410], [330, 1480], [180, 1560]] },
  { id: 'badlands', name: 'Badlands Quarry', difficulty: 'Intermediate', pts: [[1080, 210], [150, 210], [150, 520], [850, 520], [850, 840], [150, 840], [150, 1160], [850, 1160], [850, 1460], [500, 1460], [500, 1560]] },
  { id: 'hive', name: 'The Hive', difficulty: 'Advanced', pts: [[200, -80], [200, 450], [800, 1050], [800, 1350], [500, 1480], [200, 1350], [200, 1050], [800, 450], [800, 260], [930, 260]] },
  { id: 'neon', name: 'Neon District', difficulty: 'Intermediate', pts: [[-80, 1400], [300, 1400], [300, 1050], [700, 1050], [700, 1400], [880, 1400], [880, 700], [150, 700], [150, 350], [600, 350], [600, 120], [930, 120]] },
  { id: 'scrapyard', name: 'The Scrapyard', difficulty: 'Expert', pts: [[-80, 800], [300, 800], [380, 470], [620, 1130], [700, 800], [930, 800]] },
  { id: 'tour', name: 'City Tour', difficulty: 'Advanced', pts: [[1080, 1300], [620, 1300], [380, 1460], [140, 1260], [240, 920], [640, 960], [860, 660], [720, 360], [380, 300], [180, 420], [140, 160], [70, 120]] },
];

export interface Road { def: MazeDef; pts: Pt[]; cum: number[]; len: number }
const roads = new Map<MapId, Road>();
/** Round each corner with an arc-like curve (quadratic), then sample the road every few units. */
function build(def: MazeDef): Road {
  const P = def.pts, out: Pt[] = [], R = 90;
  const push = (p: Pt) => { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) out.push(p); };
  push(P[0]);
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(R, d1 / 2, d2 / 2);
    const s: Pt = [b[0] + ((a[0] - b[0]) * r) / d1, b[1] + ((a[1] - b[1]) * r) / d1], e: Pt = [b[0] + ((c[0] - b[0]) * r) / d2, b[1] + ((c[1] - b[1]) * r) / d2];
    // straight up to the corner, then a curve through it
    const seg = (x: Pt, y: Pt) => { const n = Math.max(1, Math.ceil(Math.hypot(y[0] - x[0], y[1] - x[1]) / 8)); for (let k = 1; k <= n; k++) push([x[0] + ((y[0] - x[0]) * k) / n, x[1] + ((y[1] - x[1]) * k) / n]); };
    seg(out[out.length - 1], s);
    for (let k = 1; k <= 10; k++) { const t = k / 10, u = 1 - t; push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
  }
  const last = P[P.length - 1], prev = out[out.length - 1], n = Math.max(1, Math.ceil(Math.hypot(last[0] - prev[0], last[1] - prev[1]) / 8));
  for (let k = 1; k <= n; k++) push([prev[0] + ((last[0] - prev[0]) * k) / n, prev[1] + ((last[1] - prev[1]) * k) / n]);
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { def, pts: out, cum, len: cum[cum.length - 1] };
}
export const mazeDef = (id: MapId | undefined) => MAZES.find((m) => m.id === id);
export function road(id: MapId): Road | undefined {
  let r = roads.get(id);
  if (!r) { const d = mazeDef(id); if (!d) return undefined; r = build(d); roads.set(id, r); }
  return r;
}
/** Where road position p is, the road's direction there, and its left-hand normal. */
export function along(r: Road, p: number): { x: number; y: number; dx: number; dy: number } {
  const s = Math.max(0, Math.min(1, p)) * r.len;
  let lo = 0, hi = r.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (r.cum[mid] <= s) lo = mid; else hi = mid; }
  const a = r.pts[lo], b = r.pts[hi], seg = r.cum[hi] - r.cum[lo] || 1, t = (s - r.cum[lo]) / seg;
  const dx = (b[0] - a[0]) / seg, dy = (b[1] - a[1]) / seg;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx, dy };
}
/** A road position and lane as a map point. */
export function roadPoint(r: Road, p: number, l: number): Pt {
  const a = along(r, p);
  return [a.x - a.dy * l * ROAD_HW * 0.8, a.y + a.dx * l * ROAD_HW * 0.8];
}
/** The nearest point of the road to (x, y): its road position p, lane l and distance. */
export function nearest(r: Road, x: number, y: number): { p: number; l: number; d: number } {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2)), qx = ax + vx * t, qy = ay + vy * t, d = (x - qx) ** 2 + (y - qy) ** 2;
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const s = r.cum[bi] + (r.cum[bi + 1] - r.cum[bi]) * bt, p = s / r.len, a = along(r, p);
  const side = (x - a.x) * -a.dy + (y - a.y) * a.dx;   // signed distance along the normal
  return { p, l: Math.max(-1, Math.min(1, side / (ROAD_HW * 0.8))), d: Math.sqrt(best) };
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
/** Is (x, y) open ground: on the map, off the road and not on top of another soldier (`others` are slot numbers)? */
export function spotFree(r: Road, x: number, y: number, others: number[]): boolean {
  if (x < SPOT_R || x > MW - SPOT_R || y < SPOT_R + 10 || y > MH - SPOT_R) return false;
  if (nearest(r, x, y).d < ROAD_HW + SPOT_R * 0.6) return false;
  return others.every((s) => { if (!isSpot(s)) return true; const [ox, oy] = slotSpot(s); return Math.hypot(ox - x, oy - y) >= SPOT_R * 2; });
}
