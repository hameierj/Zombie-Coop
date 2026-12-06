import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Anti-Materiel', tiers: [
      t('Full Metal Jacket', 300, '+2 damage and breaks armour.', { dmg: 2, ap: true }),
      t('Large Calibre', 1000, '+3 damage.', { dmg: 3 }),
      t('Deadly Precision', 2600, '+8 damage, double damage to big zombies. Every 8 s a called shot hits ×4.', { dmg: 8, bossDmg: 2, evo: 0, power: { every: 8, mult: 4 } }),
      t('Maim', 5000, '+6 damage; knocks 25% of targets down (stunned), and stops even a boss for 1 second (then not again for 6). The called shot hits ×6.', { dmg: 6, stun: 0.25, bossStun: 1, evo: 0, power: { every: 8, mult: 6 } }),
      t('Cripple', 44000, '+25 damage, triple damage to big zombies, and marks them (+30% damage taken). Stops a boss for 2.5 seconds (then not again for 6). A ×8 called shot every 6 s.', { dmg: 25, bossDmg: 3, mark: 0.3, bossStun: 2.5, evo: 0, power: { every: 6, mult: 8 } }),
    ] },
    { name: 'Marksman', tiers: [
      t('Fast Cycle', 300, 'Fires 40% faster.', { rate: 1.4 }),
      t('Night Scope', 350, 'Sees stealth zombies; 10% more crits.', { detect: true, crit: 0.1 }),
      t('Semi-Auto', 2800, '×2.5 fire rate.', { rate: 2.5, evo: 1 }),
      t('Full Auto', 6000, '×2.2 fire rate.', { rate: 2.2, evo: 1 }),
      t('Elite Defender', 30000, '×2 fire rate; soldiers in its range fire 20% faster.', { rate: 2, aura: { rate: 1.2 }, evo: 1 }),
    ] },
    { name: 'Overwatch', tiers: [
      t('Shrapnel', 400, 'Each shot sprays shrapnel: +3 pierce.', { targets: 3 }),
      t('Bouncing Bullet', 1200, 'Bounces through 4 more zombies.', { targets: 4 }),
      t('Spotter', 3500, 'Soldiers in its range see stealth zombies.', { aura: { detect: true } }),
      t('Overwatch', 6500, '30% crits that hit ×4.', { crit: 0.3, critx: 2 }),
      t('Cerberus', 40000, '+10 damage, +10 pierce.', { dmg: 10, targets: 10 }),
    ] },
  ],
};
