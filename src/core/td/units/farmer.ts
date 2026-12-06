import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Reaper', tiers: [
      t('Sharpened Tines', 150, '+1 damage.', { dmg: 1 }),
      t('Wide Sweep', 350, '+3 pierce.', { targets: 3 }),
      t('Scythe', 1300, '+3 damage, +4 pierce, cuts through armour.', { dmg: 3, targets: 4, ap: true, evo: 0 }),
      t('Harvest Moon', 4500, '+7 damage, double damage to big zombies, 15% crits that hit ×4.', { dmg: 7, bossDmg: 2, crit: 0.15, critx: 2, evo: 0 }),
      t('Grim Reaper', 40000, '+22 damage, +10 pierce; reaps 6% of what it hits outright.', { dmg: 22, targets: 10, execute: 0.06, evo: 0 }),
    ] },
    { name: 'Machinery', tiers: [
      t('Whetstone', 180, 'Attacks 25% faster.', { rate: 1.25 }),
      t('Cattle Prod', 420, 'Shoves zombies back and stuns 10% of them.', { knock: 0.01, stun: 0.1 }),
      t('Tractor', 1600, 'Climbs on a tractor: +6% reach, ×1.6 attack speed, and it runs over the zombies around its target.', { range: 0.06, rate: 1.6, splash: 0.05, evo: 1 }),
      t('Combine Harvester', 5000, '+3 damage, a wider swath, a hard shove.', { dmg: 3, splash: 0.03, knock: 0.015, evo: 1 }),
      t('Monster Harvester', 42000, '+10 damage, ×1.5 attack speed, double damage to big zombies.', { dmg: 10, rate: 1.5, bossDmg: 2, splash: 0.04, evo: 1 }),
    ] },
    { name: 'Homestead', tiers: [
      t('Scarecrow', 200, 'Zombies it hits lose their nerve: slowed by 20%.', { slow: 0.2 }),
      t('Farm Stand', 500, 'Sells produce: $50 at the end of every wave.', { income: 50 }),
      t('Guard Dogs', 2300, '$150 more a wave ($200). Sees stealth zombies, stuns 20%, +4% reach.', { income: 150, detect: true, stun: 0.2, range: 0.04 }),
      t('Market Garden', 5500, '$300 more a wave ($500); slows by 40%.', { income: 300, slow: 0.4 }),
      t('Agri-Empire', 23000, '$300 more a wave ($800); soldiers in its range do +1 damage.', { income: 300, aura: { dmg: 1 } }),
    ] },
  ],
};
