import { t, type Unit } from './kit.ts';

// Cryo Trooper (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): a short freezing spray over a crowd that
// slows and sometimes freezes. Shatter = damage to frozen zombies (an Icicle Lance at 3, an ice hammer launcher at 5);
// Deep Freeze = freeze chance and crowds (a Cryo Cannon at 3, twin cryo cannons that stop bosses at 5); Blizzard = an
// aimed frost patch (from tier 3; a snow cannon whose patch never thaws at 5).
export const unit: Unit = {
  paths: [
    { name: 'Shatter', tiers: [
      t('Ice Shards', 350, '+1 damage.', { dmg: 1 }),
      t('Brittle', 700, 'Chilled zombies take 15% more damage from everyone.', { mark: 0.15 }),
      t('Icicle Lance', 2600, 'An icicle lance: +3 damage, breaks armour.', { dmg: 3, ap: true, evo: 1 }),
      t('Shatter', 8500, '+6 damage; chilled zombies take 30% more; double damage to big zombies.', { dmg: 6, mark: 0.3, bossDmg: 2, evo: 1 }),
      t('Glacier Breaker', 50000, 'An ice hammer launcher: +25 damage, triple damage to big zombies; chilled zombies take 50% more.', { dmg: 25, bossDmg: 3, mark: 0.5, evo: 1 }),
    ] },
    { name: 'Deep Freeze', tiers: [
      t('Colder Mist', 300, 'Slows by 45%.', { slow: 0.45 }),
      t('Flash Freeze', 650, 'Freezes a quarter of what it hits.', { stun: 0.25 }),
      t('Cryo Cannon', 2200, 'A cryo cannon: freezes 40%, +4 pierce, fires 30% faster.', { stun: 0.4, targets: 4, rate: 1.3, evo: 0 }),
      t('Whiteout', 7500, 'Slows by 65%, freezes 55%, +6 pierce.', { slow: 0.65, stun: 0.55, targets: 6, evo: 0 }),
      t('Ice Age', 45000, 'Twin cryo cannons: slows by 80%, freezes 75%, +12 pierce, and stops even a boss for 1.5 seconds (then not again for 6).', { slow: 0.8, stun: 0.75, targets: 12, bossStun: 1.5, evo: 0 }),
    ] },
    { name: 'Blizzard', tiers: [
      t('Wide Nozzle', 300, '+3 pierce.', { targets: 3 }),
      t('Long Hose', 500, '+8% range.', { range: 0.08 }),
      t('Ice Patch', 2400, 'Freezes a patch of road at a spot you pick: zombies crawl across it (60% slower).', { zone: { kind: 'frost', name: 'Ice patch', every: 8, dur: 6, r: 0.08, slow: 0.6, aimed: true } }),
      t('Blizzard', 8000, '+6% range; a bigger patch (70% slower) that freezes a third of what steps on it.', { range: 0.06, zone: { kind: 'frost', name: 'Blizzard', every: 7, dur: 6, r: 0.1, slow: 0.7, stun: 0.35, aimed: true } }),
      t('Permafrost', 40000, 'A snow cannon: a huge patch that never thaws, 85% slower, freezing half of what steps on it.', { zone: { kind: 'frost', name: 'Permafrost', every: 6, dur: 6, r: 0.13, slow: 0.85, stun: 0.5, aimed: true } }),
    ] }],
  ults: [
    { name: 'Glacier Breaker', line: 'Frost armour and the ice hammer. Frozen zombies shatter: far more damage, 70% more taken from everyone, and 4% die outright.',
      mods: { dmgMul: 2.5, mark: 0.7, bossDmg: 3.5, execute: 0.04 } },
    { name: 'The Winter King', line: 'A crown of ice. Freezes whole crowds solid and stops a boss for 2.5 seconds.',
      mods: { dmgMul: 1.5, rate: 1.3, slow: 0.85, stun: 0.9, targets: 20, splash: 0.04, bossStun: 2.5 } },
    { name: 'Permafrost', line: 'A snow-caked parka and the snow cannon. The road freezes wherever it aims: a huge patch every 3 seconds that freezes most of what crosses it.',
      mods: { dmgMul: 1.6, range: 0.06, zone: { kind: 'frost', name: 'Permafrost', every: 3, dur: 8, r: 0.16, slow: 0.9, stun: 0.7, aimed: true } } },
  ],
  know: { chains: ['Shatter', 'Deep Freeze', 'Blizzard'], perks: [
    [['🧊', 'Sharp Ice', { dmg: 1 }], ['🦴', 'Brittle Bones', { mark: 0.1 }], ['📍', 'Ice Spike', { bossDmg: 1.5 }]],
    [['🧴', 'Coolant', { stun: 0.3 }], ['🥶', 'Frostbite', { slow: 0.8 }], ['❄️', 'Cold Snap', { targets: 1 }]],
    [['🚿', 'Long Nozzle', { range: 0.05 }], ['🌨️', 'Snowdrift', { splash: 0.03 }], ['🌧️', 'Hail', { pzone: { kind: 'bomb', name: 'a hail of ice', every: 7, dur: 0, r: 0.07, dmg: 4 } }]],
  ] },
};
