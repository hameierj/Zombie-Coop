import { t, type Unit } from './kit.ts';

// Mortar (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): explosive shells from far away, break armour.
// Heavy Artillery = blast damage and stuns (a 120 mm mortar at 3, a field howitzer at 5); Rocket Barrage = shells per
// second and fire (a rocket rack at 3, a rocket artillery launcher at 5); Gas Shells = aimed gas clouds that slow and
// choke, and marks (a gas mortar at 3, a called-in fire mission at 5).
export const unit: Unit = {
  paths: [
    { name: 'Heavy Artillery', tiers: [
      t('Bigger Blast', 400, 'Bigger blasts.', { splash: 0.03 }),
      t('Heavy Shells', 600, '+2 damage.', { dmg: 2 }),
      t('120 mm Mortar', 2500, 'Swaps to a 120 mm mortar: +4 damage, bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
      t('Shell Shock', 8000, 'Stuns 30% of the zombies in a blast; bigger blasts.', { stun: 0.3, splash: 0.04, evo: 0 }),
      t('Big Bertha', 64000, 'A field howitzer: +20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.06, bossDmg: 2, evo: 0 }),
    ] },
    { name: 'Rocket Barrage', tiers: [
      t('Rapid Reload', 400, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Tubes', 800, 'Fires 50% faster.', { rate: 1.5 }),
      t('Rocket Rack', 3200, 'Swaps to a rocket rack: ×2 fire rate.', { rate: 2, evo: 1 }),
      t('Burning Shells', 6000, '+1 damage; shells set zombies on fire: 5 hits a second.', { dmg: 1, burn: 5, evo: 1 }),
      t('Rain of Fire', 48000, 'A rocket artillery launcher: ×2.5 fire rate, +2 damage, fire 12 a second.', { rate: 2.5, dmg: 2, burn: 12, evo: 1 }),
    ] },
    { name: 'Gas Shells', tiers: [
      t('Signal Flare', 300, 'Sees stealth zombies.', { detect: true }),
      t('Spotter Team', 600, 'A radio man beside him: 15% crits.', { crit: 0.15 }),
      t('Gas Mortar', 2400, 'A gas mortar: slows by 20%, marks zombies (+15% damage). Every 10 s a gas shell lands on a spot you pick: the cloud slows by 25% and chokes (1 a second).', { slow: 0.2, mark: 0.15, zone: { kind: 'gas', name: 'Gas cloud', every: 10, dur: 5, r: 0.08, dps: 1, slow: 0.25, aimed: true } }),
      t('Nerve Gas', 5000, 'Slows by 30%. Every 9 s a bigger gas cloud: slows by 35% and chokes 2 a second.', { slow: 0.3, zone: { kind: 'gas', name: 'Gas cloud', every: 9, dur: 6, r: 0.1, dps: 2, slow: 0.35, aimed: true } }),
      t('Fire Mission', 36000, 'Soldiers in its range see stealth zombies and do +1 damage. Every 8 s a huge gas cloud that slows by 45% and chokes 6 a second.', { aura: { detect: true, dmg: 1 }, zone: { kind: 'gas', name: 'Gas cloud', every: 8, dur: 7, r: 0.13, dps: 6, slow: 0.45, aimed: true } }),
    ] },
  ],
  ults: [
    { name: 'The Earthshaker', line: 'An artillery crew coat. Every shell hits far harder, stuns 60% of a blast and stops even a boss for a second.',
      mods: { dmgMul: 2.2, splash: 0.04, stun: 0.6, bossStun: 1 } },
    { name: 'Rain of Fire', line: 'Volleys of burning rockets: fires faster than ever, burns 20 a second and looses 6 extra rockets every 4 seconds.',
      mods: { rate: 1.7, dmgMul: 1.5, burn: 20, burst: { every: 4, shots: 6 } } },
    { name: 'Fire Mission', line: 'A called-in barrage: every 2 seconds a shell lands on the aimed spot for 60 hits, and its own shells leave gas where they land.',
      mods: { dmgMul: 1.6, zone: { kind: 'bomb', name: 'Fire mission', every: 2, dur: 0, r: 0.12, dmg: 60, aimed: true }, pzone: { kind: 'gas', name: 'a gas cloud', every: 6, dur: 7, r: 0.12, dps: 6, slow: 0.45 } } },
  ],
  know: { chains: ['Heavy Artillery', 'Rocket Barrage', 'Gas Shells'], perks: [
    [['💥', 'High Explosive', { dmgMul: 1.2 }], ['🌐', 'Wide Spread', { splash: 0.03 }], ['🏚️', 'Bunker Buster', { bossDmg: 1.5 }]],
    [['👷', 'Quick Crew', { rate: 1.1 }], ['🔥', 'Hot Rockets', { burn: 2 }], ['🚀', 'Salvo', { burst: { every: 10, shots: 2 } }]],
    [['🌫️', 'Thick Gas', { slow: 0.15 }], ['☁️', 'Long Linger', { pzone: { kind: 'gas', name: 'a lingering gas cloud', every: 10, dur: 6, r: 0.08, dps: 1.5, slow: 0.2 } }], ['🗺️', 'Plotting Table', { range: 0.06 }]],
  ] },
};
