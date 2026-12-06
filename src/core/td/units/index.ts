// Every soldier's upgrade paths, Ultimates and knowledge perks, one file per unit (owner 2026-12-06: the unit rework).
import type { ClassId } from '../../model.ts';
import type { Unit } from './kit.ts';
import { unit as pistol } from './pistol.ts';
import { unit as bow } from './bow.ts';
import { unit as shotgun } from './shotgun.ts';
import { unit as rifle } from './rifle.ts';
import { unit as sniper } from './sniper.ts';
import { unit as flamer } from './flamer.ts';
import { unit as grenade } from './grenade.ts';
import { unit as mg } from './mg.ts';
import { unit as drone } from './drone.ts';
import { unit as rail } from './rail.ts';
import { unit as mortar } from './mortar.ts';
import { unit as tesla } from './tesla.ts';
import { unit as farmer } from './farmer.ts';
import { unit as chemist } from './chemist.ts';
import { unit as banker } from './banker.ts';
import { unit as comms } from './comms.ts';
import { unit as engineer } from './engineer.ts';
import { unit as zoo } from './zoo.ts';
import { unit as heli } from './heli.ts';
import { unit as plane } from './plane.ts';
import { unit as cryo } from './cryo.ts';

export const UNITS: Record<string, Unit> = { pistol, bow, shotgun, rifle, sniper, flamer, grenade, mg, drone, rail, mortar, tesla, farmer, chemist, banker, comms, engineer, zoo, heli, plane, cryo } satisfies Partial<Record<ClassId, Unit>>;
