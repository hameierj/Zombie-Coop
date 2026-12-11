// Drawing a maze map: its look's ground, props beside the roads, the no-build areas (water, lava, rocks, pillars…),
// the winding roads (kerbs, worn tarmac or dirt, centre line) and the barricade at each road's end. Drawn once per map,
// look and screen size, in map units through the view transform.
import { noise, rng } from './city.ts';
import { artImg, hasArt } from './artlib.ts';
import type { GroundTheme } from './art.ts';
import { MW, MH, ROAD_HW, along, nearest, blocked, inShapes, clearAt, clearList, shapeMid, tallOf, type Maze, type LookId, type Block } from '../core/td/maze.ts';

export interface MazeView { k: number; rot: boolean; ox: number; oy: number }
interface Look {
  ground: [string, string]; road: [string, string]; kerb: string; line: string | null;
  water: string; props: ('crate' | 'barrel' | 'puddle' | 'rubble' | 'tuft' | 'tree' | 'snow' | 'shell' | 'pebble' | 'corn' | 'bones' | 'gear' | 'flower')[]; puddle?: string; glow?: string;
}
const LOOKS: Record<LookId, Look> = {
  street: { ground: ['#4a4c52', '#3c3e44'], road: ['#44454b', '#2c2d33'], kerb: '#6a6c72', line: '#e8c450', water: '#2a4a6a', props: ['crate', 'barrel', 'rubble', 'puddle'], puddle: '#1e2330' },
  chem: { ground: ['#3e4a3a', '#2f3a2c'], road: ['#3d4640', '#29302b'], kerb: '#5f6a62', line: '#d8e04a', water: '#5f9a1e', props: ['barrel', 'puddle', 'rubble'], puddle: '#5f9a1e', glow: '#a8ff4a' },
  swamp: { ground: ['#3c4630', '#2c3424'], road: ['#4a4436', '#352f24'], kerb: '#5a6040', line: null, water: '#2f4a3a', props: ['tuft', 'puddle', 'tree'], puddle: '#3a4a2a' },
  badlands: { ground: ['#7a6448', '#64503a'], road: ['#54493e', '#3a3129'], kerb: '#8a7458', line: '#f0c060', water: '#4a6a7a', props: ['pebble', 'rubble', 'bones'] },
  hive: { ground: ['#43384e', '#33293e'], road: ['#40384a', '#2a2432'], kerb: '#5e4e6a', line: '#d08aff', water: '#6a2a8a', props: ['puddle', 'rubble'], puddle: '#6a2a8a', glow: '#d08aff' },
  neon: { ground: ['#2c2a3c', '#201f2e'], road: ['#2e2c3e', '#1c1b28'], kerb: '#4a4860', line: '#ff5ad0', water: '#262642', props: ['crate', 'puddle', 'barrel'], puddle: '#262642', glow: '#5ae0ff' },
  scrapyard: { ground: ['#55493e', '#43392f'], road: ['#48403a', '#302a25'], kerb: '#6e6050', line: '#e89a4a', water: '#3a3a30', props: ['crate', 'barrel', 'gear', 'rubble'] },
  graveyard: { ground: ['#3a4632', '#2a3424'], road: ['#5a4c3e', '#3e342a'], kerb: '#4e5a3e', line: null, water: '#5a1010', props: ['tuft', 'bones', 'flower'] },
  forest: { ground: ['#3f5a32', '#2e4426'], road: ['#6a563c', '#4c3e2c'], kerb: '#4e6a3a', line: null, water: '#2a5a6a', props: ['tree', 'tuft', 'flower'] },
  beach: { ground: ['#d0b880', '#b49c66'], road: ['#8a7658', '#6a5a42'], kerb: '#c8b080', line: null, water: '#2a7a9a', props: ['shell', 'pebble', 'tuft'] },
  snow: { ground: ['#dfe6ee', '#bcc8d4'], road: ['#8a96a6', '#6a7686'], kerb: '#f4f8fc', line: '#ffffff', water: '#8ac8ea', props: ['snow', 'tree', 'pebble'] },
  carnival: { ground: ['#4a3a5a', '#382a46'], road: ['#c89a68', '#a87a4e'], kerb: '#ffd34d', line: null, water: '#3a5aa8', props: ['crate', 'flower', 'barrel'] },
  moon: { ground: ['#8a8a92', '#6c6c76'], road: ['#5a5a64', '#45454e'], kerb: '#a0a0a8', line: '#ffd34d', water: '#30303a', props: ['pebble', 'rubble'] },
  lava: { ground: ['#3a2a26', '#2a1c18'], road: ['#5a4a44', '#3e322e'], kerb: '#6a4a3a', line: null, water: '#ff5a1a', props: ['pebble', 'bones', 'rubble'], glow: '#ff8a2a' },
  castle: { ground: ['#3a4a3a', '#2a362a'], road: ['#7a746a', '#5a564e'], kerb: '#8a8478', line: null, water: '#2a3a5a', props: ['tuft', 'rubble', 'flower'] },
  factory: { ground: ['#3a3e44', '#2c3036'], road: ['#55595f', '#3e4248'], kerb: '#e8c450', line: '#e8c450', water: '#2a3a4a', props: ['gear', 'crate', 'barrel'] },
  farm: { ground: ['#6a7a3a', '#56642c'], road: ['#8a6a44', '#6a5034'], kerb: '#7a6a3a', line: null, water: '#3a6a8a', props: ['corn', 'tuft', 'flower'] },
};
const hex = (c: string, t: number) => {
  const x = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16));
  return `rgb(${x.map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)).join(',')})`;
};

