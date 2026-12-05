// Live 3D soldiers (owner 2026-12-05 test, behind Settings → 3D units): the Rifleman's Meshy models drawn in 3D so it
// turns freely to aim, instead of picking one of five pictures. One small three.js renderer draws every soldier into its
// own cell of an atlas canvas (only when its look, facing or recoil changed); Phaser shows each cell as an ordinary
// sprite, so soldiers still sort with everything else on the battlefield. Loaded only when the switch is on.
// Models: public/art/3d/rifle (tools/art/export3d.py): bodies posed holding a rifle with an empty "mount" where the gun's
// stock goes; guns with every attachment as a named part ("att-<name>") and empties "tip", "tip-suppressor" and "lens".
// Metres, feet at the origin, facing +z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Parts3 { body: string; gun: string; atts: string[] }
/** One soldier's picture in the atlas: the frame name, its size in pixels, and where the feet, muzzle and laser lens are
 * (pixels from the cell's top left). */
export interface Frame3 { name: string; c: number; feet: [number, number]; tip: [number, number]; lens?: [number, number] }

/** The Rifleman's model parts for a build: must match `rifleLook` in artlib.ts and tools/art/rifle3d.py. */
export function rifleParts(t: readonly number[], ult?: number): Parts3 {
  if (ult !== undefined) {
    const u = Math.max(0, Math.min(2, ult));
    return [{ body: 'ult1', gun: 'p1t5', atts: ['laser', 'reddot', 'suppressor'] }, { body: 'ult2', gun: 'p2t5', atts: ['drum'] }, { body: 'ult3', gun: 'm1', atts: [] }][u];
  }
  const top = Math.max(t[0], t[1], t[2]), body = top >= 4 ? 3 : top >= 2 ? 2 : top >= 1 ? 1 : 0;
  const gun = t[0] >= 5 ? 'p1t5' : t[0] >= 3 ? 'scar' : t[1] >= 5 ? 'p2t5' : t[1] >= 3 ? 'm4' : 'm1';
  const a: string[] = [];
  if (t[0] >= 1) a.push('reddot');
  if (t[0] >= 2) a.push('suppressor');
  if (t[0] >= 4) a.push('laser');
  if (t[1] >= 1) a.push(t[1] >= 2 ? 'drum' : 'extmag');
  if (t[1] >= 4 && gun !== 'p2t5') a.push('bipod');
  return { body: `body${body}`, gun, atts: a.sort() };
}

const TILT = (35 * Math.PI) / 180;   // the camera looks down at 35°, as the painted and rendered art does
/** Metres across a cell, and how far down it the feet are. */
const V = 2.7, FY = 0.74;
/** Cells are drawn this much bigger than shown, then scaled down (crisper, like the painted art). */
const SS = 1.5;
const ATLAS = 2048, MAX_CELL = 320;
const OUTLINE = 0x1a1c16;
/** Metres of white hairline round each part (about a pixel on a phone). */
const WHITE_EDGE = 0;
const DARK_EDGE = true;

