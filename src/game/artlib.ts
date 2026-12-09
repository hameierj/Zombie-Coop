// Painted art (generated sprite sheets cut into public/art/**.webp by tools/art/build.py). Every picture loads on
// first use; until it has loaded the code-drawn picture is used, and `onArt` listeners hear when one arrives.
// artmeta.json: [width, height, anchor x, anchor y (feet), gun tip x, gun tip y], anchors and tips as 0-1 of the size.
import META from './artmeta.json';
import type { ClassId } from '../core/model.ts';

/** Bump when the art files change, so the offline cache fetches the new ones. */
export const ART_V = 53;
/** [w, h, feet x, feet y, gun tip x, gun tip y], and for 3D renders with a laser sight its lens x, y. */
export type ArtMeta = [number, number, number, number, number, number, ...number[]];
const meta = META as unknown as Record<string, ArtMeta>;
export const hasArt = (p: string) => p in meta;
export const artMeta = (p: string): ArtMeta | undefined => meta[p];
export const artUrl = (p: string) => `./art/${p}.webp?v=${ART_V}`;

const imgs = new Map<string, HTMLImageElement>();
const listeners = new Set<(p: string) => void>();
/** Call `f` whenever another picture finishes loading. */
export function onArt(f: (p: string) => void) { listeners.add(f); return () => listeners.delete(f); }
/** The loaded picture, or null (and start loading it). */
export function artImg(p: string): HTMLImageElement | null {
  if (!meta[p]) return null;
  let im = imgs.get(p);
  if (!im) {
    im = new Image(); im.decoding = 'async';
    im.onload = () => { for (const f of listeners) f(p); };
    im.src = artUrl(p); imgs.set(p, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
/** Start loading pictures now (so they are there when first needed). */
export function preloadArt(ps: string[]) { for (const p of ps) artImg(p); }

const scaled = new Map<string, HTMLCanvasElement>();
/** The picture drawn at about `h` pixels tall (rounded up to a step, so a few sizes cover everything): downscaling
 * once in a canvas with high-quality smoothing keeps the painted detail clean instead of shimmering on the GPU. */
export function artCanvas(p: string, h: number, outline = false): { key: string; canvas: HTMLCanvasElement; pad: number } | null {
  const im = artImg(p);
  if (!im) return null;
  const H = Math.min(im.naturalHeight, Math.max(24, Math.ceil((h * 1.15) / 8) * 8)), key = `art:${p}@${H}`;
  if (outline) {   // a thin white edge all round, so units stand out from busy map ground (owner 2026-12-03; thinned three times
    // on 2026-12-05: it was 3% of the height, then 1.1%, then a 1-pixel line; now a faint sub-pixel hairline)
    const base = artCanvas(p, h)!.canvas, P = 1, R = Math.min(1, Math.max(0.5, H * 0.003)), ok = `${key}+o`;
    let o = scaled.get(ok);
    if (!o) {
      o = document.createElement('canvas'); o.width = base.width + P * 2; o.height = base.height + P * 2;
      const g = o.getContext('2d')!;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.drawImage(base, P + Math.cos(a) * R, P + Math.sin(a) * R); }
      g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 0, o.width, o.height);
      g.globalCompositeOperation = 'source-over'; g.drawImage(base, P, P);
      scaled.set(ok, o);
    }
    return { key: ok, canvas: o, pad: P };
  }
  let c = scaled.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.height = H; c.width = Math.max(1, Math.round((im.naturalWidth * H) / im.naturalHeight));
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // big reductions in two steps (one step aliases on some browsers)
    if (im.naturalHeight > H * 2.5) {
      const mid = document.createElement('canvas'); mid.height = H * 2; mid.width = c.width * 2;
      const mg = mid.getContext('2d')!; mg.imageSmoothingQuality = 'high'; mg.drawImage(im, 0, 0, mid.width, mid.height);
      g.drawImage(mid, 0, 0, c.width, c.height);
    } else g.drawImage(im, 0, 0, c.width, c.height);
    scaled.set(key, c);
  }
  return { key, canvas: c, pad: 0 };
}

