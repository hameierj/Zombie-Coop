import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Blast Bolts', tiers: [
      t('Broadheads', 180, '+1 damage.', { dmg: 1 }),
      t('Heavy Draw', 380, '+5% range and +2 pierce.', { range: 0.05, targets: 2 }),
      t('Explosive Tips', 1200, 'Bolts explode around the target (explosions break armour).', { splash: 0.07, blast: true, evo: 0 }),
      t('Bunker Bolts', 4200, '+3 damage, bigger blasts, double damage to big zombies.', { dmg: 3, splash: 0.03, bossDmg: 2, evo: 0 }),
      t('Siege Ballista', 44000, '+12 damage, huge blasts, triple damage to big ones.', { dmg: 12, splash: 0.05, bossDmg: 3, evo: 0 }),
    ] },
    { name: 'Repeater', tiers: [
      t('Quick Nock', 180, 'Fires 25% faster.', { rate: 1.25 }),
      t('Double Shot', 400, '+3 pierce, 20% faster.', { targets: 3, rate: 1.2 }),
      t('Volley', 1300, 'Fires volleys: ×1.8 arrows, +2 pierce.', { rate: 1.8, targets: 2, evo: 1 }),
      t('Arrow Storm', 4500, '×2 arrows, +6 pierce.', { rate: 2, targets: 6, evo: 1 }),
      t('Thousand Arrows', 42000, '×2.5 arrows, +2 damage, +10 pierce.', { rate: 2.5, dmg: 2, targets: 10, evo: 1 }),
    ] },
    { name: 'Trapper', tiers: [
      t('Keen Eye', 150, 'Sees stealth zombies.', { detect: true }),
      t('Barbed Arrows', 400, 'Zombies bleed: 0.5 hits a second for a few seconds.', { burn: 0.5 }),
      t('Poison Arrows', 1500, 'Poison: 1.5 hits a second. Sets spike traps at a spot you pick: each one catches 4 zombies (6 hits and a stun).', { burn: 1.5, zone: { kind: 'trap', name: 'Spike trap', every: 7, dur: 40, r: 0.035, dmg: 6, stun: 1, uses: 4, aimed: true } }),
      t("Tracker's Mark", 4000, 'Marked zombies take 30% more damage; +10% range. Traps catch 6 zombies for 15 hits.', { mark: 0.3, range: 0.1, zone: { kind: 'trap', name: 'Bear trap', every: 6, dur: 40, r: 0.035, dmg: 15, stun: 1.5, uses: 6, aimed: true } }),
      t('Master Huntsman', 32000, '40% crits that hit ×4; soldiers in its range get +10% range. Traps catch 10 zombies for 40 hits.', { crit: 0.4, critx: 2, aura: { range: 0.1 }, zone: { kind: 'trap', name: 'Dead-fall', every: 5, dur: 40, r: 0.04, dmg: 40, stun: 2, uses: 10, aimed: true } }),
    ] },
  ],
};
