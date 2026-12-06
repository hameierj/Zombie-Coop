import { t, type Unit } from './kit.ts';

// Shotgunner (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): very short range, a spread that hits a crowd.
// Incendiary = fire and burning road (a phosphor coach gun at 3, a flame-belching drum gun at 5); Full Auto = blasts per
// second (an auto shotgun at 3, a rotary shotgun at 5); Breacher = slugs, armour breaking and knockback (a riot shotgun at
// 3, a huge slug cannon at 5).
export const unit: Unit = {
  paths: [
    { name: 'Incendiary', tiers: [
      t('Hot Shells', 200, 'Sets zombies on fire: 0.6 hits a second.', { burn: 0.6 }),
      t("Dragon's Breath", 600, 'A bandolier of red shells: fire 1.2 a second, +3% range.', { burn: 1.2, range: 0.03 }),
      t('Phosphor Coach Gun', 1700, 'Swaps to a double-barrel coach gun: fire 2.5 a second, +3 pierce. Leaves the road burning where it shoots.', { burn: 2.5, targets: 3, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3, r: 0.05, dps: 2.5 } }),
      t('Fuel Canister', 4800, 'A fuel canister on the back: fire 8 a second (5 on the road); zombies it hits take 15% more damage.', { burn: 8, mark: 0.15, evo: 0, zone: { kind: 'fire', name: 'Scorched road', every: 4, dur: 3.5, r: 0.055, dps: 5 } }),
      t('Inferno Cannon', 38000, 'A flame-belching drum gun: fire 20 a second (12 on the road), +3 damage, and the flames spread to zombies nearby.', { burn: 20, dmg: 3, splash: 0.06, evo: 0, zone: { kind: 'fire', name: 'Inferno', every: 3, dur: 4, r: 0.07, dps: 12 } }),
    ] },
    { name: 'Full Auto', tiers: [
      t('Wide Choke', 150, 'Fires 15% faster, +1 pierce.', { rate: 1.15, targets: 1 }),
      t('Speed Loader', 350, 'Fires 30% faster.', { rate: 1.3 }),
      t('Auto Shotgun', 1000, 'Swaps to an auto shotgun: ×1.8 fire rate.', { rate: 1.8, evo: 1 }),
      t('Drum Mag', 3800, '×2 fire rate, +3 pierce.', { rate: 2, targets: 3, evo: 1 }),
      t('Lead Hurricane', 36000, 'A rotary shotgun: ×2.5 fire rate, +2 damage, +8 pierce. Blue pellets.', { rate: 2.5, dmg: 2, targets: 8, evo: 1 }),
    ] },
    { name: 'Breacher', tiers: [
      t('Slugs', 160, '+1 damage and breaks armour.', { dmg: 1, ap: true }),
      t('Breaching Muzzle', 450, '+1 damage, shoves zombies back.', { dmg: 1, knock: 0.01 }),
      t('Riot Shotgun', 1400, 'A riot shotgun: +2 damage, +2 pierce, +6% range, shoves harder.', { dmg: 2, targets: 2, range: 0.06, knock: 0.015 }),
      t('Riot Shield', 4500, 'A shield on the arm: +4 damage; stuns 20% of the zombies it hits.', { dmg: 4, stun: 0.2 }),
      t('Siege Breaker', 40000, 'A huge slug cannon: +14 damage, triple damage to big zombies, huge knockback.', { dmg: 14, bossDmg: 3, knock: 0.03 }),
    ] },
  ],
  ults: [
    { name: 'Dragon', line: 'A dragon-scale coat. Every blast sets the road ablaze (20 a second) and the shells burn hotter.',
      mods: { dmgMul: 2, burn: 30, zone: { kind: 'fire', name: 'Dragon fire', every: 1.5, dur: 4, r: 0.08, dps: 20 } } },
    { name: 'Hurricane', line: 'Never stops firing: far faster blasts and a much wider cone.',
      mods: { rate: 1.8, dmgMul: 1.5, targets: 6, range: 0.04 } },
    { name: 'The Juggernaut', line: 'Bomb-suit armour. Slugs hit far harder, throw zombies back and stop even a boss for 1.5 seconds.',
      mods: { dmgMul: 2.5, knock: 0.045, bossDmg: 4, bossStun: 1.5 } },
  ],
  know: { chains: ['Incendiary', 'Full Auto', 'Breacher'], perks: [
    [['🔥', 'Hot Loads', { burn: 1 }], ['🪵', 'Kindling', { pzone: { kind: 'fire', name: 'a fire patch', every: 8, dur: 3, r: 0.05, dps: 2 } }], ['🍖', 'Cooked Off', { dmgMul: 1.15 }]],
    [['💪', 'Quick Pump', { rate: 1.1 }], ['🔧', 'Choke Kit', { targets: 1 }], ['🐦', 'Bird Shot', { rate: 1.1 }]],
    [['🧱', 'Hard Slugs', { dmg: 1 }], ['🏈', 'Shoulder Check', { knock: 0.008 }], ['🚪', 'Door Breaker', { bossDmg: 1.5 }]],
  ] },
};
