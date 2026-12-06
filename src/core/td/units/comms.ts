import { t, type Unit } from './kit.ts';

// Comms Specialist (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): never attacks; boosts every soldier in its
// range (its range is its boost's reach). What stands beside him changes at tiers 3 and 5. Firepower = a damage boost
// (a radio mast at 3, a command tent at 5); Tempo = a fire-rate boost (a signal set at 3, big war drums at 5); Recon =
// range, stealth sight and marks (a laser designator on a tripod at 3, a satellite dish at 5).
export const unit: Unit = {
  paths: [
    { name: 'Firepower', tiers: [
      t('Ammo Runner', 500, 'Soldiers in its range do 10% more damage.', { aura: { dmgx: 1.1 } }),
      t('Signal Booster', 600, '+8% range, so the boost reaches further.', { range: 0.08 }),
      t('Fire Direction', 2600, 'A radio mast: soldiers in range do 25% more damage.', { aura: { dmgx: 1.25 } }),
      t('Heavy Ordnance', 7500, 'They do 40% more damage.', { aura: { dmgx: 1.4 } }),
      t('Supreme Command', 52000, 'A command tent: they do 60% more damage and fire 20% faster.', { aura: { dmgx: 1.6, rate: 1.2 } }),
    ] },
    { name: 'Tempo', tiers: [
      t('Clear Channel', 300, 'Soldiers in its range fire 18% faster.', { aura: { rate: 1.18 } }),
      t('Fire Orders', 700, 'They fire 26% faster.', { aura: { rate: 1.26 } }),
      t('Battle Rhythm', 2400, 'A signal set beside him: they fire 36% faster.', { aura: { rate: 1.36 }, evo: 1 }),
      t('Rapid Dispatch', 7000, 'They fire 50% faster.', { aura: { rate: 1.5 }, evo: 1 }),
      t('War Drums', 48000, 'Big war drums: they fire 70% faster.', { aura: { rate: 1.7 }, evo: 1 }),
    ] },
    { name: 'Recon', tiers: [
      t('Spotter Scope', 250, 'Soldiers in its range see stealth zombies.', { detect: true, aura: { detect: true } }),
      t('Field Antenna', 450, 'They get +6% range.', { aura: { range: 0.06, detect: true } }),
      t('Target Designator', 1800, 'A laser on a tripod: zombies in its range take 15% more damage from everyone; soldiers get +10% range.', { mark: 0.15, aura: { range: 0.1, detect: true }, evo: 0 }),
      t('Satellite Uplink', 5000, 'Zombies take 25% more damage; soldiers get +15% range.', { mark: 0.25, aura: { range: 0.15, detect: true }, evo: 0 }),
      t('Eye in the Sky', 36000, 'A satellite dish: zombies take 40% more damage; soldiers get +22% range; its own range grows by 20%.', { mark: 0.4, range: 0.2, aura: { range: 0.22, detect: true }, evo: 0 }),
    ] },
  ],
  ults: [
    { name: 'Supreme Commander', line: 'A general’s greatcoat and peaked cap. Soldiers in range do 90% more damage, and every 4 seconds he calls a 60-hit artillery shell onto a spot you pick.',
      mods: { aura: { dmgx: 1.9, rate: 1.25, crit: 0.1 }, zone: { kind: 'bomb', name: 'an artillery shell', every: 4, dur: 0, r: 0.1, dmg: 60, aimed: true } } },
    { name: 'War Drums', line: 'A drum major’s sash and a huge drum. Soldiers in range fire twice as fast, with more crits.',
      mods: { range: 0.06, aura: { rate: 2.1, crit: 0.1 } } },
    { name: 'Eye in the Sky', line: 'A headset and a field of dishes. Its range stretches over most of the map: soldiers in it see stealth zombies, and zombies in it take 55% more damage.',
      mods: { range: 0.5, mark: 0.55, aura: { range: 0.25, detect: true, crit: 0.1 } } },
  ],
  know: { chains: ['Firepower', 'Tempo', 'Recon'], perks: [
    [['📦', 'Ammo Cache', { aura: { dmgx: 1.1 } }], ['🎯', 'Spotting Round', { aura: { crit: 0.06 } }], ['💥', 'Danger Close', { zone: { kind: 'bomb', name: 'a called-in shell', every: 10, dur: 0, r: 0.07, dmg: 8, aimed: true } }]],
    [['🥁', 'Cadence', { aura: { rate: 1.15 } }], ['📢', 'Quick Orders', { aura: { rate: 1.2 } }], ['🔁', 'Encore', { range: 0.08 }]],
    [['📡', 'Long Range Set', { range: 0.06 }], ['📶', 'Clear Signal', { aura: { range: 0.04 } }], ['📍', 'Ping', { mark: 0.12 }]],
  ] },
};
