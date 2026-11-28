/** Device-only display preferences (not part of the save). */
const RANGES_PREF = 'zombie-idle-show-ranges';
let ranges: boolean = (() => { try { return localStorage.getItem(RANGES_PREF) === '1'; } catch { return false; } })();
/** Range lines on the battlefield: off by default. */
export const showRanges = () => ranges;
export function setShowRanges(on: boolean) { ranges = on; try { localStorage.setItem(RANGES_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const FPS_PREF = 'zombie-idle-show-fps';
let fps: boolean = (() => { try { return localStorage.getItem(FPS_PREF) === '1'; } catch { return false; } })();
/** FPS counter over the battlefield: off by default. */
export const showFps = () => fps;
export function setShowFps(on: boolean) { fps = on; try { localStorage.setItem(FPS_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const SKIP_PREF = 'zombie-idle-skip-anims';
let skip: boolean = (() => { try { return localStorage.getItem(SKIP_PREF) === '1'; } catch { return false; } })();
/** Skip cutscenes and reveal animations (evolutions, horde rewards, battleground changes); off by default. The commander
 * name scene and choosing a unit's ultimate weapon still happen. */
export const skipAnims = () => skip;
export function setSkipAnims(on: boolean) { skip = on; try { localStorage.setItem(SKIP_PREF, on ? '1' : '0'); } catch { /* storage blocked */ } }

const GFX_PREF = 'zombie-idle-graphics';
export type Graphics = 'auto' | 'high' | 'medium' | 'low';
/** Graphics preset. Auto: trims effects and resolution as needed to hold the screen's full frame rate. High: every effect
 * (resolution only drops if the phone really struggles). Medium: fewer effects, 1.5× resolution. Low: minimal effects,
 * 1× resolution. Older versions' "FPS Stability" switch maps on → Auto, off → High. */
let gfx: Graphics = (() => {
  try {
    const v = localStorage.getItem(GFX_PREF);
    if (v === 'auto' || v === 'high' || v === 'medium' || v === 'low') return v;
    return localStorage.getItem('zombie-idle-fps-stable') === '1' ? 'auto' : 'high';
  } catch { return 'high'; }
})();
export const graphics = () => gfx;
export function setGraphics(g: Graphics) { gfx = g; try { localStorage.setItem(GFX_PREF, g); } catch { /* storage blocked */ } }