/** The 3D Rifleman's look for a build (owner 2026-12-05; must match tools/art/rifle3d.py): the body by the highest tier
 * (helmet at 1, backpack at 2, patches at 4), the gun by the path past tier 3 (SCAR / marksman rifle on path 1, M4 /
 * machine gun on path 2, the M1 otherwise), and attachments from tiers 1, 2 and 4 of paths 1 and 2 (a drum replaces the
 * extended magazine). An Ultimate (`ult` = its path) has its own outfit. */
export function rifleLook(t: readonly number[], ult?: number, nvg = false): string {
  if (nvg) return `${rifleLook(t, ult)}-nvg`;   // the Night Vision Goggles perk: the same look wearing goggles
  if (ult !== undefined) return `u${Math.max(0, Math.min(2, ult))}`;
  const top = Math.max(t[0], t[1], t[2]), body = top >= 4 ? 3 : top >= 2 ? 2 : top >= 1 ? 1 : 0;
  const gun = t[0] >= 5 ? 'p1t5' : t[0] >= 3 ? 'scar' : t[1] >= 5 ? 'p2t5' : t[1] >= 3 ? 'm4' : 'm1';
  const a: string[] = [];
  if (t[0] >= 1) a.push('reddot');
  if (t[0] >= 2) a.push('suppressor');
  if (t[0] >= 4) a.push('laser');
  if (t[1] >= 1) a.push(t[1] >= 2 ? 'drum' : 'extmag');
  if (t[1] >= 4 && gun !== 'p2t5') a.push('bipod');
  a.sort();
  return `b${body}-${gun}` + (a.length ? '-' + a.join('.') : '');
}
/** A 3D soldier's look from its approved designs (owner 2026-12-06; must match tools/art/unit3d.py): the body by the
 * highest tier (1, 2-3, 4-5), the weapon by the path at tier 3 or more (g1/g2 path 1 at tiers 3/5, g3/g4 path 2, g5/g6
 * path 3; g0 the starting one), and an Ultimate per path. */
export function gearLook(t: readonly number[], ult?: number): string {
  if (ult !== undefined) return `u${Math.max(0, Math.min(2, ult))}`;
  const top = Math.max(t[0], t[1], t[2]), body = top >= 4 ? 3 : top >= 2 ? 2 : top >= 1 ? 1 : 0;
  let g = 0;
  for (let p = 0; p < 3; p++) if (t[p] >= 3) g = (t[p] >= 5 ? 2 : 1) + 2 * p;
  return `b${body}-g${g}`;
}
/** Parts a tier puts on the gun (owner 2026-12-07: like the Rifleman's, they show on the unit): [path, tier, part]. They
 *  stay on through later guns; an Ultimate keeps its own path's parts. Must match `ATT` in tools/art/unit3d.py. */