// ---------- painted map art: a ground and a road texture per look, six props per look, and obstacle pictures ----------
const lookOf = (m: Maze, asTheme?: GroundTheme) => ((asTheme as LookId) && LOOKS[asTheme as LookId] ? (asTheme as LookId) : m.def.look);
const BLOCK_ART: Partial<Record<Block['kind'], string>> = { rock: 'b/rock', pillar: 'b/pillar', pit: 'b/pit', crater: 'b/crater', tent: 'b/tent', stump: 'b/stump', grave: 'b/grave', wall: 'b/wall', water: 'map/water', lava: 'map/lava' };
function artList(m: Maze, asTheme?: GroundTheme) {
  if (m.def.art) return [m.def.art, ...(m.def.artWide ? [m.def.artWide] : [])];
  const look = lookOf(m, asTheme);
  return [`map/${look}-ground`, `map/${look}-road`, ...propsOf(look), ...(m.def.blocks ?? []).map((b) => BLOCK_ART[b.kind]).filter((x): x is string => !!x)];
}
/** Whether every painted picture this map needs has loaded (asking starts the loading). */
/** The painted props of a look (a bad cut is left out of the art, so not every look has all six). */
const propsOf = (look: string) => [0, 1, 2, 3, 4, 5].map((i) => `prop/${look}/${i}`).filter(hasArt);
export function mazeArtReady(m: Maze, asTheme?: GroundTheme) { let ok = true; for (const p of artList(m, asTheme)) if (!artImg(p)) ok = false; return ok; }
/** A repeating pattern of a texture, one tile `size` map units across. */
function tile(g: CanvasRenderingContext2D, p: string, size: number) {
  const im = artImg(p)!, pat = g.createPattern(im, 'repeat')!;
  pat.setTransform(new DOMMatrix().scale(size / im.naturalWidth));
  return pat;
}

