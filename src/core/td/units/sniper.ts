import { t, type Unit } from './kit.ts';

// Sniper (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): covers the whole map, few heavy shots.
// Anti-Materiel = damage and boss stops (a .50 cal rifle at 3, an anti-materiel cannon at 5); Marksman = shots per
// second (a semi-auto DMR at 3, a full-auto battle rifle at 5); Overwatch = support: marks, bounces, spotting and stealth
// sight (a bouncing bullet rifle at 3, a triple-barrel rifle at 5).
export const unit: Unit = {
  paths: [
    { name: 'Anti-Materiel', tiers: [
      t('Full Metal Jacket', 300, '+2 damage and breaks armour.', { dmg: 2, ap: true }),
      t('Long Scope', 1000, '+3 damage.', { dmg: 3 }),
      t('.50 Cal Rifle', 2600, 'Swaps to a .50 cal rifle: +8 damage, double damage to big zombies. Every 8 s a called shot hits ×4.', { dmg: 8, bossDmg: 2, evo: 0, power: { every: 8, mult: 4 } }),
      t('Maim', 5000, 'A bipod and muzzle brake: +6 damage; knocks 25% of targets down (stunned), and stops even a boss for 1 second (then not again for 6). The called shot hits ×6.', { dmg: 6, stun: 0.25, bossStun: 1, evo: 0, power: { every: 8, mult: 6 } }),
      t('Cripple', 44000, 'An anti-materiel cannon: +25 damage, triple damage to big zombies, marks them (+30% damage taken), stops a boss for 2.5 seconds (then not again for 6). A ×8 called shot every 6 s.', { dmg: 25, bossDmg: 3, mark: 0.3, bossStun: 2.5, evo: 0, power: { every: 6, mult: 8 } }),
    ] },
    { name: 'Marksman', tiers: [
      t('Fast Cycle', 300, 'Fires 40% faster.', { rate: 1.4 }),
      t('Night Scope', 350, 'Fires 15% faster, +10% crits.', { rate: 1.15, crit: 0.1 }),
      t('Semi-Auto DMR', 2800, 'Swaps to a semi-auto DMR: ×2.5 fire rate.', { rate: 2.5, evo: 1 }),
      t('Suppressor', 6000, '×2.2 fire rate.', { rate: 2.2, evo: 1 }),
      t('Elite Defender', 30000, 'A full-auto battle rifle: ×2 fire rate; soldiers in its range fire 20% faster. Blue tracers.', { rate: 2, aura: { rate: 1.2 }, evo: 1 }),
    ] },
    { name: 'Overwatch', tiers: [
      t('Shrapnel Rounds', 400, 'Each shot sprays shrapnel: +3 pierce.', { targets: 3 }),
      t('Spotter', 1200, 'A spotter kneels beside him: zombies it hits take 15% more damage from everyone.', { mark: 0.15 }),
      t('Bouncing Bullet Rifle', 3500, 'A bouncing bullet rifle: bounces through 4 more zombies; it and soldiers in its range see stealth zombies.', { targets: 4, detect: true, aura: { detect: true } }),
      t('Range Finder', 6500, '30% crits that hit ×4; soldiers in its range get +10% crits.', { crit: 0.3, critx: 2, aura: { crit: 0.1 } }),
      t('Cerberus', 40000, 'A triple-barrel rifle: +10 damage, +10 pierce, and zombies it hits take 30% more damage from everyone.', { dmg: 10, targets: 10, mark: 0.3 }),
    ] },
  ],
  ults: [
    { name: 'One Shot', line: 'A black ghillie suit. Hits far harder, and half its shots are crits that hit ×5.',
      mods: { dmgMul: 1.6, crit: 0.5, critx: 1, bossDmg: 3.5 } },
    { name: 'Elite Defender', line: 'The battle rifle, firing faster than ever; it spins up to 60% faster still as it keeps firing.',
      mods: { rate: 1.6, dmgMul: 1.5, spin: 0.6, crit: 0.1 } },
    { name: 'Overlord', line: 'A drone overhead. Marked zombies take 60% more from everyone, and soldiers in its range hit harder and crit more.',
      mods: { dmgMul: 1.8, mark: 0.6, aura: { dmgx: 1.2, crit: 0.15, detect: true } } },
  ],
  know: { chains: ['Anti-Materiel', 'Marksman', 'Overwatch'], perks: [
    [['🧱', 'Heavy Grain', { dmg: 1 }], ['🦴', 'Bone Breaker', { bossDmg: 1.5 }], ['🔩', 'Tungsten', { targets: 1 }]],
    [['✨', 'Bolt Polish', { rate: 1.1 }], ['📎', 'Stripper Clips', { rate: 1.1 }], ['🎵', 'Rhythm', { crit: 0.08 }]],
    [['🌡️', 'Thermal Scope', { detect: true }], ['📝', "Spotter's Notes", { crit: 0.04, mark: 0.1 }], ['🌬️', 'Wind Reader', { crit: 0.08 }]],
  ] },
};
