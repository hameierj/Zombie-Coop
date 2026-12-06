// Shared pieces for the unit files (owner 2026-12-06: the unit rework puts each soldier in its own file).
// A unit: its three upgrade paths (path 1 damage, path 2 speed, path 3 utility where the unit allows), one Ultimate per
// path, and its knowledge branches (a General branch is added for every unit in knowledge.ts; `know` holds the three
// path-themed branches, three perks each). Every perk works on every soldier of the type, whatever its upgrades.
import type { Mods, Path, Tier } from '../data.ts';

export const t = (name: string, cost: number, desc: string, mods: Mods): Tier => ({ name, cost, desc, mods });
/** A knowledge perk: icon, name, and the mods every soldier of the type gets (softened by PERK_POWER). */
export type Perk = [string, string, Mods];
/** An Ultimate (one per path): it keeps the soldier's own build (the path at 5 and the second path) and adds `mods`. */
export interface Ult { name: string; line: string; mods: Mods }
export interface Unit {
  paths: [Path, Path, Path];
  ults?: [Ult, Ult, Ult];
  /** The three path branches' names and perks (the General branch comes first and is the same for every unit). */
  know?: { chains: [string, string, string]; perks: [[Perk, Perk, Perk], [Perk, Perk, Perk], [Perk, Perk, Perk]] };
}
