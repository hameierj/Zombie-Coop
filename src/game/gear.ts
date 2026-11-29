// Upgrade gear: which colour each path's gear takes (from what the path does), and the soldier pictures with their
// gear, cached by unit type and tiers (for the battlefield and for the panels).
import type { ClassId } from '../core/model.ts';
import { soldierDef, type Mods } from '../core/td/data.ts';
import { drawGearHero, drawGearGun, armedGearIcon, vehicle, vehicleIcon } from './art.ts';
import { FLYERS } from '../core/td/data.ts';

/** A path's colour, from the strongest theme in its tiers. */
export function pathAccent(cls: ClassId, p: number): string {
  const tiers = soldierDef(cls).paths?.[p]?.tiers ?? [];
  const has = (f: (m: Mods) => unknown) => tiers.some((t) => !!f(t.mods));
  if (has((m) => m.bounty || m.income || m.interest)) return '#ffd23f';
  if (has((m) => m.burn)) return '#ff7a1a';
  if (has((m) => m.slow)) return '#7fd8ff';
  if (has((m) => m.stun)) return '#b98aff';
  if (has((m) => m.blast || m.splash)) return '#c8a050';
  if (has((m) => m.aura)) return '#a878ff';
  if (has((m) => m.detect || m.mark)) return '#7ddc5a';
  if (has((m) => m.execute || m.bossDmg)) return '#e8e8f0';
  if (has((m) => m.ap)) return '#9aa6b8';
  if (has((m) => m.range)) return '#5ad0f0';
  if (has((m) => m.rate)) return '#ffd23f';
  if (has((m) => m.targets)) return '#4fd27a';
  return '#ff5a5a';
}
const accents = new Map<ClassId, [string, string, string]>();
export const accentsOf = (cls: ClassId) => { let a = accents.get(cls); if (!a) { a = [pathAccent(cls, 0), pathAccent(cls, 1), pathAccent(cls, 2)]; accents.set(cls, a); } return a; };
const bodies = new Map<string, HTMLCanvasElement>();
/** The soldier's body with its gear (frame 0 or 1). Null with no upgrades: the plain body is used. */
export function gearBody(cls: ClassId, tiers: readonly number[], frame: number): { key: string; canvas: HTMLCanvasElement } | null {
  if (!tiers.some((t) => t > 0)) return null;
  const key = `hero-${cls}-${frame}-g${tiers.join('')}`;
  let c = bodies.get(key);
  if (!c) { c = drawGearHero(cls, frame, tiers); bodies.set(key, c); }
  return { key, canvas: c };
}
/** The picture of a soldier with its gear and gun, for the DOM. */
export function gearIcon(cls: ClassId, tiers: readonly number[], evo: 0 | 1 | undefined): string | null {
  if (FLYERS[cls]) return vehicleIcon(cls, tiers, accentsOf(cls));   // flying units: the aircraft itself
  const g = gearBody(cls, tiers, 0);
  return g ? armedGearIcon(cls, evo, g.canvas, `gear-${cls}-${tiers.join('')}-${evo ?? 'b'}`, gearGun(cls, tiers, evo)?.canvas) : null;
}
const guns = new Map<string, HTMLCanvasElement>();
/** A flying unit's aircraft with its upgrade stripes (frame 0 or 1: rotors and propellers turning). */
export const gearVehicle = (cls: ClassId, tiers: readonly number[], frame: number) => vehicle(cls, tiers, accentsOf(cls), frame);
/** The gun with what its upgrades add to it. Null with no upgrades: the plain gun is used. */
export function gearGun(cls: ClassId, tiers: readonly number[], evo: 0 | 1 | undefined): { key: string; canvas: HTMLCanvasElement } | null {
  if (!tiers.some((t) => t > 0) || FLYERS[cls] || cls === 'banker') return null;   // (the Banker holds a coin, not a gun)
  const key = `gun-${cls}-${evo ?? 'b'}-g${tiers.join('')}`;
  let c = guns.get(key);
  if (!c) { c = drawGearGun(cls, tiers, evo, accentsOf(cls)); guns.set(key, c); }
  return { key, canvas: c };
}
// test handle (like ztd / zscene): render a soldier's gear picture from the console
(window as unknown as { zgear?: unknown }).zgear = { gearIcon, accentsOf };
