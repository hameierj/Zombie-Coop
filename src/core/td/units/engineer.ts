import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Traps', tiers: [
      t('Caltrops', 250, 'Builds caltrops at a spot you pick: each patch cuts 3 zombies (3 hits).', { zone: { kind: 'trap', name: 'Caltrops', every: 8, dur: 40, r: 0.035, dmg: 3, stun: 0.3, uses: 3, aimed: true } }),
      t('Spike Strip', 600, 'Each trap catches 5 zombies for 6 hits.', { zone: { kind: 'trap', name: 'Spike strip', every: 7, dur: 40, r: 0.035, dmg: 6, stun: 0.6, uses: 5, aimed: true } }),
      t('Bear Traps', 1800, 'Traps hold what they catch: 8 zombies, 16 hits, a long stun.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 6, dur: 40, r: 0.035, dmg: 16, stun: 1.6, uses: 8, aimed: true } }),
      t('Trap Factory', 5200, 'A trap every 4 s: 12 zombies, 40 hits.', { evo: 0, zone: { kind: 'trap', name: 'Bear trap', every: 4, dur: 40, r: 0.04, dmg: 40, stun: 2, uses: 12, aimed: true } }),
      t('Death Trap', 42000, 'A trap every 3 s: 20 zombies, 120 hits.', { evo: 0, zone: { kind: 'trap', name: 'Death trap', every: 3, dur: 40, r: 0.045, dmg: 120, stun: 2.5, uses: 20, aimed: true } }),
    ] },
    { name: 'Shredder', tiers: [
      t('Rivet Gun', 200, '+1 damage and punches through armour.', { dmg: 1, ap: true }),
      t('Compressor', 450, 'Fires 30% faster; shoves zombies back.', { rate: 1.3, knock: 0.008 }),
      t('Shredder', 2200, 'Builds a shredder at a spot you pick: it drags zombies in and grinds them (6 a second).', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 9, dur: 5, r: 0.07, dps: 6, aimed: true } }),
      t('Industrial Shredder', 6500, 'A bigger shredder that grinds 16 a second.', { evo: 1, zone: { kind: 'shredder', name: 'Shredder', every: 8, dur: 6, r: 0.09, dps: 16, aimed: true } }),
      t('The Maw', 52000, 'It never stops: a huge shredder that grinds 50 a second.', { evo: 1, zone: { kind: 'shredder', name: 'The Maw', every: 7, dur: 7, r: 0.12, dps: 50, aimed: true } }),
    ] },
    { name: 'Sentry', tiers: [
      t('Tool Belt', 180, 'Fires 25% faster.', { rate: 1.25 }),
      t('Scrap Collector', 500, 'Sells scrap: $20 at the end of every wave.', { income: 20 }),
      t('Sentry Gun', 1700, 'Sets up a sentry gun: ×2 fire rate, +1 pierce, sees stealth zombies.', { rate: 2, targets: 1, detect: true }),
      t('Twin Sentry', 5000, '×1.8 fire rate, +2 damage.', { rate: 1.8, dmg: 2 }),
      t('Sentry Nest', 38000, '+6 damage, ×1.5 fire rate; soldiers in its range fire 20% faster.', { dmg: 6, rate: 1.5, aura: { rate: 1.2 } }),
    ] },
  ],
};
