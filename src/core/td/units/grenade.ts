import { t, type Unit } from './kit.ts';

// Grenadier (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): explosions hit a crowd and break armour.
// Thumper = blast size and damage (a cluster launcher at 3, a six-tube launcher at 5); Auto Launcher = shells per second
// (a drum-fed auto launcher at 3, a rotary launcher at 5); Demolition = stuns, mines and bosses (a concussion launcher at
// 3, a shoulder rocket at 5).
export const unit: Unit = {
  paths: [
    { name: 'Thumper', tiers: [
      t('Bigger Bombs', 300, 'Bigger blasts.', { splash: 0.02 }),
      t('Heavy Payload', 500, 'Fat shells on the belt: +2 damage.', { dmg: 2 }),
      t('Cluster Launcher', 1500, 'Swaps to a cluster launcher: bomblets scatter, bigger blasts, +2 targets.', { splash: 0.03, targets: 2, evo: 0 }),
      t('Recursive Cluster', 4500, '+4 damage, even bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
      t('Bomb Blitz', 52000, 'A six-tube launcher: +20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.05, bossDmg: 2, evo: 0 }),
    ] },
    { name: 'Auto Launcher', tiers: [
      t('Quick Load', 200, 'Fires 20% faster.', { rate: 1.2 }),
      t('Longer Range', 300, 'A sight: +8% range.', { range: 0.08 }),
      t('Auto Launcher', 1600, 'Swaps to a drum-fed auto launcher: ×2 fire rate.', { rate: 2, evo: 1 }),
      t('Incendiary Shells', 4000, '+1 damage; blasts set zombies on fire: 4 hits a second.', { dmg: 1, burn: 4, evo: 1 }),
      t('Barrage', 34000, 'A rotary grenade launcher: ×3 fire rate, +2 damage, bigger blasts.', { rate: 3, dmg: 2, splash: 0.03, evo: 1 }),
    ] },
    { name: 'Demolition', tiers: [
      t('Stun Grenades', 300, 'Stuns 15% of the zombies in a blast.', { stun: 0.15 }),
      t('Shockwave', 600, 'Blasts shove zombies back.', { knock: 0.01 }),
      t('Concussion Launcher', 1800, 'A concussion launcher: stuns 30% of the zombies in a blast. Tosses mines onto a spot you pick: 8 hits each to everything nearby.', { stun: 0.3, zone: { kind: 'mine', name: 'Minefield', every: 6, dur: 60, r: 0.08, dmg: 8, uses: 1, aimed: true } }),
      t('Tank Buster', 3500, '+3 damage, triple damage to big zombies. Mines hit for 20.', { dmg: 3, bossDmg: 3, zone: { kind: 'mine', name: 'Minefield', every: 5, dur: 60, r: 0.09, dmg: 20, uses: 1, aimed: true } }),
      t('Juggernaut Cracker', 44000, 'A shoulder rocket: +12 damage, six times the damage to big zombies. Mines hit for 60.', { dmg: 12, bossDmg: 6, zone: { kind: 'mine', name: 'Minefield', every: 4, dur: 60, r: 0.1, dmg: 60, uses: 1, aimed: true } }),
    ] },
  ],
  ults: [
    { name: 'Demolisher', line: 'Bomb-disposal armour. Blasts hit far harder and spread wider, and every 1.5 seconds a cluster of bomblets bursts where it shoots (40 hits).',
      mods: { dmgMul: 2.5, splash: 0.05, targets: 3, zone: { kind: 'bomb', name: 'Bomblets', every: 1.5, dur: 0, r: 0.08, dmg: 40 } } },
    { name: 'Barrage King', line: 'A constant rain of shells: fires faster than ever and lobs 10 extra shells every 3 seconds.',
      mods: { rate: 1.6, dmgMul: 1.5, burst: { every: 3, shots: 10 } } },
    { name: 'Wrecker', line: 'Its rockets strip any armour and stop even a boss for 2 seconds.',
      mods: { dmgMul: 2, ap: true, bossDmg: 8, bossStun: 2, stun: 0.4 } },
  ],
  know: { chains: ['Thumper', 'Auto Launcher', 'Demolition'], perks: [
    [['🧨', 'Packed Charge', { dmgMul: 1.2 }], ['💥', 'Wide Blast', { splash: 0.03 }], ['🔩', 'Shrapnel Casing', { targets: 1 }]],
    [['🎽', 'Bandolier', { rate: 1.1 }], ['✋', 'Quick Hands', { rate: 1.1 }], ['🔥', 'Hot Shells', { burn: 2 }]],
    [['💡', 'Flashbang', { stun: 0.1 }], ['🎯', 'Shaped Charge', { bossDmg: 1.5 }], ['🧰', 'Breaching Kit', { range: 0.06 }]],
  ] },
};
