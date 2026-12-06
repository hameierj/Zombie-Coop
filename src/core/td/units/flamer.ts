import { t, type Unit } from './kit.ts';

// Pyro (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): short range, a flame that hits a few zombies at once
// and sets them alight. Plasma = damage and armour melting (Plasma Torch at 3, the white-hot Sun Lance beam at 5; the
// scene colours the flame from this path: blue from tier 2, a beam from 4, white at 5); Firestarter = reach and spread
// (a flame that leaps zombie to zombie at 5); Napalm = burning patches and burn damage (Napalm Lobber at 3, a twin-tank
// flame cannon at 5).
export const unit: Unit = {
  paths: [
    { name: 'Plasma', tiers: [
      t('Hotter Flame', 300, '+1 damage.', { dmg: 1 }),
      t('Blue Flame', 700, 'A blue flame: +1 damage, melts armour.', { dmg: 1, ap: true }),
      t('Plasma Torch', 2200, 'Swaps the flamer for a plasma torch: fires 60% faster, +1 damage.', { rate: 1.6, dmg: 1, evo: 1 }),
      t('Cutting Beam', 6000, 'A steady cutting beam: +4 damage, +4 pierce, double damage to big zombies.', { dmg: 4, targets: 4, bossDmg: 2, evo: 1 }),
      t('Sun Lance', 46000, 'A white-hot beam: +10 damage, +10 pierce, triple damage to big ones.', { dmg: 10, targets: 10, bossDmg: 3, evo: 1 }),
    ] },
    { name: 'Firestarter', tiers: [
      t('Wide Nozzle', 200, '+3 pierce.', { targets: 3 }),
      t('Heat Wave', 600, '+2 pierce, +4% range, and the heat shoves zombies back.', { targets: 2, range: 0.04, knock: 0.006 }),
      t('Fire Wall', 1800, 'A wall of flame: +5 pierce, +6% range, and it licks the zombies around each target.', { targets: 5, range: 0.06, splash: 0.03 }),
      t('Smoke Screen', 3800, '+6 pierce, +8% range, and the smoke slows zombies by 20%.', { targets: 6, range: 0.08, slow: 0.2 }),
      t('Wildfire', 32000, 'A flame that leaps zombie to zombie: +2 damage, +20 pierce, a wider spread, burns 6 a second.', { dmg: 2, targets: 20, splash: 0.04, burn: 6 }),
    ] },
    { name: 'Napalm', tiers: [
      t('Bigger Tank', 250, '+4% range, burns 2 a second.', { range: 0.04, burn: 2 }),
      t('Sticky Fuel', 500, 'Sticky fuel: burns 3 a second.', { burn: 3 }),
      t('Napalm Lobber', 1600, 'Lobs burning napalm (splash, burns 4 a second) and a napalm patch at a spot you pick that burns 4 a second.', { splash: 0.06, burn: 4, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 5, r: 0.07, dps: 4, aimed: true } }),
      t('Firebomb', 5000, 'Bigger splashes, burns 8 a second; the patch is bigger and burns 8 a second.', { splash: 0.03, burn: 8, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 6, r: 0.09, dps: 8, aimed: true } }),
      t('Hellstorm', 42000, 'A twin-tank flame cannon: burns 20 a second over a wide area, and the patch is a lake of fire (20 a second).', { burn: 20, splash: 0.05, evo: 0, zone: { kind: 'fire', name: 'Lake of fire', every: 5, dur: 6, r: 0.12, dps: 20, aimed: true } }),
    ] }],
  ults: [
    { name: 'Sun Lance', line: 'A mirrored heat suit and visor. One white-hot beam that melts bosses: far more damage, ×4 to big ones.',
      mods: { dmgMul: 2.5, bossDmg: 4, targets: 4, ap: true } },
    { name: 'Wildfire', line: 'A scorched coat with flames licking off it. Fire jumps through the whole crowd and burns hotter.',
      mods: { dmgMul: 1.6, rate: 1.4, targets: 30, splash: 0.05, burn: 10 } },
    { name: 'The Phoenix', line: 'A fire-wing cape. Every patch spreads: a lake of fire every 3 seconds, and fire wherever it shoots.',
      mods: { dmgMul: 1.8, burn: 30, splash: 0.03, zone: { kind: 'fire', name: 'Phoenix fire', every: 3, dur: 7, r: 0.15, dps: 30, aimed: true },
        pzone: { kind: 'fire', name: 'spreading fire', every: 4, dur: 4, r: 0.08, dps: 15 } } },
  ],
  know: { chains: ['Plasma', 'Firestarter', 'Napalm'], perks: [
    [['🔥', 'Hot Core', { dmg: 1 }], ['🫠', 'Melt', { bossDmg: 1.5 }], ['🎯', 'Focus Tip', { range: 0.05 }]],
    [['🌬️', 'Wide Spray', { targets: 1 }], ['🪭', 'Fan Flame', { targets: 2 }], ['✨', 'Ember', { splash: 0.03 }]],
    [['🛢️', 'Thick Fuel', { burn: 4 }], ['💧', 'Spill', { pzone: { kind: 'fire', name: 'a fuel spill', every: 8, dur: 4, r: 0.06, dps: 3 } }], ['🧪', 'Accelerant', { burn: 8, dmgMul: 1.1 }]],
  ] },
};
