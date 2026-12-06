import { t, type Unit } from './kit.ts';

// Engineer (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): a nail gun, and things built on the road.
// Traps = road traps at a spot you pick (a trap crate at 3, a trap-making machine at 5); Shredder = drags zombies in
// and grinds them (a shredder at 3, The Maw at 5); Sentry = a sentry gun of its own (one at 3, four at 5).
export const unit: Unit = {
  paths: [
    { name: 'Traps', tiers: [
      t('Caltrops', 250, 'Scatters caltrops at a spot you pick: each patch cuts 3 zombies for 3 hits.', { zone: { kind: 'trap', name: 'Caltrops', every: 8, dur: 40, r: 0.035, dmg: 3, stun: 0.3, uses: 3, aimed: true } }),
      t('Spike Strip', 600, 'Spike strips: each catches 5 zombies for 6 hits.', { zone: { kind: 'trap', name: 'Spike strip', every: 7, dur: 40, r: 0.035, dmg: 6, stun: 0.6, uses: 5, aimed: true } }),
      t('Bear Traps', 1800, 'A crate of bear traps that hold what they catch: 8 zombies, 16 hits each, a long stun.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 6, dur: 40, r: 0.035, dmg: 16, stun: 1.6, uses: 8, aimed: true } }),
      t('Trap Factory', 5200, 'A trap every 4 s: 12 zombies, 40 hits each.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 4, dur: 40, r: 0.04, dmg: 40, stun: 2, uses: 12, aimed: true } }),
      t('Death Trap', 42000, 'A trap-making machine: a trap every 3 s that catches 20 zombies for 120 hits each.', { evo: 0, zone: { kind: 'trap', name: 'Death trap', every: 3, dur: 40, r: 0.045, dmg: 120, stun: 2.5, uses: 20, aimed: true } }),
    ] },
    { name: 'Shredder', tiers: [
      t('Rivet Gun', 200, '+1 damage and punches through armour.', { dmg: 1, ap: true }),
      t('Compressor', 450, 'Fires 30% faster and shoves zombies back.', { rate: 1.3, knock: 0.008 }),
      t('Shredder', 2200, 'Builds a shredder at a spot you pick: it drags zombies in and grinds them (6 hits a second).', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 9, dur: 5, r: 0.07, dps: 6, aimed: true } }),
      t('Industrial Shredder', 6500, 'A bigger shredder: 16 hits a second.', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 8, dur: 6, r: 0.09, dps: 16, aimed: true } }),
      t('The Maw', 52000, 'A huge grinder that hardly stops: 50 hits a second.', { evo: 1, zone: { kind: 'shredder', name: 'The Maw', every: 7, dur: 7, r: 0.12, dps: 50, aimed: true } }),
    ] },
    { name: 'Sentry', tiers: [
      t('Tool Belt', 180, 'Fires 25% faster.', { rate: 1.25 }),
      t('Scrap Collector', 500, 'Sells scrap: $20 at the end of every wave.', { income: 20 }),
      t('Sentry Gun', 1700, 'Sets up a sentry gun: ×2 fire rate, +1 pierce, sees stealth zombies.', { rate: 2, targets: 1, detect: true }),
      t('Twin Sentry', 5000, 'A second sentry: ×1.8 fire rate, +2 damage.', { rate: 1.8, dmg: 2 }),
      t('Sentry Nest', 38000, 'Four sentries: +6 damage, ×1.5 fire rate; soldiers in its range fire 20% faster.', { dmg: 6, rate: 1.5, aura: { rate: 1.2 } }),
    ] },
  ],
  ults: [
    { name: 'The Master Builder', line: 'Heavy coveralls and a welding apron full of tools. Builds a trap every 2 seconds that catches 30 zombies for 250 hits each.',
      mods: { dmgMul: 2, zone: { kind: 'trap', name: 'Master trap', every: 2, dur: 40, r: 0.05, dmg: 250, stun: 3, uses: 30, aimed: true } } },
    { name: 'The Maw', line: 'A welding mask and a grinder the size of a truck. A wider pull that grinds 150 hits a second.',
      mods: { dmgMul: 2, zone: { kind: 'shredder', name: 'The Maw', every: 6, dur: 8, r: 0.15, dps: 150, aimed: true } } },
    { name: 'Sentry Nest', line: 'A welding apron and four sentries with missile pods. Its shots explode around the target and hit big zombies hard.',
      mods: { dmgMul: 2.5, rate: 1.3, splash: 0.04, blast: true, bossDmg: 2 } },
  ],
  know: { chains: ['Traps', 'Shredder', 'Sentry'], perks: [
    [['📌', 'Nail Pouch', { pzone: { kind: 'trap', name: 'a scatter of nails', every: 8, dur: 30, r: 0.03, dmg: 3, stun: 0.3, uses: 3 } }],
      ['🔱', 'Sharp Spikes', { pzone: { kind: 'trap', name: 'sharpened spikes', every: 8, dur: 30, r: 0.03, dmg: 6, stun: 0.3, uses: 4 } }],
      ['🪤', 'Big Jaws', { pzone: { kind: 'trap', name: 'a bear trap', every: 8, dur: 30, r: 0.035, dmg: 8, stun: 1, uses: 4 } }]],
    [['⚙️', 'Strong Motor', { slow: 0.15 }], ['🪚', 'Sharp Blades', { dmgMul: 1.15 }], ['👄', 'Wide Mouth', { range: 0.05 }]],
    [['🛢️', 'Oiled Gears', { rate: 1.1 }], ['🛡️', 'Scrap Armour', { targets: 1 }], ['💾', 'Targeting Chip', { range: 0.04, crit: 0.06 }]],
  ] },
};
