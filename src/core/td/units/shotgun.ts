import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: "Dragon's Breath", tiers: [
      t('Hot Shells', 200, 'Sets zombies on fire: 0.6 hits a second.', { burn: 0.6 }),
      t('Dragon Shells', 600, 'Hotter fire (1.2 a second), +3% range.', { burn: 1.2, range: 0.03 }),
      t("Dragon's Breath", 1700, 'Fire 2.5 a second, +3 pierce. Leaves the road burning where it shoots.', { burn: 2.5, targets: 3, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3, r: 0.05, dps: 2.5 } }),
      t('Phosphor Rounds', 4800, 'Fire 8 a second (5 on the road); burning zombies take 15% more damage.', { burn: 8, mark: 0.15, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3.5, r: 0.055, dps: 5 } }),
      t('Inferno Cannon', 38000, 'Fire 20 a second on the zombies (12 on the road), +3 damage, and the flames spread to zombies nearby.', { burn: 20, dmg: 3, splash: 0.06, evo: 0, zone: { kind: 'fire', name: 'Inferno', every: 3, dur: 4, r: 0.07, dps: 12 } }),
    ] },
    { name: 'Full Auto', tiers: [
      t('Wide Choke', 150, '+2 pierce.', { targets: 2 }),
      t('Pump Action', 350, 'Fires 30% faster.', { rate: 1.3 }),
      t('Auto Shotgun', 1000, '×1.8 fire rate.', { rate: 1.8, evo: 1 }),
      t('Drum Mag', 3800, '×2 fire rate, +3 pierce.', { rate: 2, targets: 3, evo: 1 }),
      t('Lead Hurricane', 36000, '×2.5 fire rate, +2 damage, +8 pierce.', { rate: 2.5, dmg: 2, targets: 8, evo: 1 }),
    ] },
    { name: 'Breacher', tiers: [
      t('Slugs', 160, '+1 damage and breaks armour.', { dmg: 1, ap: true }),
      t('Breaching Rounds', 450, '+1 damage, shoves zombies back.', { dmg: 1, knock: 0.01 }),
      t('Flechettes', 1400, '+4 pierce and +6% range.', { targets: 4, range: 0.06 }),
      t('Door Kicker', 4500, '+4 damage; stuns 20% of the zombies it hits.', { dmg: 4, stun: 0.2 }),
      t('Siege Breaker', 40000, '+14 damage, triple damage to big zombies, huge knockback.', { dmg: 14, bossDmg: 3, knock: 0.03 }),
    ] },
  ],
};
