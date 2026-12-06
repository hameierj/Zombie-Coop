import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Heavy MG', tiers: [
      t('AP Belt', 300, 'Breaks armour.', { ap: true }),
      t('Heavy Rounds', 900, '+1 damage.', { dmg: 1 }),
      t('Explosive Rounds', 3200, 'Rounds explode in small blasts.', { splash: 0.03, blast: true, evo: 1 }),
      t('Rocket Storm', 9000, '+3 damage, bigger blasts, double damage to big zombies.', { dmg: 3, splash: 0.03, bossDmg: 2, evo: 1 }),
      t('Annihilator', 76000, '+10 damage, +20 pierce, triple damage to big ones.', { dmg: 10, targets: 20, bossDmg: 3, evo: 1 }),
    ] },
    { name: 'Minigun', tiers: [
      t('Faster Spin', 400, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Barrels', 800, 'Fires 40% faster.', { rate: 1.4 }),
      t('Minigun', 3000, '×1.8 fire rate. Spins up: fires up to 50% faster the longer it keeps shooting.', { rate: 1.8, evo: 0, spin: 0.5 }),
      t('Bullet Hose', 6500, '×1.8 fire rate, +1 pierce. Spins up to 60% faster.', { rate: 1.8, targets: 1, evo: 0, spin: 0.6 }),
      t('Death Machine', 60000, '×1.8 fire rate, +2 damage, +2 pierce. Spins up to 75% faster.', { rate: 1.8, dmg: 2, targets: 2, evo: 0, spin: 0.75 }),
    ] },
    { name: 'Suppression', tiers: [
      t('Steady Tripod', 250, '+6% range.', { range: 0.06 }),
      t('Suppressive Fire', 700, 'Slows zombies by 15%.', { slow: 0.15 }),
      t('Tracer Belt', 2000, 'Sees stealth zombies; marks them (+10% damage taken).', { detect: true, mark: 0.1 }),
      t('Overheat', 5000, 'Hot rounds burn 2 hits a second.', { burn: 2 }),
      t('Bunker Gunner', 40000, '×1.5 fire rate; soldiers in its range fire 20% faster.', { rate: 1.5, aura: { rate: 1.2 } }),
    ] }],
};