const ATT3D: Partial<Record<ClassId, [number, number, string][]>> = {
  pistol: [[0, 4, 'reddot'], [1, 2, 'extmag'], [2, 1, 'laser'], [2, 2, 'light']],
  shotgun: [[1, 4, 'drum'], [2, 2, 'muzzle']], sniper: [[1, 4, 'suppressor'], [2, 4, 'laser']],
  mg: [[2, 1, 'bipod']], rail: [[0, 1, 'reddot']], grenade: [[1, 2, 'reddot']],
};
/** A 3D soldier's look with its attachments (`b2-g0-laser.reddot`), or the plain look while that render is missing. */
function gearAttLook(cls: ClassId) {
  return (t: readonly number[], ult?: number) => {
    const base = gearLook(t, ult), list = ATT3D[cls];
    if (!list) return base;
    const a = [...new Set(list.filter(([p, k]) => (ult !== undefined ? p === Math.max(0, Math.min(2, ult)) : (t[p] ?? 0) >= k)).map((x) => x[2]))].sort();
    const full = a.length ? `${base}-${a.join('.')}` : base;
    return meta[`u/${cls}/3d/${full}`] ? full : base;
  };
}
/** Soldiers rendered from 3D models (`u/<cls>/3d/<look>`, 32 directions): the look for a build. */
const LOOK3D: Partial<Record<ClassId, (t: readonly number[], ult?: number) => string>> = {
  rifle: rifleLook, pistol: gearAttLook('pistol'), shotgun: gearAttLook('shotgun'), sniper: gearAttLook('sniper'), flamer: gearLook,
  mg: gearAttLook('mg'), grenade: gearAttLook('grenade'), rail: gearAttLook('rail'), tesla: gearLook, bow: gearLook, mortar: gearLook, drone: gearLook,
  chemist: gearLook, farmer: gearLook, engineer: gearLook, banker: gearLook, comms: gearLook, zoo: gearLook, cryo: gearLook,
};
/** The painted picture for a build: its furthest path at that tier (the base look with no upgrades), or its Ultimate. */
function paintedArt(cls: ClassId, tiers: readonly number[], ult?: number): string | null {
  // an Ultimate has its own painted look (owner 2026-12-06: every unit in its approved designs)
  if (ult !== undefined && meta[`u/${cls}/u${ult}`]) return `u/${cls}/u${ult}`;
  let p = 0;
  for (let i = 1; i < 3; i++) if ((tiers[i] ?? 0) > (tiers[p] ?? 0)) p = i;
  const t = tiers[p] ?? 0, key = t > 0 ? `u/${cls}/p${p}t${Math.min(5, t)}` : `u/${cls}/base`;
  return meta[key] ? key : meta[`u/${cls}/base`] ? `u/${cls}/base` : null;
}
/** A soldier's picture on the map: its 3D look where there is one, else the painted picture. `ult`: the path of its
 * Ultimate. `nvg`: wearing night vision goggles (the Rifleman's perk), when that picture exists. */
export function unitArt(cls: ClassId, tiers: readonly number[], ult?: number, nvg = false): string | null {
  const lk = LOOK3D[cls];
  if (lk) {
    if (nvg) { const g = `u/${cls}/3d/${lk(tiers, ult)}-nvg`; if (meta[g]) return g; }
    const k = `u/${cls}/3d/${lk(tiers, ult)}`; if (meta[k]) return k;
  }
  return paintedArt(cls, tiers, ult);
}
/** The picture menus show (cards, roster, panel, tree): a painted cartoon version of the look where one exists
 * (`u/rifle/card/<look>`, owner 2026-12-06: the 3D renders looked out of place next to the painted units), else the
 * painted picture for that build, else the map's. */
export function menuArt(cls: ClassId, tiers: readonly number[], ult?: number, nvg = false): string | null {
  const lk = LOOK3D[cls];
  if (lk) {
    if (nvg) { const g = `u/${cls}/card/${lk(tiers, ult)}-nvg`; if (meta[g]) return g; }
    const k = `u/${cls}/card/${lk(tiers, ult)}`; if (meta[k]) return k;
  }
  return paintedArt(cls, tiers, ult) ?? unitArt(cls, tiers, ult, nvg);
}
/** A hero's picture at its level: a new stage at levels 5, 10, 15 and 20. */
export function heroArt(id: string, lv: number): string | null {
  const st = Math.max(0, Math.min(4, Math.floor(lv / 5))), key = `h/${id}/${st}`;
  return meta[key] ? key : null;
}
/** A zombie's picture by kind (greens by level) or a boss by its kind. */
export function zombieArt(kind: string | undefined, lv: number, bossKind?: string): string | null {
  const key = bossKind ? `boss/${bossKind}` : kind === 'green' ? `z/green${Math.max(1, Math.min(5, lv || 1))}` : `z/${kind}`;
  return meta[key] ? key : null;
}
/** The height of a sheet's reference figure (its base unit or level-3 green), in that sheet's pixels: every picture
 * from one sheet is scaled by the same factor, so upgrades that add a tall hat or a glow come out bigger, not smaller. */
export function refHeight(p: string): number {
  const ref = p.startsWith('u/') ? `u/${p.split('/')[1]}/base` :p.startsWith('h/') ? p.replace(/\/[^/]+$/, '/0') : p;
  const m = meta[ref] ?? meta[p];
  return m ? m[1] * m[3] : 1;
}
/** A picture for the DOM: an <img> source, or null when there is no painted art for it. */
export const artSrc = (p: string | null) => (p && meta[p] ? artUrl(p) : null);
