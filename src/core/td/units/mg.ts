import { t, type Unit } from './kit.ts';

// Machine Gunner (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): a stream of bullets, 5 shots a second.
// Heavy MG = damage and explosive rounds (a .50 cal HMG at 3, an autocannon at 5); Minigun = spin-up speed (a minigun at
// 3, twin miniguns at 5); Suppression = slows and area denial (a sandbagged gun nest at 3, a concrete bunker at 5).
export const unit: Unit = {
  paths: [
    { name: 'Heavy MG', tiers: [
      t('AP Belt', 300, 'Breaks armour.', { ap: true }),
      t('Heavy Rounds', 900, '+1 damage.', { dmg: 1 }),
      t('.50 Cal HMG', 3200, 'Swaps to a .50 cal heavy machine gun: +1 damage, +2 pierce.', { dmg: 1, targets: 2, evo: 1 }),
      t('Explosive Rounds', 9000, '+2 damage; rounds explode in small blasts; double damage to big zombies.', { dmg: 2, splash: 0.04, blast: true, bossDmg: 2, evo: 1 }),
      t('Annihilator', 76000, 'An autocannon: +10 damage, +20 pierce, bigger blasts, triple damage to big ones. Red tracers.', { dmg: 10, targets: 20, splash: 0.02, bossDmg: 3, evo: 1 }),
    ] },
    { name: 'Minigun', tiers: [
      t('Faster Spin', 400, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Barrels', 800, 'Fires 40% faster.', { rate: 1.4 }),
      t('Minigun', 3000, 'Swaps to a minigun: ×1.8 fire rate. Spins up: fires up to 50% faster the longer it keeps shooting.', { rate: 1.8, evo: 0, spin: 0.5 }),
      t('Bullet Hose', 6500, 'A backpack feed: ×1.8 fire rate, +1 pierce. Spins up to 60% faster.', { rate: 1.8, targets: 1, evo: 0, spin: 0.6 }),
      t('Death Machine', 60000, 'Twin miniguns: ×1.8 fire rate, +2 damage, +2 pierce. Spins up to 75% faster. Blue tracers.', { rate: 1.8, dmg: 2, targets: 2, evo: 0, spin: 0.75 }),
    ] },
    { name: 'Suppression', tiers: [
      t('Steady Tripod', 250, '+6% range.', { range: 0.06 }),
      t('Suppressive Fire', 700, 'Slows zombies by 15%.', { slow: 0.15 }),
      t('Gun Nest', 2000, 'Sandbags round him: slows by 25%, +4% range; zombies it hits take 10% more damage from everyone.', { slow: 0.25, range: 0.04, mark: 0.1 }),
      t('Overheat', 5000, 'A glowing barrel: slows by 30%, and hot rounds burn 2 hits a second.', { slow: 0.3, burn: 2 }),
      t('Bunker Gunner', 40000, 'A concrete bunker: ×1.5 fire rate, slows by 40%, zombies it hits take 15% more damage; soldiers in its range fire 20% faster.', { rate: 1.5, slow: 0.4, mark: 0.15, aura: { rate: 1.2 } }),
    ] }],
  ults: [
    { name: 'Annihilator', line: 'Armoured gunner kit and the autocannon. Rounds hit far harder and explode in a crowd.',
      mods: { dmgMul: 2.5, splash: 0.05, blast: true, bossDmg: 3.5 } },
    { name: 'Iron Storm', line: 'Twin miniguns that fire far faster from the first shot and hit harder.',
      mods: { rate: 1.75, dmgMul: 1.5, targets: 1 } },
    { name: 'The Bunker', line: 'Everything it hits is slowed by 55% and takes 40% more damage from everyone.',
      mods: { dmgMul: 1.8, rate: 1.2, slow: 0.55, mark: 0.4 } },
  ],
  know: { chains: ['Heavy MG', 'Minigun', 'Suppression'], perks: [
    [['🔩', 'Hard Core', { dmgMul: 1.2 }], ['✨', 'Tracer Mix', { crit: 0.08 }], ['🧱', 'Big Rounds', { targets: 1 }]],
    [['🛢️', 'Greased Motor', { spin: 0.12 }], ['📦', 'Belt Feed', { rate: 1.1 }], ['🔁', 'Barrel Swap', { rate: 1.1 }]],
    [['📌', 'Pin Down', { slow: 0.15 }], ['🧱', 'Sandbag Kit', { range: 0.06 }], ['😱', 'Fear', { slow: 0.1, mark: 0.1 }]],
  ] },
};
