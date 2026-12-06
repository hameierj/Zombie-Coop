import { t, type Unit } from './kit.ts';

// Hunter (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): long range, every arrow pierces a line.
// Blast Bolts = damage and explosions (a compound bow with explosive tips at 3, a shoulder ballista at 5); Repeater =
// arrows per second (a repeating crossbow at 3, a crank-fed gatling crossbow at 5); Trapper = control: bleeding, poison,
// slows and spike traps on the road (a recurve bow with poison arrows at 3, a horn bow at 5).
export const unit: Unit = {
  paths: [
    { name: 'Blast Bolts', tiers: [
      t('Broadheads', 180, '+1 damage an arrow.', { dmg: 1 }),
      t('Heavy Draw', 380, 'Thick limbs for a harder pull: +5% range and +2 pierce.', { range: 0.05, targets: 2 }),
      t('Compound Bow', 1200, 'Swaps to a compound bow with explosive tips: bolts blow up around the target and break armour.', { splash: 0.07, blast: true, evo: 0 }),
      t('Bunker Bolts', 4200, 'A quiver of red bunker bolts: +3 damage, bigger blasts, double damage to big zombies.', { dmg: 3, splash: 0.03, bossDmg: 2, evo: 0 }),
      t('Siege Ballista', 44000, 'A shoulder ballista: +12 damage, huge blasts, triple damage to big ones.', { dmg: 12, splash: 0.05, bossDmg: 3, evo: 0 }),
    ] },
    { name: 'Repeater', tiers: [
      t('Quick Nock', 180, 'Fires 25% faster.', { rate: 1.25 }),
      t('Double Shot', 400, 'Two arrows nocked: fires 20% faster, +3 pierce.', { targets: 3, rate: 1.2 }),
      t('Repeating Crossbow', 1300, 'Swaps to a repeating crossbow: ×1.8 arrows, +2 pierce.', { rate: 1.8, targets: 2, evo: 1 }),
      t('Twin Quivers', 4500, 'A quiver on each hip: ×2 arrows, +6 pierce.', { rate: 2, targets: 6, evo: 1 }),
      t('Thousand Arrows', 42000, 'A crank-fed gatling crossbow: ×2.5 arrows, +2 damage, +10 pierce.', { rate: 2.5, dmg: 2, targets: 10, evo: 1 }),
    ] },
    { name: 'Trapper', tiers: [
      t('Keen Eye', 150, 'Sees stealth zombies.', { detect: true }),
      t('Barbed Arrows', 400, 'Zombies bleed (0.5 hits a second) and are slowed by 10%.', { burn: 0.5, slow: 0.1 }),
      t('Recurve Bow', 1500, 'Swaps to a recurve bow with poison arrows: poison 1.5 hits a second, slows zombies by 20%.', { burn: 1.5, slow: 0.2 }),
      t('Snare Traps', 4000, '+10% range; slows by 25%. Sets snares at a spot you pick: each catches 6 zombies for 15 hits and holds them 1.5 s.', { slow: 0.25, range: 0.1, zone: { kind: 'trap', name: 'Snare', every: 6, dur: 40, r: 0.035, dmg: 15, stun: 1.5, uses: 6, aimed: true } }),
      t('Master Huntsman', 32000, 'A horn bow, traps and poison together: poison 8 a second, slows by 35%. Traps catch 10 zombies for 40 hits and hold them 2.5 s.', { burn: 8, slow: 0.35, zone: { kind: 'trap', name: 'Dead-fall', every: 5, dur: 40, r: 0.04, dmg: 40, stun: 2.5, uses: 10, aimed: true } }),
    ] },
  ],
  ults: [
    { name: 'The Wild Hunt', line: 'A bone mask and the ballista. Its bolts hit far harder and blow a whole crowd apart.',
      mods: { dmgMul: 2.5, splash: 0.05, targets: 4, bossDmg: 3.5 } },
    { name: 'Ranger Lord', line: 'A green hood and cloak. Shoots faster than ever and looses a rain of 20 arrows every 4 seconds.',
      mods: { rate: 1.6, dmgMul: 1.5, targets: 3, burst: { every: 4, shots: 20 } } },
    { name: 'The Huntsman', line: 'A wolf pelt. Its wolf traps catch 14 zombies for 80 hits, and its arrows stop even a boss for 1.5 seconds.',
      mods: { dmgMul: 1.8, slow: 0.4, bossStun: 1.5, zone: { kind: 'trap', name: 'Wolf trap', every: 4, dur: 40, r: 0.045, dmg: 80, stun: 3, uses: 14, aimed: true } } },
  ],
  know: { chains: ['Blast Bolts', 'Repeater', 'Trapper'], perks: [
    [['🪶', 'Fletching', { dmg: 1 }], ['🧨', 'Powder Tips', { splash: 0.03 }], ['🔺', 'Heavy Heads', { bossDmg: 1.5 }]],
    [['✋', 'Quick Hands', { rate: 1.1 }], ['🎒', 'Spare Quiver', { rate: 1.1 }], ['🏹', 'Split Shot', { targets: 1 }]],
    [['📌', 'Nail Pouch', { pzone: { kind: 'trap', name: 'a scatter of nails', every: 8, dur: 30, r: 0.03, dmg: 3, stun: 0.3, uses: 3 } }], ['🐍', 'Venom', { burn: 1 }], ['👣', 'Tracker', { range: 0.06 }]],
  ] },
};
