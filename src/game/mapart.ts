// Map previews for the map screens: the real battleground art (the same renderer the game uses), drawn small and wide,
// with a few soldiers on the roof and zombies on the road. City Tour shows three of its battlegrounds side by side.
import { drawCity } from './city.ts';
import { buildArt, type GroundTheme } from './art.ts';
import type { MapId } from '../core/td/data.ts';
import { drawMaze } from './mazeart.ts';
import { artImg, ART_V } from './artlib.ts';
import { MW, MH, maze as mazeOf, zoneRects } from '../core/td/maze.ts';

const GRADE: Record<GroundTheme, string> = { street: '#8f96b4', chem: '#8fae9c', swamp: '#8fa088', badlands: '#b4a088', hive: '#a090b8', neon: '#948cc4', scrapyard: '#a89888' };
const ZOMBIES: Partial<Record<GroundTheme, string[]>> = {
  street: ['shambler', 'runner', 'shambler', 'brute'], chem: ['spitter', 'bloater', 'shambler', 'spitter'], swamp: ['bloater', 'shambler', 'brute', 'shambler'],
  badlands: ['brute', 'runner', 'burnt', 'runner'], hive: ['spitter', 'runner', 'bloater', 'runner'], neon: ['runner', 'shambler', 'runner', 'burnt'], scrapyard: ['brute', 'burnt', 'shambler', 'brute'],
};
const cache = new Map<string, string>();
const W = 240, H = 112, PX = 2;

function scene(theme: GroundTheme): HTMLCanvasElement {
  const roadTop = 10, roadBot = H - 4, bunkerRight = 62;
  const ground = drawCity({ w: W, h: H, roadTop, roadBot, bunkerRight }, PX, theme);
  const c = document.createElement('canvas'); c.width = W * PX; c.height = H * PX;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(ground, 0, 0);
  const art = buildArt().canvases, k = PX / 6;   // sprites are drawn at 6 canvas px per art px
  const put = (key: string, x: number, y: number, flip = false) => {
    const s = art[key]; if (!s) return;
    const w = s.width * k, h = s.height * k;
    g.save(); g.translate(x * PX, y * PX - h); if (flip) { g.scale(-1, 1); g.translate(-w, 0); } g.drawImage(s, -w / 2, 0, w, h); g.restore();
  };
  // soldiers on the roof, zombies coming down the road
  ['hero-rifle-0', 'hero-shotgun-0', 'hero-sniper-0'].forEach((key, i) => { put(key, 22 + (i % 2) * 18, 40 + i * 26); put(key.replace('hero-', 'gun-').replace('-0', ''), 22 + (i % 2) * 18 + 12, 40 + i * 26 - 7); });
  (ZOMBIES[theme] ?? ZOMBIES.street!).forEach((z, i) => put(`z-${z}-${i % 2}`, 118 + i * 30 + (i % 2) * 6, 46 + ((i * 37) % 56), true));
  // the colour grade the battlefield gets in game
  g.globalCompositeOperation = 'multiply'; g.fillStyle = GRADE[theme]; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}
/** A data URL of the map's preview (built once, then cached). */
/** The lobby's map: upright, with each player's build zone in their colour and their name (or one shared space). */
export function zonePreview(id: MapId, names: string[], colors: string[], shared: boolean): string {
  const key = `z:${id}:${names.join('|')}:${shared}`, hit = cache.get(key); if (hit) return hit;
  const maze = mazeOf(id);
  if (!maze) return mapPreview(id);
  const W2 = 300, H2 = 480, k = Math.min(W2 / MW, H2 / MH);
  const c = drawMaze(maze, W2, H2, { k, rot: false, ox: (W2 - MW * k) / 2, oy: (H2 - MH * k) / 2 });
  const g = c.getContext('2d')!, ox = (W2 - MW * k) / 2, oy = (H2 - MH * k) / 2;
  const n = Math.max(1, names.length);
  (shared || n < 2 ? [[0, 0, MW, MH] as [number, number, number, number]] : zoneRects(n)).forEach(([x, y, w, h], i) => {
    const col = shared || n < 2 ? '#ffffff' : colors[i] ?? '#ffffff';
    g.fillStyle = col; g.globalAlpha = shared ? 0.06 : 0.2; g.fillRect(ox + x * k, oy + y * k, w * k, h * k); g.globalAlpha = 1;
    g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(ox + x * k + 2, oy + y * k + 2, w * k - 4, h * k - 4);
    const label = shared || n < 2 ? (n < 2 ? names[0] ?? 'You' : 'Everyone, anywhere') : names[i] ?? '';
    g.font = '800 20px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tx = ox + (x + w / 2) * k, ty = oy + (y + h / 2) * k, tw = g.measureText(label).width + 18;
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(tx - tw / 2, ty - 15, tw, 30); g.fillStyle = col; g.fillText(label, tx, ty + 1);
  });
  const url = c.toDataURL('image/jpeg', 0.85);
  if (!(maze.def.art && !artImg(maze.def.art))) cache.set(key, url);   // redrawn until the painting is in
  return url;
}
export function mapPreview(id: MapId): string {
  const hit = cache.get(id); if (hit) return hit;
  let c: HTMLCanvasElement;
  const maze = mazeOf(id);
  if (maze?.def.artWide) return `./art/maps/thumb/${id}.webp?v=${ART_V}`;   // a painted map: its small ready-made picture
  if (maze) {   // a maze map: the real map, turned sideways to fit the card
    const W2 = W * PX, H2 = H * PX, k = Math.min(W2 / MH, H2 / MW);
    c = drawMaze(maze, W2, H2, { k, rot: true, ox: (W2 - MH * k) / 2, oy: (H2 - MW * k) / 2 });
  } else if (id === 'rooftop') {
    const parts: GroundTheme[] = ['street', 'chem', 'neon'];
    c = document.createElement('canvas'); c.width = W * PX; c.height = H * PX;
    const g = c.getContext('2d')!, sw = c.width / parts.length;
    parts.forEach((t, i) => { const s = scene(t); g.drawImage(s, i * sw, 0, sw, c.height, i * sw, 0, sw, c.height); });
    g.strokeStyle = 'rgba(255,211,77,.9)'; g.lineWidth = 3;
    for (let i = 1; i < parts.length; i++) { g.beginPath(); g.moveTo(i * sw + 14, 0); g.lineTo(i * sw - 14, c.height); g.stroke(); }
  } else c = scene(id as GroundTheme);
  const url = c.toDataURL('image/jpeg', 0.82);
  if (!(maze?.def.art && !artImg(maze.def.art))) cache.set(id, url);   // a painted map is kept once its picture is in
  return url;
}
