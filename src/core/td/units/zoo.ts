import { t, type Unit } from './kit.ts';

// Zoo Keeper (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): the animal is the weapon, and it changes at
// tiers 3 and 5 (the scene picks one animal per path, cat, bird, ape). Big Cats = kills and crits (a Tiger at 3, a
// Sabretooth at 5); Birds = reach and many strikes (Eagles at 3, the Thunderbird at 5); Primates = muscle and knockback
// (a Gorilla at 3, the giant ape at 5).
export const unit: Unit = {
  paths: [
    { name: 'Big Cats', tiers: [
      t('Bobcat', 300, 'A bobcat: 15% crits.', { crit: 0.15 }),
      t('Lynx', 650, 'A lynx: +2 damage.', { dmg: 2 }),
      t('Tiger', 2400, 'A tiger: +2 damage, and every 6 s it pounces for ×4.', { power: { every: 6, mult: 4 }, dmg: 2 }),
      t('Lion Pride', 7000, 'A pride of lions: +5 damage, +4 targets; the roar gives soldiers in its range +1 damage.', { dmg: 5, targets: 4, aura: { dmg: 1 } }),
      t('Sabretooth', 50000, 'A sabretooth: +20 damage, 30% more crits, kills 8% of what it hits outright; the pounce hits ×8 every 5 s.', { dmg: 20, crit: 0.3, execute: 0.08, power: { every: 5, mult: 8 } }),
    ] },
    { name: 'Birds', tiers: [
      t('Falcon', 250, 'A falcon: +8% range and it spots stealth zombies.', { range: 0.08, detect: true }),
      t('Hawk Pair', 600, 'Two hawks: +2 targets, 20% faster.', { targets: 2, rate: 1.2 }),
      t('Eagles', 2000, 'Eagles: +3 damage, +10% range.', { dmg: 3, range: 0.1, evo: 0 }),
      t('Condor Flock', 6000, 'A flock of condors: +6 targets, ×1.5 attack speed.', { targets: 6, rate: 1.5, evo: 0 }),
      t('Thunderbird', 48000, 'A storm bird: +12 damage; its strikes burst around the target and stun 30%.', { dmg: 12, splash: 0.05, stun: 0.3, evo: 0 }),
    ] },
    { name: 'Primates', tiers: [
      t('Monkey', 250, 'A monkey: attacks 30% faster.', { rate: 1.3 }),
      t('Coconuts', 550, 'Thrown coconuts: +1 damage and a shove.', { dmg: 1, knock: 0.008 }),
      t('Gorilla', 2200, 'A gorilla: +5 damage, stuns 20%, breaks armour.', { dmg: 5, stun: 0.2, ap: true, evo: 1 }),
      t('Silverback', 6500, '+10 damage, a ground slam around the target, double damage to big zombies.', { dmg: 10, splash: 0.05, bossDmg: 2, evo: 1 }),
      t('King of the Jungle', 54000, 'A giant ape: +30 damage, stuns 40%, four times the damage to big zombies.', { dmg: 30, stun: 0.4, bossDmg: 4, evo: 1 }),
    ] },
  ],
  ults: [
    { name: 'Sabretooth', line: 'A sabretooth-skull hat and a cat at his side. Its pounce hits ×12 every 4 seconds and finishes off 15% of what it hits.',
      mods: { dmgMul: 2.5, crit: 0.1, execute: 0.15, power: { every: 4, mult: 12 } } },
    { name: 'Lord of the Skies', line: 'A feathered cloak and a sky full of thunderbirds. They strike almost anywhere on the map, more at once and faster.',
      mods: { dmgMul: 1.8, rate: 1.4, range: 0.5, targets: 6 } },
    { name: 'King of the Jungle', line: 'A leopard-skin coat beside the giant ape. It hits far harder, shoves zombies back and stops even a boss for 1.5 seconds.',
      mods: { dmgMul: 2.5, knock: 0.03, bossDmg: 5, bossStun: 1.5 } },
  ],
  know: { chains: ['Big Cats', 'Birds', 'Primates'], perks: [
    [['🐾', 'Claws', { crit: 0.08 }], ['🐆', 'Pounce', { rate: 1.1 }], ['🐺', 'Pack Hunter', { targets: 1 }]],
    [['🦅', 'Sharp Talons', { dmg: 1 }], ['🪶', 'Long Flight', { range: 0.05 }], ['🐦', 'Flock', { burst: { every: 8, shots: 3 } }]],
    [['🍌', 'Banana Diet', { dmgMul: 1.15 }], ['🥥', 'Big Throw', { knock: 0.008 }], ['🦍', 'Chest Beat', { bossDmg: 1.5 }]],
  ] },
};
