// Drawing a maze map: the themed ground, props beside the road, the winding road itself (kerbs, worn tarmac, centre
// line) and the barricade at its end. Drawn once per map, look and screen size, in map units through the view transform.
import { MOODS, noise, rng } from './city.ts';
import type { GroundTheme } from './art.ts';
import { MW, MH, ROAD_HW, along, nearest, type Road } from '../core/td/maze.ts';

export interface MazeView { k: number; rot: boolean; ox: number; oy: number }
const hex = (c: string, t: number) => {
  const x = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
  return `rgb(${x.map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)).join(',')})`;
};
/** Ground colours per look (the street look's verge is the base; these push each look its own way). */
const GROUND: Record<GroundTheme, [string, string]> = {
  street: ['#4a4c52', '#3c3e44'], chem: ['#3e4a3a', '#2f3a2c'], swamp: ['#3c4630', '#2c3424'], badlands: ['#7a6448', '#64503a'],
  hive: ['#43384e', '#33293e'], neon: ['#2c2a3c', '#201f2e'], scrapyard: ['#55493e', '#43392f'],
};

export function drawMaze(r: Road, theme: GroundTheme, W: number, H: number, v: MazeView): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, m = MOODS[theme] ?? MOODS.street, [g1, g2] = GROUND[theme] ?? GROUND.street, R = rng(4242 + r.len);
  g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H);   // around the map (letterbox)
  if (v.rot) g.setTransform(0, v.k, v.k, 0, v.ox, v.oy); else g.setTransform(v.k, 0, 0, v.k, v.ox, v.oy);
  // ground with a soft texture and darker patches
  const grd = g.createLinearGradient(0, 0, MW, MH); grd.addColorStop(0, g1); grd.addColorStop(1, g2);
  g.fillStyle = grd; g.fillRect(0, 0, MW, MH);
  g.globalAlpha = 0.18; g.fillStyle = g.createPattern(noise(), 'repeat')!; g.fillRect(0, 0, MW, MH); g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.08})`; g.beginPath(); g.ellipse(R() * MW, R() * MH, 40 + R() * 120, 30 + R() * 80, R() * 3, 0, Math.PI * 2); g.fill(); }
  // props on open ground: puddles, rubble, crates, barrels, tufts (never on the road)
  const free = (x: number, y: number, pad: number) => nearest(r, x, y).d > ROAD_HW + pad;
  for (let i = 0; i < 70; i++) {
    const x = R() * MW, y = R() * MH, kind = R();
    if (!free(x, y, 30)) continue;
    if (kind < 0.18 && m.puddle) { g.fillStyle = m.puddle; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y, 24 + R() * 30, 12 + R() * 14, R() * 3, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      if (m.puddleGlow) { g.fillStyle = `rgba(255,255,255,${m.puddleGlow * 0.25})`; g.beginPath(); g.ellipse(x - 6, y - 3, 8, 3, 0, 0, Math.PI * 2); g.fill(); } }
    else if (kind < 0.42) { for (let k = 0; k < 5; k++) { g.fillStyle = hex(g2, -0.25 + R() * 0.2); g.fillRect(x + (R() - 0.5) * 30, y + (R() - 0.5) * 20, 4 + R() * 7, 3 + R() * 5); } }
    else if (kind < 0.6) { g.fillStyle = '#6a5038'; g.fillRect(x - 13, y - 11, 26, 22); g.strokeStyle = '#3a2a1c'; g.lineWidth = 2; g.strokeRect(x - 13, y - 11, 26, 22); g.beginPath(); g.moveTo(x - 13, y - 11); g.lineTo(x + 13, y + 11); g.stroke(); }
    else if (kind < 0.74) { g.fillStyle = m.accent; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x, y, 11, 13, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 3, 11, 4, 0, 0, Math.PI * 2); g.stroke(); }
    else { g.strokeStyle = hex(theme === 'badlands' ? '#9a8a50' : '#4f6a38', R() * 0.2); g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 3 - 6, y + 6); g.lineTo(x + k * 3 - 6 + (R() - 0.5) * 6, y - 6 - R() * 6); g.stroke(); } }
  }
  // the road: shadow, kerb, tarmac, worn middle, centre line
  const path = () => { g.beginPath(); r.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  path(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = ROAD_HW * 2 + 18; g.stroke();
  path(); g.strokeStyle = hex(m.verge, 0.12); g.lineWidth = ROAD_HW * 2 + 10; g.stroke();
  path(); g.strokeStyle = m.road[1]; g.lineWidth = ROAD_HW * 2; g.stroke();
  path(); g.strokeStyle = m.road[0]; g.lineWidth = ROAD_HW * 1.5; g.stroke();
  g.save(); path(); g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = ROAD_HW * 0.6; g.stroke(); g.restore();
  path(); g.setLineDash([26, 22]); g.strokeStyle = m.accent; g.globalAlpha = 0.7; g.lineWidth = 3; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  // cracks and stains on the tarmac
  for (let i = 0; i < 40; i++) { const a = along(r, R()), o = (R() - 0.5) * ROAD_HW * 1.4; g.fillStyle = `rgba(0,0,0,${0.12 + R() * 0.15})`; g.beginPath(); g.ellipse(a.x - a.dy * o, a.y + a.dx * o, 8 + R() * 16, 4 + R() * 8, R() * 3, 0, Math.PI * 2); g.fill(); }
  // where they come in: a dark mouth; where it ends: the barricade (sandbags and a spike line)
  const s0 = along(r, 0.012); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(s0.x, s0.y, ROAD_HW * 1.1, 0, Math.PI * 2); g.fill();
  const e = along(r, 1), nx = -e.dy, ny = e.dx;
  for (let i = -3; i <= 3; i++) for (const row of [0, 1]) {
    const bx = e.x + nx * i * 15 - e.dx * (10 + row * 12), by = e.y + ny * i * 15 - e.dy * (10 + row * 12);
    g.fillStyle = row ? '#9a8058' : '#b89a62'; g.beginPath(); g.ellipse(bx + (row ? 7 : 0) * nx, by + (row ? 7 : 0) * ny, 9, 6, Math.atan2(ny, nx), 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.stroke();
  }
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 3;
  for (let i = -4; i <= 4; i++) { const bx = e.x + nx * i * 12 - e.dx * 36, by = e.y + ny * i * 12 - e.dy * 36; g.beginPath(); g.moveTo(bx - e.dx * 8 - nx * 5, by - e.dy * 8 - ny * 5); g.lineTo(bx, by); g.lineTo(bx - e.dx * 8 + nx * 5, by - e.dy * 8 + ny * 5); g.stroke(); }
  // a soft vignette so the edges of the map fall away
  g.setTransform(1, 0, 0, 1, 0, 0);
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}
