import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Shatter', tiers: [
      t('Ice Shards', 350, '+1 damage.', { dmg: 1 }),
      t('Brittle', 700, 'Chilled zombies take 15% more damage from everyone.', { mark: 0.15 }),
      t('Icicle Lance', 2600, '+3 damage and breaks armour.', { dmg: 3, ap: true, evo: 1 }),
      t('Shatter', 8500, '+6 damage; they take 30% more damage; double damage to big zombies.', { dmg: 6, mark: 0.3, bossDmg: 2, evo: 1 }),
      t('Glacier Breaker', 50000, '+25 damage, triple damage to big zombies; they take 50% more damage.', { dmg: 25, bossDmg: 3, mark: 0.5, evo: 1 }),
    ] },
    { name: 'Deep Freeze', tiers: [
      t('Colder Mist', 300, 'Slows by 45%.', { slow: 0.45 }),
      t('Flash Freeze', 650, 'Freezes a quarter of what it hits.', { stun: 0.25 }),
      t('Cryo Cannon', 2200, 'Freezes 40%, +4 pierce, fires 30% faster.', { stun: 0.4, targets: 4, rate: 1.3, evo: 0 }),
      t('Whiteout', 7500, 'Slows by 65%, freezes 55%, +6 pierce.', { slow: 0.65, stun: 0.55, targets: 6, evo: 0 }),
      t('Ice Age', 45000, 'Slows by 80%, freezes 75%, +12 pierce, and stops even a boss for 1.5 seconds (then not again for 6).', { slow: 0.8, stun: 0.75, targets: 12, bossStun: 1.5, evo: 0 }),
    ] },
    { name: 'Blizzard', tiers: [
      t('Wide Nozzle', 300, '+3 pierce.', { targets: 3 }),
      t('Long Hose', 500, '+8% range.', { range: 0.08 }),
      t('Ice Patch', 2400, 'Freezes a patch of road at a spot you pick: zombies crawl across it.', { zone: { kind: 'frost', name: 'Ice patch', every: 8, dur: 6, r: 0.08, slow: 0.6, aimed: true } }),
      t('Blizzard', 8000, 'A bigger patch that freezes a third of what steps on it; +6% range.', { range: 0.06, zone: { kind: 'frost', name: 'Blizzard', every: 7, dur: 6, r: 0.1, slow: 0.7, stun: 0.35, aimed: true } }),
      t('Permafrost', 40000, 'A huge patch that never thaws: slows by 85% and freezes half of what steps on it.', { zone: { kind: 'frost', name: 'Permafrost', every: 6, dur: 6, r: 0.13, slow: 0.85, stun: 0.5, aimed: true } }),
    ] }],
};
