import { t, type Unit } from './kit.ts';

// Plane (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): you place its hangar; the plane flies a route and
// fires on zombies anywhere on the map. The airframe changes at tier 3 (the scene: Fighter 3 a jet, Bomber 3 a bomber,
// Cargo 3 a cargo plane). Bomber = bombs on the road (the Flying Fortress at 5); Fighter = fire rate and missiles (a
// stealth fighter at 5); Cargo = supply drops and income (the armed Sky Battleship at 5).
export const unit: Unit = {
  paths: [
    { name: 'Bomber', tiers: [
      t('Bomb Bay', 500, 'Small bombs: explosions around the target.', { splash: 0.05, blast: true }),
      t('Heavy Bombs', 1000, '+2 damage.', { dmg: 2 }),
      t('Heavy Bomber', 3800, 'A heavy bomber: every 5 s a 15-hit bomb falls on what it is shooting.', { evo: 1, zone: { kind: 'bomb', name: 'Bomb run', every: 5, dur: 0, r: 0.1, dmg: 15 } }),
      t('Carpet Bombing', 9500, 'A 40-hit bomb every 4 s.', { evo: 1, zone: { kind: 'bomb', name: 'Carpet bombing', every: 4, dur: 0, r: 0.11, dmg: 40 } }),
      t('Flying Fortress', 72000, 'A four-engine bomber: a 120-hit bomb every 3 s; +6 damage.', { dmg: 6, evo: 1, zone: { kind: 'bomb', name: 'Fortress raid', every: 3, dur: 0, r: 0.13, dmg: 120 } }),
    ] },
    { name: 'Fighter', tiers: [
      t('Twin Guns', 450, 'Fires 40% faster.', { rate: 1.4 }),
      t('Tracer Rounds', 900, '+1 damage; sees stealth zombies.', { dmg: 1, detect: true }),
      t('Jet Fighter', 3600, 'A jet: +3 damage, ×1.5 fire rate, and it flies much faster.', { dmg: 3, rate: 1.5, evo: 0 }),
      t('Homing Missiles', 9000, 'Missiles: +4 damage, explosions, double damage to big zombies.', { dmg: 4, splash: 0.05, blast: true, bossDmg: 2, evo: 0 }),
      t('Air Superiority', 68000, 'A stealth fighter: +15 damage, ×1.5 fire rate, triple damage to big ones.', { dmg: 15, rate: 1.5, bossDmg: 3, evo: 0 }),
    ] },
    { name: 'Cargo', tiers: [
      t('Wider Circuit', 350, 'Fires 10% faster.', { rate: 1.1 }),
      t('Air Drop', 900, 'Drops a crate worth $50 at the end of every wave.', { income: 50 }),
      t('Cargo Gunship', 3200, 'A fat cargo plane with guns out of the side: +2 damage, +4 pierce.', { dmg: 2, targets: 4 }),
      t('Supply Line', 7600, 'A supply drop every wave: $1,050 more ($1,100); ×1.5 fire rate.', { income: 1050, rate: 1.5 }),
      t('Sky Battleship', 60000, 'An armed transport: +10 damage, ×2 fire rate, +6 pierce; $1,900 more a wave ($3,000).', { dmg: 10, rate: 2, targets: 6, income: 1900 }),
    ] },
  ],
  ults: [
    { name: 'Flying Fortress', line: 'A silver four-engine bomber with nose art. It carpets the road: a wide 300-hit bomb every 2 seconds.',
      mods: { dmgMul: 2, zone: { kind: 'bomb', name: 'Carpet raid', every: 2, dur: 0, r: 0.18, dmg: 300 } } },
    { name: 'Ace of Aces', line: 'A gold-striped stealth fighter. Fires faster than ever and looses 10 missiles every 4 seconds.',
      mods: { dmgMul: 1.6, rate: 1.6, crit: 0.15, burst: { every: 4, shots: 10 } } },
    { name: 'Sky Battleship', line: 'A grey armed transport. Bigger drops, $2,000 more a wave, and a 16-gun broadside every 5 seconds.',
      mods: { income: 2000, dmgMul: 1.6, targets: 4, burst: { every: 5, shots: 16 } } },
  ],
  know: { chains: ['Bomber', 'Fighter', 'Cargo'], perks: [
    [['💣', 'Bigger Bombs', { dmg: 1 }], ['🎯', 'Wide Pattern', { splash: 0.02 }], ['🏚️', 'Bunker Buster', { bossDmg: 1.5 }]],
    [['🎥', 'Gun Camera', { crit: 0.08 }], ['🔄', 'Quick Reload', { rate: 1.1 }], ['🔒', 'Lock-On', { burst: { every: 8, shots: 2 } }]],
    [['📦', 'Extra Pallet', { income: 40 }], ['🛫', 'Fast Route', { rate: 1.08 }], ['🔫', 'Door Gun', { dmg: 1, targets: 1 }]],
  ] },
};
