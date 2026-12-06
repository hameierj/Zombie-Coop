import { t, type Unit } from './kit.ts';

// Farmer (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): melee, jabs everything within reach.
// Reaper = melee damage and a wide sweep (a Scythe at 3, the huge black Grim Reaper scythe at 5); Machinery = charges
// and crushing (a Tractor at 3, the Monster Harvester at 5; the scene's tractor charge reads Machinery tier 3, the sweep
// Reaper tier 2); Homestead = wave income (Guard Dogs at 3, a barn and silo at 5).
export const unit: Unit = {
  paths: [
    { name: 'Reaper', tiers: [
      t('Sharpened Tines', 150, 'A filed-down pitchfork: +1 damage.', { dmg: 1 }),
      t('Wide Sweep', 350, 'Sweeps instead of jabbing: hits 3 more zombies.', { targets: 3 }),
      t('Scythe', 1300, 'Swaps the pitchfork for a scythe: +3 damage, hits 4 more, cuts through armour.', { dmg: 3, targets: 4, ap: true, evo: 0 }),
      t('Harvest Moon', 4500, 'A glowing blade: +7 damage, double damage to big zombies, 15% crits that hit ×4.', { dmg: 7, bossDmg: 2, crit: 0.15, critx: 2, evo: 0 }),
      t('Grim Reaper', 40000, 'A huge black scythe: +22 damage, hits 10 more, and reaps 6% of what it hits outright.', { dmg: 22, targets: 10, execute: 0.06, evo: 0 }),
    ] },
    { name: 'Machinery', tiers: [
      t('Whetstone', 180, 'Attacks 25% faster.', { rate: 1.25 }),
      t('Cattle Prod', 420, 'Shoves zombies back and stuns 10% of them.', { knock: 0.01, stun: 0.1 }),
      t('Tractor', 1600, 'Climbs on a tractor: +6% reach, ×1.6 attack speed, and it runs over the zombies around its target.', { range: 0.06, rate: 1.6, splash: 0.05, evo: 1 }),
      t('Combine Harvester', 5000, '+3 damage, a wider swath and a hard shove.', { dmg: 3, splash: 0.03, knock: 0.015, evo: 1 }),
      t('Monster Harvester', 42000, 'A monster harvester: +10 damage, ×1.5 attack speed, double damage to big zombies.', { dmg: 10, rate: 1.5, bossDmg: 2, splash: 0.04, evo: 1 }),
    ] },
    { name: 'Homestead', tiers: [
      t('Scarecrow', 200, 'Zombies it hits lose their nerve: slowed by 20%.', { slow: 0.2 }),
      t('Farm Stand', 500, 'Sells produce: $50 at the end of every wave.', { income: 50 }),
      t('Guard Dogs', 2300, '$150 more a wave ($200). The dogs sniff out stealth zombies, stun 20%, +4% reach.', { income: 150, detect: true, stun: 0.2, range: 0.04 }),
      t('Market Garden', 5500, '$300 more a wave ($500); slows by 40%.', { income: 300, slow: 0.4 }),
      t('Agri-Empire', 23000, 'A barn and silo: $300 more a wave ($800); soldiers in its range do +1 damage.', { income: 300, aura: { dmg: 1 } }),
    ] },
  ],
  ults: [
    { name: 'The Grim Harvest', line: 'A hooded black cloak and the great scythe. Every sweep cuts through the whole crowd in reach, hits far harder and reaps more outright.',
      mods: { dmgMul: 2.5, targets: 20, splash: 0.04, execute: 0.1 } },
    { name: 'Harvest King', line: 'A rancher in a crown of wheat on the monster harvester. It crushes far harder and faster, shoving the whole crowd back.',
      mods: { dmgMul: 2, rate: 1.4, splash: 0.04, knock: 0.025, bossDmg: 3 } },
    { name: 'Agri-Empire', line: 'A big rancher coat and a pack of dogs. $800 more a wave, and the dogs bite hard every few seconds and stun what they catch.',
      mods: { income: 800, dmgMul: 1.6, rate: 1.3, stun: 0.3, power: { every: 5, mult: 5 } } },
  ],
  know: { chains: ['Reaper', 'Machinery', 'Homestead'], perks: [
    [['🔪', 'Honed Edge', { dmg: 1 }], ['📏', 'Long Handle', { range: 0.04 }], ['🌾', 'Big Swing', { targets: 1 }]],
    [['⛽', 'Diesel', { rate: 1.1 }], ['🚜', 'Plough Blade', { knock: 0.01 }], ['🛞', 'Heavy Wheels', { bossDmg: 1.5 }]],
    [['🌱', 'Good Soil', { income: 20 }], ['🐓', 'Early Riser', { income: 30 }], ['🐕', 'Loyal Dogs', { power: { every: 8, mult: 3 } }]],
  ] },
};
