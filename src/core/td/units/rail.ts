import { t, type Unit } from './kit.ts';

// Railgunner (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): slow, hard slugs that pierce a line and break
// armour. Gauss = damage and pierce (a Gauss Lance at 3, the black-hole Singularity rail at 5); Pulse = fire rate (a
// Plasma Rail at 3, twin plasma rails at 5); Overcharge = ion fields and chain damage (an ion field from tier 3, a storm
// rail at 5).
export const unit: Unit = {
  paths: [
    { name: 'Gauss', tiers: [
      t('Focusing Lens', 1000, '+1 damage, +2 pierce, +5% range.', { dmg: 1, targets: 2, range: 0.05 }),
      t('Heavy Slug', 2000, '+2 damage, shoves zombies back.', { dmg: 2, knock: 0.01 }),
      t('Gauss Lance', 7000, 'A gauss lance: +2 damage, +12 pierce.', { dmg: 2, targets: 12, evo: 0 }),
      t('Anti-Matter', 18000, '+6 damage, triple damage to big zombies.', { dmg: 6, bossDmg: 3, evo: 0 }),
      t('Singularity', 140000, 'A black-hole rail: +20 damage, stuns 30%, ×4 damage to big ones.', { dmg: 20, stun: 0.3, bossDmg: 4, evo: 0 }),
    ] },
    { name: 'Pulse', tiers: [
      t('Capacitor', 1500, 'Fires 40% faster.', { rate: 1.4 }),
      t('Twin Coils', 2500, 'Fires 50% faster.', { rate: 1.5 }),
      t('Plasma Rail', 9000, 'A plasma rail: fires 20% faster, +3 damage.', { rate: 1.2, dmg: 3, evo: 1 }),
      t('Sun Rail', 22000, '+8 damage, +10 pierce.', { dmg: 8, targets: 10, evo: 1 }),
      t('True Sun', 180000, 'Twin plasma rails: fires twice as fast, +25 damage, +40 pierce, double damage to big zombies.', { dmg: 25, targets: 40, rate: 2, bossDmg: 2, evo: 1 }),
    ] },
    { name: 'Overcharge', tiers: [
      t('Arc Coils', 900, 'Arcs jump on: +2 pierce.', { targets: 2 }),
      t('Static Field', 2000, 'Slows zombies by 20%.', { slow: 0.2 }),
      t('Ion Storm', 6000, 'Slugs burst in a small area and leave an ion field that shocks (4 a second) and stuns.', { splash: 0.05, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3, r: 0.06, dps: 4, stun: 0.3 } }),
      t('Overload', 15000, 'Stuns 25% of the zombies it hits. The ion field shocks for 8 a second.', { stun: 0.25, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3.5, r: 0.07, dps: 8, stun: 0.5 } }),
      t('Storm God', 120000, 'A storm rail: +5 damage; soldiers in its range fire 30% faster. The ion field shocks for 20 a second.', { dmg: 5, aura: { rate: 1.3 }, zone: { kind: 'shock', name: 'Ion storm', every: 4, dur: 4, r: 0.09, dps: 20, stun: 0.6 } }),
    ] },
  ],
  ults: [
    { name: 'The Singularity Cannon', line: 'Heavy bomb-suit armour and a black-hole rail. Slugs open a pit where they land that drags a crowd together and crushes it.',
      mods: { dmgMul: 2.5, bossDmg: 5, slow: 0.4, zone: { kind: 'shredder', name: 'Singularity', every: 4, dur: 3, r: 0.08, dps: 30 } } },
    { name: 'True Sun', line: 'Twin plasma rails on a cooling rig, firing rapid plasma slugs.',
      mods: { rate: 1.8, dmgMul: 1.6, targets: 10, crit: 0.1 } },
    { name: 'Storm God', line: 'A crackling storm rail. Every hit leaves an ion field that shocks and stuns, and soldiers nearby fire faster.',
      mods: { dmgMul: 1.8, aura: { rate: 1.4 }, zone: { kind: 'shock', name: 'Ion storm', every: 1.5, dur: 4, r: 0.1, dps: 30, stun: 0.6 } } },
  ],
  know: { chains: ['Gauss', 'Pulse', 'Overcharge'], perks: [
    [['🧲', 'Dense Slug', { dmg: 2 }], ['📏', 'Long Barrel', { range: 0.05 }], ['👻', 'Phase Round', { targets: 2 }]],
    [['🔋', 'Fast Charge', { rate: 1.1 }], ['❄️', 'Cooling', { rate: 1.12 }], ['🌡️', 'Hot Rail', { crit: 0.08 }]],
    [['⚡', 'Arc Flash', { pzone: { kind: 'shock', name: 'an arc flash', every: 6, dur: 2, r: 0.05, dps: 4, stun: 0.2 } }], ['🧷', 'Static Cling', { slow: 0.2 }], ['🔁', 'Feedback', { bossDmg: 1.5 }]],
  ] },
};