export class Live3D {
  readonly canvas = document.createElement('canvas');
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private holder = new THREE.Group();
  private cam: THREE.OrthographicCamera;
  private loader = new GLTFLoader();
  private files = new Map<string, THREE.Object3D | null>();   // null: loading (or failed)
  private models = new Map<string, { root: THREE.Group; tip: THREE.Object3D; lens?: THREE.Object3D }>();
  private slots = new Map<number, { cell: number; sig: string; f: Frame3 | null }>();
  private free: number[] = [];
  private cell = 0; private cols = 0; private side = 0;
  /** Changes whenever the atlas is started again (a new texture is needed). */
  get layout() { return `${this.cell}x${this.cols}`; }
  private toon: THREE.DataTexture;
  /** Did any cell change this frame (the texture must be uploaded again)? */
  dirty = false;
  /** Pixels per metre of the soldier picture size it was last asked for. */
  private ppm = 0;
  /** How tall body0 facing the camera is on screen, in metres (its picture's height). */
  private frontH = 0;
  private base: string; private q: string;
  constructor(base: string, q = '') {
    this.base = base; this.q = q;
    this.canvas.width = this.canvas.height = 64;
    this.r = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    this.r.setClearColor(0x000000, 0);
    this.r.autoClear = false;
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.OrthographicCamera(-V / 2, V / 2, V / 2, -V / 2, 0.1, 60);
    const up = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)), dir = new THREE.Vector3(0, -Math.sin(TILT), -Math.cos(TILT));
    const target = new THREE.Vector3(0, ((FY - 0.5) * V) / Math.cos(TILT), 0);
    this.cam.position.copy(target).addScaledVector(dir, -20); this.cam.up.copy(up); this.cam.lookAt(target);
    this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
    // flat cartoon light: strong ambient, one key light from the upper left, toon steps
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 6, 5); this.scene.add(key);
    this.scene.add(this.holder);
    const steps = new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]);
    this.toon = new THREE.DataTexture(steps, 3, 1, THREE.RGBAFormat); this.toon.minFilter = this.toon.magFilter = THREE.NearestFilter; this.toon.needsUpdate = true;
  }

  private load(name: string): THREE.Object3D | null {
    if (this.files.has(name)) return this.files.get(name)!;
    this.files.set(name, null);
    this.loader.load(`${this.base}${name}.glb${this.q}`, (g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const old = m.material as THREE.MeshStandardMaterial;
        const mat = new THREE.MeshToonMaterial({ map: old.map ?? null, color: old.map ? 0xffffff : old.color, gradientMap: this.toon });
        // punchier colour, to sit with the painted cartoon art (as tools/art/cut3d.py does for the pictures)
        mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = clamp((mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 1.25) * 1.08 - 0.5) * 1.12 + 0.5, 0.0, 1.0);'); };
        m.material = mat;
        old.dispose();
      });
      this.files.set(name, g.scene);
      if (name === 'body0') this.measure(g.scene);
    }, undefined, () => { /* stays null: that look is drawn from pictures */ });
    return null;
  }
  /** The picture height of body0 seen from the front: matches the painted art's size. */
  private measure(o: THREE.Object3D) {
    const up = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)), v = new THREE.Vector3();
    let lo = 1e9, hi = -1e9;
    o.updateMatrixWorld(true);
    o.traverse((x) => {
      const m = x as THREE.Mesh, pos = m.isMesh ? m.geometry.getAttribute('position') : null;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) { const d = v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).dot(up); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    });
    this.frontH = hi - lo;
  }
  /** A dark edge round a part: the same shape a touch bigger, inside out. */
  private smoothed = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  /** The shape with its seams welded and smooth normals, so the edge swells evenly instead of cracking at UV seams. */
  private smooth(g: THREE.BufferGeometry) {
    let h = this.smoothed.get(g);
    if (!h) {
      const p = new THREE.BufferGeometry(); p.setAttribute('position', g.getAttribute('position'));
      if (g.index) p.setIndex(g.index);
      h = mergeVertices(p, 1e-4); h.computeVertexNormals(); this.smoothed.set(g, h);
    }
    return h;
  }
  private hull(m: THREE.Mesh, w: number) {
    const shell = (col: number, ww: number, op: number) => {
      const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide, transparent: op < 1, opacity: op });
      mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${ww.toFixed(4)};`); };
      const h = new THREE.Mesh(this.smooth(m.geometry), mat); h.name = 'hull'; m.add(h);
    };
    if (DARK_EDGE) shell(OUTLINE, w, 1);
    // a white hairline outside the dark edge, as the painted soldiers have (owner 2026-12-03: they stand out from the map)
    if (WHITE_EDGE) shell(0xffffff, w + WHITE_EDGE, 0.8);
  }
  private model(p: Parts3) {
    const key = `${p.body}|${p.gun}|${p.atts.join('.')}`;
    let md = this.models.get(key);
    if (md) return md;
    const body = this.load(p.body), gun = this.load(`gun-${p.gun}`);
    if (!body || !gun) return null;
    const root = new THREE.Group(), b = body.clone(true), g = gun.clone(true);
    root.add(b);
    const meshes = (o: THREE.Object3D) => { const a: THREE.Mesh[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh) a.push(x as THREE.Mesh); }); return a; };
    for (const m of meshes(b)) this.hull(m, 0.016);
    const mount = b.getObjectByName('mount');
    for (const c of [...g.children]) {
      if (c.name.startsWith('att-') && !p.atts.includes(c.name.slice(4))) { g.remove(c); continue; }
      for (const m of meshes(c)) this.hull(m, 0.01);
    }
    (mount ?? b).add(g);
    const tip = g.getObjectByName(p.atts.includes('suppressor') ? 'tip-suppressor' : 'tip') ?? g;
    md = { root, tip, lens: p.atts.includes('laser') ? g.getObjectByName('lens') : undefined };
    this.models.set(key, md);
    return md;
  }

  /** Get ready for a frame: the soldiers' picture height in pixels (the painted front view's), and who is still here. */
  begin(frontPx: number, alive: Set<number>) {
    this.dirty = false;
    for (const [id, s] of this.slots) if (!alive.has(id)) { this.free.push(s.cell); this.slots.delete(id); }
    if (!this.frontH) { this.load('body0'); return false; }
    const ppm = frontPx / this.frontH, cell = Math.min(MAX_CELL, Math.max(48, Math.ceil((V * ppm * SS) / 8) * 8));
    // The atlas is only as big as the soldiers need (it is uploaded to the GPU whenever a cell changes): a new cell size
    // (the field changed) or more or far fewer soldiers starts it again, and every cell is drawn again.
    const cols = Math.min(Math.floor(ATLAS / cell), Math.max(2, Math.ceil(Math.sqrt(alive.size))));
    if (cell !== this.cell || cols > this.cols || cols < this.cols - 1) {
      this.cell = cell; this.cols = cols; this.side = cols * cell;
      this.r.setSize(this.side, this.side, false);
      this.slots.clear(); this.free = [];
      for (let i = this.cols * this.cols - 1; i >= 0; i--) this.free.push(i);
      this.r.setScissorTest(false); this.r.clear(); this.dirty = true;
    }
    this.ppm = ppm;
    return true;
  }
  /** Scale to draw a cell at, so the soldier comes out at the asked size. */
  get scale() { return (V * this.ppm) / this.cell; }

  /** Draw soldier `id` aiming at screen angle `ang` (0 right, π/2 down), pushed back by `kick` (0–1). Null until its
   * models have loaded (draw the picture meanwhile). */
  draw(id: number, p: Parts3, ang: number, kick: number): Frame3 | null {
    const md = this.model(p);
    if (!md || !this.cell) return null;
    let s = this.slots.get(id);
    if (!s) { const cell = this.free.pop(); if (cell === undefined) return null; s = { cell, sig: '', f: null }; this.slots.set(id, s); }
    // the ground direction that looks like `ang` on screen (the ground is squashed by the camera's tilt)
    const gx = Math.cos(ang), gz = Math.sin(ang) / Math.sin(TILT), yaw = Math.atan2(gx, gz);
    const yawQ = Math.round(yaw * 120) / 120, kq = Math.round(kick * 10) / 10;
    const sig = `${p.body}${p.gun}${p.atts.join('.')}|${yawQ}|${kq}`;
    if (s.sig === sig && s.f) return s.f;
    s.sig = sig;
    md.root.rotation.set(0, yawQ, 0);
    md.root.position.set(-Math.sin(yawQ) * kq * 0.07, 0, -Math.cos(yawQ) * kq * 0.07);
    md.root.updateMatrixWorld(true);
    this.holder.clear(); this.holder.add(md.root);
    const C = this.cell, col = s.cell % this.cols, row = Math.floor(s.cell / this.cols);
    const x = col * C, y = this.side - (row + 1) * C;
    this.r.setViewport(x, y, C, C); this.r.setScissor(x, y, C, C); this.r.setScissorTest(true);
    this.r.clear(); this.r.render(this.scene, this.cam);
    this.dirty = true;
    const px = (o: THREE.Object3D): [number, number] => {
      const v = o.getWorldPosition(new THREE.Vector3()).project(this.cam);
      return [((v.x + 1) / 2) * C, ((1 - v.y) / 2) * C];
    };
    s.f = { name: `c${s.cell}`, c: C, feet: [C / 2, FY * C], tip: px(md.tip), lens: md.lens ? px(md.lens) : undefined };
    return s.f;
  }
  /** Cell rectangles for the texture's frames. */
  frameRect(name: string): [number, number, number] { const i = +name.slice(1); return [(i % this.cols) * this.cell, Math.floor(i / this.cols) * this.cell, this.cell]; }
}
