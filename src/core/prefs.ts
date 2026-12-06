/** Device-only display preferences (not part of the save). */
const RANGES_PREF = 'zombie-coop-show-ranges';
let ranges: boolean = (() => { try { return localStorage.getItem(RANGES_PREF) === '1'; } catch { return false; } })();
/** Range lines on the battlefield: off by default. */
export const showRanges = () => ranges;
export function setShowRanges(on: boolean) { ranges = on; try { localStorage.setItem(RANGES_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const FPS_PREF = 'zombie-coop-show-fps';
let fps: boolean = (() => { try { return localStorage.getItem(FPS_PREF) === '1'; } catch { return false; } })();
/** FPS counter over the battlefield: off by default. */
export const showFps = () => fps;
export function setShowFps(on: boolean) { fps = on; try { localStorage.setItem(FPS_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const SKIP_PREF = 'zombie-coop-skip-anims';
let skip: boolean = (() => { try { return localStorage.getItem(SKIP_PREF) === '1'; } catch { return false; } })();
/** Skip cutscenes and reveal animations (evolutions, horde rewards, battleground changes); off by default. The commander
 * name scene and choosing a unit's ultimate weapon still happen. */
export const skipAnims = () => skip;
export function setSkipAnims(on: boolean) { skip = on; try { localStorage.setItem(SKIP_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const GFX_PREF = 'zombie-coop-graphics';
export type Graphics = 'auto' | 'high' | 'medium' | 'low';
/** Graphics preset. Auto: trims effects and resolution as needed to hold the screen's full frame rate. High: every effect
 * (resolution only drops if the phone really struggles). Medium: fewer effects, 1.5× resolution. Low: minimal effects,
 * 1× resolution. Older versions' "FPS Stability" switch maps on → Auto, off → High. */
let gfx: Graphics = (() => {
  try {
    const v = localStorage.getItem(GFX_PREF);
    if (v === 'auto' || v === 'high' || v === 'medium' || v === 'low') return v;
    return localStorage.getItem('zombie-coop-fps-stable') === '1' ? 'auto' : 'high';
  } catch { return 'high'; }
})();
export const graphics = () => gfx;
export function setGraphics(g: Graphics) { gfx = g; try { localStorage.setItem(GFX_PREF, g); } catch { /* storage blocked */ } }

const LIVE3D_PREF = 'zombie-coop-live-3d';
let live3d: boolean = (() => { try { return localStorage.getItem(LIVE3D_PREF) === '1'; } catch { return false; } })();
/** Test (owner 2026-12-05): soldiers with 3D models (the Rifleman) drawn live in 3D, turning freely; off by default. */
export const live3dOn = () => live3d;
export function setLive3d(on: boolean) { live3d = on; try { localStorage.setItem(LIVE3D_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const DIRS_PREF = 'zombie-coop-dirs';
let dirs: 8 | 16 | 32 = (() => { try { const v = Number(localStorage.getItem(DIRS_PREF)); return v === 8 || v === 16 ? v : 32; } catch { return 32; } })();
/** Test (owner 2026-12-05): how many directions 3D-rendered soldiers turn in (8, 16 or 32); 32 by default (owner 2026-12-06: "32 looks the best"). */
export const dirCount = () => dirs;
export function setDirCount(n: 8 | 16 | 32) { dirs = n; try { localStorage.setItem(DIRS_PREF, String(n)); } catch { /* storage blocked */ } }
