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

const DIR16_PREF = 'zombie-coop-dir-16';
let dir16: boolean = (() => { try { return localStorage.getItem(DIR16_PREF) === '1'; } catch { return false; } })();
/** Test (owner 2026-12-05): 3D-rendered soldiers turn in 16 directions (22.5° steps) instead of 8; off by default. */
export const dir16On = () => dir16;
export function setDir16(on: boolean) { dir16 = on; try { localStorage.setItem(DIR16_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }
