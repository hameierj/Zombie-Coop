import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Thumper', tiers: [
      t('Bigger Bombs', 300, 'Bigger blasts.', { splash: 0.02 }),
      t('Heavy Payload', 500, '+2 damage.', { dmg: 2 }),
      t('Cluster Bombs', 1500, 'Each blast scatters bomblets: bigger blasts, +2 targets.', { splash: 0.03, targets: 2, evo: 0 }),
      t('Recursive Cluster', 4500, '+4 damage, even bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
      t('Bomb Blitz', 52000, '+20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.05, bossDmg: 2, evo: 0 }),
    ] },
    { name: 'Auto Launcher', tiers: [
      t('Quick Load', 200, 'Fires 20% faster.', { rate: 1.2 }),
      t('Longer Range', 300, '+8% range.', { range: 0.08 }),
      t('Auto Launcher', 1600, '×2 fire rate.', { rate: 2, evo: 1 }),
      t('Incendiary Shells', 4000, '+1 damage; blasts set zombies on fire: 4 hits a second.', { dmg: 1, burn: 4, evo: 1 }),
      t('Barrage', 34000, '×3 fire rate, +2 damage, bigger blasts.', { rate: 3, dmg: 2, splash: 0.03, evo: 1 }),
    ] },
    { name: 'Demolition', tiers: [
      t('Stun Grenades', 300, 'Stuns 15% of the zombies in a blast.', { stun: 0.15 }),
      t('Shockwave', 600, 'Blasts shove zombies back.', { knock: 0.01 }),
      t('Concussion Shells', 1800, 'Stuns 30% of the zombies in a blast. Tosses mines onto a spot you pick: 8 hits each to everything nearby.', { stun: 0.3, zone: { kind: 'mine', name: 'Minefield', every: 6, dur: 60, r: 0.08, dmg: 8, uses: 1, aimed: true } }),
      t('Tank Buster', 3500, '+3 damage, triple damage to big zombies. Mines hit for 20.', { dmg: 3, bossDmg: 3, zone: { kind: 'mine', name: 'Minefield', every: 5, dur: 60, r: 0.09, dmg: 20, uses: 1, aimed: true } }),
      t('Juggernaut Cracker', 44000, '+12 damage, six times the damage to big zombies. Mines hit for 60.', { dmg: 12, bossDmg: 6, zone: { kind: 'mine', name: 'Minefield', every: 4, dur: 60, r: 0.1, dmg: 60, uses: 1, aimed: true } }),
    ] },
  ],
};
