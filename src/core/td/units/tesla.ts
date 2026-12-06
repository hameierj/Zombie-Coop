import { t, type Unit } from './kit.ts';

// Tesla (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): lightning that chains through a few zombies. Arc
// Lancer = damage and stuns (a Tesla Cannon at 3, a lightning lance at 5); Storm Caller = chain length (Chain Storm at
// 3, a twin-coil staff at 5); Power Grid = a shock field and support (a small Pulse Tower beside him at 3, a full tesla
// tower at 5).
export const unit: Unit = {
  paths: [
    { name: 'Arc Lancer', tiers: [
      t('Higher Voltage', 600, '+1 damage.', { dmg: 1 }),
      t('Stun Arc', 1200, 'Stuns 20% of the zombies it hits.', { stun: 0.2 }),
      t('Tesla Cannon', 4000, 'A tesla cannon: +5 damage, double damage to big zombies.', { dmg: 5, bossDmg: 2, evo: 1 }),
      t('Ball Lightning', 10000, 'Bolts burst over the zombies around the target; +5 damage.', { splash: 0.06, dmg: 5, evo: 1 }),
      t('Wrath', 64000, 'A lightning lance: +24 damage, triple damage to big zombies, stuns 30%.', { dmg: 24, bossDmg: 3, stun: 0.3, evo: 1 }),
    ] },
    { name: 'Storm Caller', tiers: [
      t('Better Coils', 500, 'Chains to 2 more.', { targets: 2 }),
      t('Arc Lightning', 900, 'Chains to 3 more, 20% faster.', { targets: 3, rate: 1.2 }),
      t('Chain Storm', 3000, 'Chains to 6 more.', { targets: 6, evo: 0 }),
      t('Thunderhead', 9000, '+3 damage, chains to 8 more.', { dmg: 3, targets: 8, evo: 0 }),
      t('Zeus Engine', 60000, 'A twin-coil staff: +10 damage, chains to 20 more, fires twice as fast.', { dmg: 10, targets: 20, rate: 2, evo: 0 }),
    ] },
    { name: 'Power Grid', tiers: [
      t('Static Charge', 400, 'Slows zombies by 15%.', { slow: 0.15 }),
      t('Ion Field', 1000, '+8% range.', { range: 0.08 }),
      t('Pulse Tower', 3000, 'A small tower beside him: soldiers in its range fire 20% faster, and a shock field on a spot you pick zaps (2 a second) and stuns.', { aura: { rate: 1.2 }, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4, r: 0.07, dps: 2, stun: 0.3, aimed: true } }),
      t('EMP Burst', 8000, 'Stuns 25%; zombies it hits take 20% more damage. The shock field zaps for 5 a second.', { stun: 0.25, mark: 0.2, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4.5, r: 0.08, dps: 5, stun: 0.5, aimed: true } }),
      t('Storm Tower', 40000, 'A full tesla tower: soldiers in its range do +2 damage and fire 40% faster. A wide shock field zaps for 12 a second.', { aura: { dmg: 2, rate: 1.4 }, zone: { kind: 'shock', name: 'Storm field', every: 6, dur: 5, r: 0.1, dps: 12, stun: 0.6, aimed: true } }),
    ] }],
  ults: [
    { name: 'Wrath', line: 'A full arc-flash suit and a crackling lance. Bolts hit far harder and stop even a boss for a moment.',
      mods: { dmgMul: 2.5, bossDmg: 4, stun: 0.4, bossStun: 1.2 } },
    { name: 'Storm Heart', line: 'A glowing coil on his chest. Lightning chains through the whole crowd, faster than ever.',
      mods: { dmgMul: 1.6, rate: 1.4, targets: 40 } },
    { name: 'Storm Tower', line: 'A giant tesla tower beside him. Its field boosts soldiers nearby and shocks zombies (25 a second) every 4 seconds.',
      mods: { dmgMul: 1.6, aura: { dmg: 3, rate: 1.5, dmgx: 1.15, range: 0.06 }, zone: { kind: 'shock', name: 'Storm field', every: 4, dur: 6, r: 0.13, dps: 25, stun: 0.7, aimed: true } } },
  ],
  know: { chains: ['Arc Lancer', 'Storm Caller', 'Power Grid'], perks: [
    [['⚡', 'High Voltage', { dmg: 1 }], ['💫', 'Jolt', { stun: 0.1 }], ['🌩️', 'Big Arc', { bossDmg: 1.5 }]],
    [['🔌', 'Conductor', { targets: 1 }], ['🔋', 'Overcharge', { dmgMul: 1.15 }], ['🍴', 'Fork', { targets: 2 }]],
    [['🌍', 'Grounding', { range: 0.05 }], ['🧲', 'Static', { pzone: { kind: 'shock', name: 'a static field', every: 8, dur: 3, r: 0.06, dps: 2, stun: 0.3 } }], ['🏭', 'Capacitor Bank', { rate: 1.1 }]],
  ] },
};
