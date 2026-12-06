import { t, type Unit } from './kit.ts';

// Pistoleer (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): cheap, short range, one hit per shot.
// Heavy = few huge shots (.357 Revolver at 3, Hand Cannon at 5); Rapid = many weak shots (Akimbo at 3, twin machine
// pistols at 5); Tactical = crits, stealth sight and ricochets (a tactical pistol at 3, a suppressed agent pistol at 5).
export const unit: Unit = {
  paths: [
    { name: 'Heavy', tiers: [
      t('Hollow Points', 160, '+1 damage a shot. Red-tipped rounds.', { dmg: 1 }),
      t('Ported Barrel', 380, 'A compensator: punches through 2 more zombies and fires 10% faster.', { targets: 2, rate: 1.1 }),
      t('.357 Revolver', 1200, 'Swaps the pistol for a .357 revolver: +2 damage, +1 pierce, breaks armour and shoves zombies back.', { dmg: 2, targets: 1, ap: true, knock: 0.008, evo: 0 }),
      t('Revolver Scope', 4000, 'A scope on the revolver: +4 damage, +3 pierce, +8% range, double damage to bosses and big zombies.', { dmg: 4, targets: 3, range: 0.08, bossDmg: 2, evo: 0 }),
      t('Hand Cannon', 40000, 'A huge chrome revolver firing one shot through the whole line: +14 damage, +20 pierce, triple damage to big ones. Orange tracers.', { dmg: 14, targets: 20, bossDmg: 3, knock: 0.02, evo: 0 }),
    ] },
    { name: 'Rapid', tiers: [
      t('Hair Trigger', 140, 'A stippled grip and a light trigger: fires 30% faster.', { rate: 1.3 }),
      t('Extended Mags', 220, 'Fires 30% faster again.', { rate: 1.3 }),
      t('Akimbo', 650, 'A pistol in each hand: ×1.8 shots. Every 7 s it fans off 6 extra shots at once.', { rate: 1.8, evo: 1, burst: { every: 7, shots: 6 } }),
      t('Speed Holsters', 2400, 'Two thigh holsters for fast swaps: ×2.2 shots, +1 pierce. The fan is 12 shots.', { rate: 2.2, targets: 1, evo: 1, burst: { every: 7, shots: 12 } }),
      t('Bullet Storm', 32000, 'Twin machine pistols, a hose of lead: ×2.6 shots, +1 damage, +3 pierce. The fan is 24 shots every 5 s. Gold tracers.', { rate: 2.6, dmg: 1, targets: 3, evo: 1, burst: { every: 5, shots: 24 } }),
    ] },
    { name: 'Tactical', tiers: [
      t('Laser Sight', 100, '+6% range and 5% crits.', { range: 0.06, crit: 0.05 }),
      t('Weapon Light', 200, '+4% range and another 5% crits.', { range: 0.04, crit: 0.05 }),
      t('Tactical Pistol', 700, 'A tactical pistol that sees stealth zombies: 10% more crits and +1 pierce.', { detect: true, crit: 0.1, targets: 1 }),
      t('Ricochet Rounds', 3000, 'Shots bounce on through 3 more zombies, and zombies it hits take 20% more damage from everyone.', { targets: 3, mark: 0.2 }),
      t('Quickdraw Legend', 28000, 'A suppressed agent pistol that marks its target (35% more damage from everyone); 30% crits that hit ×4; soldiers in its range fire 30% faster.', { mark: 0.35, crit: 0.3, critx: 2, aura: { rate: 1.3 } }),
    ] },
  ],
  ults: [
    { name: 'The Marshal', line: 'A badge and a long coat. The hand cannon hits far harder, and every shot shoves zombies back and breaks armour.',
      mods: { dmgMul: 2.5, knock: 0.03, ap: true, bossDmg: 3.5 } },
    { name: 'The Gunslinger', line: 'Duster and cowboy hat. Fires faster than ever and fans 24 shots every 3 seconds.',
      mods: { rate: 1.6, dmgMul: 1.5, targets: 2, burst: { every: 3, shots: 24 } } },
    { name: 'The Agent', line: 'Black suit and earpiece. Marked zombies take 60% more from everyone, and soldiers in its range crit more often.',
      mods: { dmgMul: 1.8, mark: 0.6, crit: 0.15, aura: { rate: 1.35, crit: 0.15 } } },
  ],
  know: { chains: ['Heavy', 'Rapid', 'Tactical'], perks: [
    [['🔫', 'Big Bore', { dmg: 1 }], ['🛑', 'Stopping Power', { knock: 0.008 }], ['🦵', 'Kneecapper', { bossDmg: 1.5 }]],
    [['☝️', 'Trigger Discipline', { rate: 1.1 }], ['🎒', 'Mag Pouches', { rate: 1.08, crit: 0.05 }], ['🌀', 'Fan the Hammer', { burst: { every: 10, shots: 4 } }]],
    [['✋', 'Steady Hands', { crit: 0.08 }], ['🎱', 'Bank Shot', { targets: 1 }], ['⚡', 'Quick Draw', { range: 0.05 }]],
  ] },
};