/** Draw a maze map at W × H screen pixels through view v. `asTheme` re-skins it in a battleground's look (City Tour). */
/** Paint over a cleared obstacle: a patch of plain ground copied from nearby, with soft edges. */
function patchOver(c: HTMLCanvasElement, m: Maze, v: MazeView, b: Block) {
  if (b.r && (b.r[2] > 170 || b.r[3] > 170)) {   // a big pile: patch it in pieces, each from its own plain ground
    const [x0, y0, w, h] = b.r, nx = Math.ceil(w / 140), ny = Math.ceil(h / 140);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) patchOver(c, m, v, { ...b, r: [x0 + (i * w) / nx, y0 + (j * h) / ny, w / nx, h / ny] });
    return;
  }
  const [mx, my] = shapeMid(b), hw = (b.r ? b.r[2] / 2 : b.c ? b.c[2] : 60) * 1.15 + 8, hh = (b.r ? b.r[3] / 2 : b.c ? b.c[2] : 60) * 1.15 + 8;
  const scr = (x: number, y: number): [number, number] => (v.rot ? [v.ox + v.k * y, v.oy + v.k * x] : [v.ox + v.k * x, v.oy + v.k * y]);
  const free = (x: number, y: number) => x > 10 && y > 10 && x < MW - 10 && y < MH - 10 && nearest(m, x, y).d > ROAD_HW + 10 && !blocked(m, x, y, 4) && !inShapes(tallOf(m), x, y, 4) && clearAt(m, x, y, 4) < 0;
  const fits = (sx: number, sy: number) => [[0, 0], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9], [0, -0.9], [0, 0.9], [-0.9, 0], [0.9, 0]].every(([u, w]) => free(sx + u * hw, sy + w * hh));
  let src: [number, number] | null = null;
  // plain ground close by first (it matches the light and colour best), then anywhere on the map
  for (const dist of [1.1, 1.4, 1.8, 2.4, 3.2, 4.2]) {
    let best = Infinity;
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2, sx = mx + Math.cos(ang) * hw * 2 * dist, sy = my + Math.sin(ang) * hh * 2 * dist;
      if (fits(sx, sy)) { const d = Math.hypot(sx - mx, sy - my); if (d < best) { best = d; src = [sx, sy]; } }
    }
    if (src) break;
  }
  if (!src) {
    let best = Infinity;
    for (let y = hh + 10; y < MH - hh - 10; y += 20) for (let x = hw + 10; x < MW - hw - 10; x += 20) {
      const d = Math.hypot(x - mx, y - my); if (d < best && fits(x, y)) { best = d; src = [x, y]; }
    }
  }
  if (!src) return;
  const [dx, dy] = scr(mx, my), [sx, sy] = scr(src[0], src[1]), pw = Math.ceil((v.rot ? hh : hw) * v.k * 2), ph = Math.ceil((v.rot ? hw : hh) * v.k * 2);
  const t = document.createElement('canvas'); t.width = pw; t.height = ph;
  const tg = t.getContext('2d')!;
  tg.drawImage(c, sx - pw / 2, sy - ph / 2, pw, ph, 0, 0, pw, ph);
  tg.globalCompositeOperation = 'destination-in';
  tg.setTransform(1, 0, 0, ph / pw, 0, 0);
  const gr = tg.createRadialGradient(pw / 2, pw / 2, pw * 0.3, pw / 2, pw / 2, pw / 2);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); tg.fillStyle = gr; tg.fillRect(0, 0, pw, pw);
  c.getContext('2d')!.drawImage(t, dx - pw / 2, dy - ph / 2);
}
export function drawMaze(m: Maze, W: number, H: number, v: MazeView, asTheme?: GroundTheme, cleared: number[] = []): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const look = LOOKS[(asTheme as LookId) ?? m.def.look] ?? LOOKS[m.def.look] ?? LOOKS.street, R = rng(4242 + Math.round(m.roads[0].len));
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H);   // around the map (letterbox)
  if (v.rot) g.setTransform(0, v.k, v.k, 0, v.ox, v.oy); else g.setTransform(v.k, 0, 0, v.k, v.ox, v.oy);
  const wide = v.rot && m.def.artWide ? artImg(m.def.artWide) : null, whole = wide ?? (m.def.art ? artImg(m.def.art) : null);
  if (whole) {   // a painted map: the whole picture, roads, bridges and barricade included
    g.imageSmoothingQuality = 'high';
    if (wide) { g.setTransform(v.k, 0, 0, v.k, v.ox, v.oy); g.drawImage(wide, 0, 0, MH, MW); }   // painted on its side, upright
    else g.drawImage(whole, 0, 0, MW, MH);   // (without a wide painting, turned sideways it goes through the roads' transpose)
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const i of cleared) { const b = clearList(m)[i]; if (b) patchOver(c, m, v, b); }
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  }
  // ground: a gradient, a soft texture and darker patches
  const painted = mazeArtReady(m, asTheme), lk = lookOf(m, asTheme);
  if (painted) { g.fillStyle = tile(g, `map/${lk}-ground`, 300); g.fillRect(0, 0, MW, MH); }
  else {
    const grd = g.createLinearGradient(0, 0, MW, MH); grd.addColorStop(0, look.ground[0]); grd.addColorStop(1, look.ground[1]);
    g.fillStyle = grd; g.fillRect(0, 0, MW, MH);
    g.globalAlpha = 0.16; g.fillStyle = g.createPattern(noise(), 'repeat')!; g.fillRect(0, 0, MW, MH); g.globalAlpha = 1;
  }
  for (let i = 0; i < (painted ? 10 : 26); i++) { g.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.07})`; g.beginPath(); g.ellipse(R() * MW, R() * MH, 40 + R() * 120, 30 + R() * 80, R() * 3, 0, Math.PI * 2); g.fill(); }
  // the no-build areas
  for (const b of m.def.blocks ?? []) if (!(painted && paintBlock(g, b, look))) drawBlock(g, b, look, R);
  // props on open ground
  const free = (x: number, y: number, pad: number) => nearest(m, x, y).d > ROAD_HW + pad && !blocked(m, x, y, pad);
  for (let i = 0; i < (painted ? 46 : 80); i++) {
    const x = R() * MW, y = R() * MH;
    if (!free(x, y, painted ? 34 : 26)) continue;
    if (painted) {   // a painted prop, a soft shadow under it
      const ps = propsOf(lk), im = artImg(ps[Math.floor(R() * ps.length)])!, sz = 46 + R() * 26, k = sz / Math.max(im.naturalWidth, im.naturalHeight);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 4, y + im.naturalHeight * k * 0.36, im.naturalWidth * k * 0.42, im.naturalHeight * k * 0.14, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(im, x - (im.naturalWidth * k) / 2, y - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
    } else drawProp(g, look.props[Math.floor(R() * look.props.length)], x, y, look, R);
  }
  // the roads: shadow and kerb for all first, then the surface, so crossings join cleanly
  const path = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const r of m.roads) { path(r.pts); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = ROAD_HW * 2 + 18; g.stroke(); }
  for (const r of m.roads) { path(r.pts); g.strokeStyle = look.kerb; g.lineWidth = ROAD_HW * 2 + 10; g.stroke(); }
  if (painted) {   // the painted road surface, darker toward its edges
    const pat = tile(g, `map/${lk}-road`, 220);
    for (const r of m.roads) { path(r.pts); g.strokeStyle = pat; g.lineWidth = ROAD_HW * 2; g.stroke(); }
    for (const r of m.roads) { path(r.pts); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = ROAD_HW * 2; g.stroke(); path(r.pts); g.strokeStyle = pat; g.lineWidth = ROAD_HW * 1.55; g.stroke(); }
  } else {
    for (const r of m.roads) { path(r.pts); g.strokeStyle = look.road[1]; g.lineWidth = ROAD_HW * 2; g.stroke(); }
    for (const r of m.roads) { path(r.pts); g.strokeStyle = look.road[0]; g.lineWidth = ROAD_HW * 1.5; g.stroke(); }
    for (const r of m.roads) { path(r.pts); g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = ROAD_HW * 0.6; g.stroke(); }
  }
  if (look.line) for (const r of m.roads) { path(r.pts); g.setLineDash([26, 22]); g.strokeStyle = look.line; g.globalAlpha = 0.7; g.lineWidth = 3; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  // wear and stains on the road
  for (const r of m.roads) for (let i = 0; i < 24; i++) { const a = along(r, R()), o = (R() - 0.5) * ROAD_HW * 1.4; g.fillStyle = `rgba(0,0,0,${0.1 + R() * 0.14})`; g.beginPath(); g.ellipse(a.x - a.dy * o, a.y + a.dx * o, 8 + R() * 16, 4 + R() * 8, R() * 3, 0, Math.PI * 2); g.fill(); }
  // where they come in (a dark mouth) and the barricade at the end of each road (sandbags and a spike line)
  const ends: [number, number][] = [];
  for (const r of m.roads) {
    const s0 = along(r, 0.012); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(s0.x, s0.y, ROAD_HW * 1.1, 0, Math.PI * 2); g.fill();
    const e = along(r, 1);
    if (ends.some(([x, y]) => Math.hypot(x - e.x, y - e.y) < 30)) continue;   // roads that merge share one barricade
    ends.push([e.x, e.y]);
    const nx = -e.dy, ny = e.dx;
    for (let i = -3; i <= 3; i++) for (const row of [0, 1]) {
      const bx = e.x + nx * i * 15 - e.dx * (10 + row * 12), by = e.y + ny * i * 15 - e.dy * (10 + row * 12);
      g.fillStyle = row ? '#9a8058' : '#b89a62'; g.beginPath(); g.ellipse(bx + (row ? 7 : 0) * nx, by + (row ? 7 : 0) * ny, 9, 6, Math.atan2(ny, nx), 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.stroke();
    }
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 3;
    for (let i = -4; i <= 4; i++) { const bx = e.x + nx * i * 12 - e.dx * 36, by = e.y + ny * i * 12 - e.dy * 36; g.beginPath(); g.moveTo(bx - e.dx * 8 - nx * 5, by - e.dy * 8 - ny * 5); g.lineTo(bx, by); g.lineTo(bx - e.dx * 8 + nx * 5, by - e.dy * 8 + ny * 5); g.stroke(); }
  }
  // a soft vignette so the edges of the map fall away
  g.setTransform(1, 0, 0, 1, 0, 0);
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}

/** An obstacle in painted art: water and lava as textures inside their shape, the rest as a picture filling it. */
function paintBlock(g: CanvasRenderingContext2D, b: Block, look: Look): boolean {
  const p = BLOCK_ART[b.kind];
  if (!p) return false;
  if (b.kind === 'water' || b.kind === 'lava') {
    g.save(); shapePath(g, b); g.clip();
    g.fillStyle = tile(g, p, 240); g.fill();
    if (b.kind === 'water') { g.globalAlpha = 0.45; g.globalCompositeOperation = 'color'; g.fillStyle = look.water; g.fill(); }
    g.restore();
    shapePath(g, b); g.strokeStyle = b.kind === 'lava' ? '#ffb04a' : 'rgba(255,255,255,.45)'; g.lineWidth = 6; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
    return true;
  }
  const im = artImg(p)!;
  const box = b.c ? [b.c[0] - b.c[2], b.c[1] - b.c[2], b.c[2] * 2, b.c[2] * 2] : b.r ? b.r : (() => {
    const xs = b.poly!.map((q) => q[0]), ys = b.poly!.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  })();
  const [x, y, w, h] = box;
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + w / 2 + 8, y + h / 2 + 10, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill();
  if (b.kind === 'wall' && b.r) {   // a wall: the brick section repeated along its length
    const along = w >= h, n = Math.max(1, Math.round((along ? w / h : h / w) / (im.naturalWidth / im.naturalHeight)));
    for (let i = 0; i < n; i++) {
      if (along) g.drawImage(im, x + (w / n) * i, y, w / n, h);
      else { g.save(); g.translate(x + w / 2, y + (h / n) * (i + 0.5)); g.rotate(Math.PI / 2); g.drawImage(im, -h / n / 2, -w / 2, h / n, w); g.restore(); }
    }
    return true;
  }
  const k = Math.min(w / im.naturalWidth, h / im.naturalHeight) * 1.08;
  g.drawImage(im, x + w / 2 - (im.naturalWidth * k) / 2, y + h / 2 - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
  return true;
}

function shapePath(g: CanvasRenderingContext2D, b: Block) {
  g.beginPath();
  if (b.c) g.arc(b.c[0], b.c[1], b.c[2], 0, Math.PI * 2);
  else if (b.r) g.rect(b.r[0], b.r[1], b.r[2], b.r[3]);
  else if (b.poly) b.poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}
function drawBlock(g: CanvasRenderingContext2D, b: Block, look: Look, R: () => number) {
  const cx = b.c ? b.c[0] : b.r ? b.r[0] + b.r[2] / 2 : b.poly!.reduce((a, p) => a + p[0], 0) / b.poly!.length;
  const cy = b.c ? b.c[1] : b.r ? b.r[1] + b.r[3] / 2 : b.poly!.reduce((a, p) => a + p[1], 0) / b.poly!.length;
  const rad = b.c ? b.c[2] : 60;
  switch (b.kind) {
    case 'water': case 'lava': {
      const col = b.kind === 'lava' ? '#e8501a' : look.water;
      shapePath(g, b); g.fillStyle = hex(col, -0.25); g.fill();
      g.save(); shapePath(g, b); g.clip();
      for (let i = 0; i < 14; i++) { g.fillStyle = b.kind === 'lava' ? `rgba(255,${180 + R() * 60},60,${0.25 + R() * 0.3})` : 'rgba(255,255,255,.08)'; g.beginPath(); g.ellipse(cx + (R() - 0.5) * 500, cy + (R() - 0.5) * 500, 20 + R() * 50, 5 + R() * 12, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
      shapePath(g, b); g.strokeStyle = b.kind === 'lava' ? '#ffb04a' : hex(col, 0.35); g.lineWidth = 6; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
      break;
    }
    case 'rock': case 'pillar': {
      g.fillStyle = 'rgba(0,0,0,.35)'; if (b.c) { g.beginPath(); g.ellipse(cx + 8, cy + 10, rad, rad * 0.8, 0, 0, Math.PI * 2); g.fill(); } else if (b.r) g.fillRect(b.r[0] + 8, b.r[1] + 10, b.r[2], b.r[3]);
      shapePath(g, b); g.fillStyle = b.kind === 'pillar' ? '#8a8e96' : '#6e665c'; g.fill();
      g.strokeStyle = b.kind === 'pillar' ? '#5a5e66' : '#4a443c'; g.lineWidth = 4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.12)'; if (b.c) { g.beginPath(); g.arc(cx - rad * 0.3, cy - rad * 0.3, rad * 0.4, 0, Math.PI * 2); g.fill(); } else if (b.r) g.fillRect(b.r[0] + 6, b.r[1] + 6, b.r[2] - 12, 10);
      break;
    }
    case 'pit': case 'crater': {
      shapePath(g, b); g.fillStyle = b.kind === 'pit' ? '#0a0a0c' : 'rgba(0,0,0,.32)'; g.fill();
      if (b.c) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, rad, Math.PI * 0.9, Math.PI * 1.9); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(cx, cy, rad, -0.1, Math.PI * 0.9); g.stroke(); }
      break;
    }
    case 'tent': {
      const cols = ['#e84a5a', '#ffffff'];
      for (let i = 0; i < 10; i++) { g.fillStyle = cols[i % 2]; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rad, (i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2); g.closePath(); g.fill(); }
      g.strokeStyle = '#8a2a3a'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'stump': {
      g.fillStyle = '#5a3e24'; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3a2614'; g.lineWidth = 8; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let k = 1; k <= 5; k++) { g.beginPath(); g.arc(cx, cy, (rad * k) / 6, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#c8a070'; g.beginPath(); g.arc(cx, cy, rad * 0.12, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'grave': {
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(cx - rad * 0.6 + 6, cy - rad + 8, rad * 1.2, rad * 1.6);
      g.fillStyle = '#8a8a8e'; g.beginPath(); g.moveTo(cx - rad * 0.6, cy + rad * 0.6); g.lineTo(cx - rad * 0.6, cy - rad * 0.4); g.arc(cx, cy - rad * 0.4, rad * 0.6, Math.PI, 0); g.lineTo(cx + rad * 0.6, cy + rad * 0.6); g.closePath(); g.fill();
      g.strokeStyle = '#4a4a4e'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = '#5a5a5e'; g.beginPath(); g.moveTo(cx, cy - rad * 0.6); g.lineTo(cx, cy); g.moveTo(cx - rad * 0.25, cy - rad * 0.35); g.lineTo(cx + rad * 0.25, cy - rad * 0.35); g.stroke();
      break;
    }
    case 'wall': {
      shapePath(g, b); g.fillStyle = '#5a5248'; g.fill();
      if (b.r) { g.strokeStyle = '#3a342c'; g.lineWidth = 2; for (let y = b.r[1]; y < b.r[1] + b.r[3]; y += 24) { g.beginPath(); g.moveTo(b.r[0], y); g.lineTo(b.r[0] + b.r[2], y); g.stroke(); const off = ((y - b.r[1]) / 24) % 2 ? b.r[2] / 2 : b.r[2] / 4; g.beginPath(); g.moveTo(b.r[0] + off, y); g.lineTo(b.r[0] + off, y + 24); g.stroke(); } }
      break;
    }
  }
}
function drawProp(g: CanvasRenderingContext2D, kind: Look['props'][number], x: number, y: number, look: Look, R: () => number) {
  switch (kind) {
    case 'puddle': g.fillStyle = look.puddle ?? look.water; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y, 24 + R() * 30, 12 + R() * 14, R() * 3, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      if (look.glow) { g.fillStyle = look.glow; g.globalAlpha = 0.25; g.beginPath(); g.ellipse(x - 6, y - 3, 10, 4, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; } break;
    case 'rubble': case 'pebble': for (let k = 0; k < 5; k++) { g.fillStyle = hex(look.ground[1], kind === 'pebble' ? 0.12 + R() * 0.15 : -0.3 + R() * 0.2); g.beginPath(); g.ellipse(x + (R() - 0.5) * 30, y + (R() - 0.5) * 20, 3 + R() * 6, 2 + R() * 4, R() * 3, 0, Math.PI * 2); g.fill(); } break;
    case 'crate': g.fillStyle = '#6a5038'; g.fillRect(x - 13, y - 11, 26, 22); g.strokeStyle = '#3a2a1c'; g.lineWidth = 2; g.strokeRect(x - 13, y - 11, 26, 22); g.beginPath(); g.moveTo(x - 13, y - 11); g.lineTo(x + 13, y + 11); g.stroke(); break;
    case 'barrel': g.fillStyle = look.line ?? '#b8a040'; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x, y, 11, 13, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 3, 11, 4, 0, 0, Math.PI * 2); g.stroke(); break;
    case 'tuft': case 'corn': g.strokeStyle = kind === 'corn' ? '#c8b050' : hex(look.ground[0], 0.18); g.lineWidth = kind === 'corn' ? 3 : 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 3 - 6, y + 6); g.lineTo(x + k * 3 - 6 + (R() - 0.5) * 6, y - 6 - R() * (kind === 'corn' ? 14 : 6)); g.stroke(); } break;
    case 'tree': g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 6, y + 8, 22, 12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = hex(look.ground[0], -0.35); g.beginPath(); g.arc(x, y, 20 + R() * 8, 0, Math.PI * 2); g.fill(); g.fillStyle = hex(look.ground[0], -0.15); g.beginPath(); g.arc(x - 5, y - 6, 11, 0, Math.PI * 2); g.fill(); break;
    case 'snow': g.fillStyle = '#ffffff'; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, y, 22 + R() * 14, 10 + R() * 6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; break;
    case 'shell': g.fillStyle = '#f4e4d0'; g.beginPath(); g.arc(x, y, 6, Math.PI, 0); g.closePath(); g.fill(); break;
    case 'bones': g.strokeStyle = '#e8e0d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 9, y - 4); g.lineTo(x + 9, y + 4); g.moveTo(x - 9, y + 4); g.lineTo(x + 9, y - 4); g.stroke(); break;
    case 'gear': g.strokeStyle = '#7a6a50'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17); g.stroke(); } break;
    case 'flower': for (let k = 0; k < 4; k++) { g.fillStyle = ['#ff7ab0', '#ffd34d', '#ffffff', '#b77bff'][Math.floor(R() * 4)]; g.beginPath(); g.arc(x + (R() - 0.5) * 24, y + (R() - 0.5) * 16, 3, 0, Math.PI * 2); g.fill(); } break;
  }
}
