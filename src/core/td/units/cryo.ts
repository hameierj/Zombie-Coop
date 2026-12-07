import { t, type Unit } from './kit.ts';

// Handyman (owner 2026-12-07; replaces the Cryo Trooper under the same id, so old saves keep their unit): melee with a
// wrench. Handyman = raw damage through bigger tools (a power drill at 3, an industrial chainsaw at 5); Electrician =
// speed, and from tier 3 live wires laid across the road at a spot you pick (a shock field); Plumber = a burst pipe at a
// spot you pick whose stream pushes zombies back (a 'water' zone), and from tier 2 the spray freezes: an icy patch that
// grows and slows harder through a chest freezer to a walk-in commercial freezer.
const pipe = (name: string, r: number, push: number, slow = 0, stun = 0) =>
  ({ kind: 'water' as const, name, every: 2, dur: 2.6, r, push, pushMax: 0.05 + push * 0.03, slow, stun, aimed: true });
const wire = (name: string, r: number, dps: number, stun: number) => ({ kind: 'shock' as const, name, every: 5, dur: 5.4, r, dps, stun, aimed: true });
export const unit: Unit = {
  paths: [
    { name: 'Handyman', tiers: [
      t('Heavy Wrench', 300, '+1 damage.', { dmg: 1 }),
      t('Claw Hammer', 650, '+1 damage and breaks armour.', { dmg: 1, ap: true }),
      t('Power Drill', 2400, 'A power drill: +4 damage, drills through 1 more zombie.', { dmg: 4, targets: 1, evo: 1 }),
      t('Circular Saw', 7500, '+7 damage, cuts through 2 more, double damage to big zombies.', { dmg: 7, targets: 2, bossDmg: 2, evo: 1 }),
      t('Industrial Chainsaw', 48000, 'An industrial chainsaw: +28 damage, triple damage to big zombies, chews through everything in reach.', { dmg: 28, bossDmg: 3, targets: 3, splash: 0.03, evo: 1 }),
    ] },
    { name: 'Electrician', tiers: [
      t('Rubber Gloves', 300, 'Works 20% faster.', { rate: 1.2 }),
      t('Cordless Driver', 600, 'Works 25% faster.', { rate: 1.25 }),
      t('Live Wire', 2300, 'Works 25% faster and strings a live wire across the road at a spot you pick: zombies on it are zapped and some stunned.', { rate: 1.25, evo: 0, zone: wire('Live wire', 0.07, 2, 0.2) }),
      t('Junction Box', 7000, 'Works 40% faster; a bigger tangle of wires that zaps harder and stuns more.', { rate: 1.4, evo: 0, zone: wire('Junction box', 0.09, 5, 0.35) }),
      t('High Voltage', 42000, 'Works twice as fast; a high-voltage grid that fries anything on it and stuns half.', { rate: 2, evo: 0, zone: wire('High voltage', 0.12, 16, 0.5) }),
    ] },
    { name: 'Plumber', tiers: [
      t('Burst Pipe', 400, 'Bursts a pipe beside the road at a spot you pick: its stream pushes zombies back.', { zone: pipe('Burst pipe', 0.07, 1.6) }),
      t('Frozen Spray', 750, 'The spray freezes in the air: an icy patch that slows zombies by 30%, and the stream still pushes them back.', { zone: pipe('Frozen spray', 0.08, 1.6, 0.3) }),
      t('Water Main', 2600, 'A water main: a harder push and a wider icy patch that slows by 45%.', { evo: 1, zone: pipe('Water main', 0.1, 2.2, 0.45) }),
      t('Chest Freezer', 8000, 'A chest freezer by the road: 60% slower over a wider patch, and 15% freeze solid.', { evo: 1, zone: pipe('Chest freezer', 0.12, 2.2, 0.6, 0.15) }),
      t('Commercial Freezer', 40000, 'A walk-in commercial freezer: a huge patch 80% slower, 40% freeze solid, and the hardest push.', { evo: 1, zone: pipe('Commercial freezer', 0.15, 3, 0.8, 0.4) }),
    ] }],
  ults: [
    { name: 'The Wrecking Crew', line: 'Hard hat, tool belt and a demolition saw. Far more damage, armour means nothing, and big zombies take four times as much.',
      mods: { dmgMul: 2.5, ap: true, bossDmg: 4, splash: 0.04, targets: 2 } },
    { name: 'Power Station', line: 'Wired into the grid. Works far faster, and the whole road around the spot crackles: a huge grid that stuns most of what crosses it.',
      mods: { dmgMul: 1.5, rate: 1.6, zone: { kind: 'shock', name: 'Power station', every: 3, dur: 3.4, r: 0.16, dps: 40, stun: 0.7, aimed: true } } },
    { name: 'Cold Storage', line: 'A refrigerated warehouse. A vast frozen patch: 90% slower, most of it freezes solid, and the pipes blast zombies right back.',
      mods: { dmgMul: 1.5, zone: { kind: 'water', name: 'Cold storage', every: 2, dur: 2.6, r: 0.19, push: 3.5, pushMax: 0.16, slow: 0.9, stun: 0.6, aimed: true } } },
  ],
  know: { chains: ['Handyman', 'Electrician', 'Plumber'], perks: [
    [['🔧', 'Torque Wrench', { dmg: 1 }], ['🪚', 'Sharp Blades', { bossDmg: 1.5 }], ['🧰', 'Full Toolbox', { targets: 1 }]],
    [['⚡', 'Fast Hands', { rate: 1.1 }], ['🔌', 'Spare Fuse', { stun: 0.08 }], ['🔋', 'Battery Pack', { rate: 1.08 }]],
    [['🚿', 'Long Hose', { range: 0.05 }], ['🧊', 'Ice Maker', { slow: 0.3 }], ['🪣', 'Bucket Brigade', { knock: 0.006 }]],
  ] },
};
