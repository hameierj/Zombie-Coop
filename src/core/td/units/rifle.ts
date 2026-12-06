import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Firepower', tiers: [
      t('Red Dot Sight', 180, '+1 damage, +3% range.', { dmg: 1, range: 0.03 }),
      t('Suppressor', 350, '+1 damage, +4% range.', { dmg: 1, range: 0.04 }),
      t('SCAR', 1100, 'A SCAR battle rifle: +2 damage, +5% range, +2 pierce, breaks armour.', { dmg: 2, range: 0.05, targets: 2, ap: true }),
      t('Laser Sight', 3600, '+3 damage, +5% range.', { dmg: 3, range: 0.05 }),
      t('Marksman Rifle', 36000, 'A heavy marksman rifle: +8 damage, +8% range, +6 pierce, double damage to big zombies. Red tracers.', { dmg: 8, range: 0.08, targets: 6, bossDmg: 2 }),
    ] },
    { name: 'Attack Speed', tiers: [
      t('Extended Mag', 200, 'Fires 15% faster, +5% crits.', { rate: 1.15, crit: 0.05 }),
      t('Drum Mag', 450, 'Fires 20% faster, +5% crits.', { rate: 1.2, crit: 0.05 }),
      t('M4 Carbine', 1300, 'An M4: fires 30% faster, +5% crits, +1 pierce.', { rate: 1.3, crit: 0.05, targets: 1 }),
      t('Bipod', 4000, 'Fires 30% faster, +10% crits.', { rate: 1.3, crit: 0.1 }),
      t('Machine Gun', 32000, 'A light machine gun: fires 50% faster, +15% crits, +1 damage, +2 pierce. Blue tracers.', { rate: 1.5, crit: 0.15, dmg: 1, targets: 2 }),
    ] },
    { name: 'Support', tiers: [
      t('Squad Aura', 150, 'Soldiers in its range (it too) do 5% more damage, fire 5% faster, get +3% range and +3% crits.', { aura: { dmgx: 1.05, rate: 1.05, range: 0.03, crit: 0.03 } }),
      t('Platoon Aura', 350, 'The aura: 10% more damage, 10% faster, +5% range, +5% crits.', { aura: { dmgx: 1.1, rate: 1.1, range: 0.05, crit: 0.05 } }),
      t('Command Aura', 1200, 'The aura: 15% more damage, 15% faster, +7% range, +8% crits; soldiers in it see stealth zombies.', { aura: { dmgx: 1.15, rate: 1.15, range: 0.07, crit: 0.08, detect: true }, detect: true }),
      t('Battalion Aura', 4500, 'The aura: 20% more damage, 20% faster, +9% range, +10% crits.', { aura: { dmgx: 1.2, rate: 1.2, range: 0.09, crit: 0.1 } }),
      t('Commander', 30000, 'The aura: 30% more damage, 30% faster, +12% range, +15% crits. Sparks float in the air around it.', { aura: { dmgx: 1.3, rate: 1.3, range: 0.12, crit: 0.15 } }),
    ] },
  ],
  ults: [
    { name: 'Spec Ops', line: 'All-black special operations kit and the skull half mask. Keeps the marksman rifle and red tracers, and hits far harder.',
      mods: { dmgMul: 3, range: 0.06, targets: 2, crit: 0.1 } },
    { name: 'Army Ranger', line: 'Ranger kit, the machine gun and blue tracers, firing faster than ever.',
      mods: { rate: 1.8, dmgMul: 1.6, crit: 0.15, targets: 1 } },
    { name: 'The General', line: 'A commander’s uniform and the trusty rifle, with a huge aura that drives every soldier nearby.',
      mods: { dmgMul: 1.6, rate: 1.2, range: 0.08, aura: { dmgx: 1.5, rate: 1.4, range: 0.18, crit: 0.25, detect: true } } },
  ],
  know: { chains: ['Firepower', 'Attack Speed', 'Support'], perks: [
    [['🛡️', 'AP Rounds', { ap: true }], ['🔩', 'Tungsten Core', { dmgMul: 1.15, targets: 1 }], ['💣', 'Grenade Launcher', { pzone: { kind: 'bomb', name: 'an underslung grenade', every: 7, dur: 0, r: 0.07, dmg: 5 }, bossDmg: 1.3 }]],
    [['📣', 'Drill Sergeant', { rate: 1.1 }], ['🎒', 'Extra Mags', { rate: 1.08, crit: 0.05 }], ['⚡', 'Full Auto', { rate: 1.15, crit: 0.08 }]],
    [['🥽', 'Night Vision Goggles', { detect: true }], ['📻', 'Radio Net', { aura: { range: 0.04, rate: 1.05 } }], ['🚩', 'Rally Point', { aura: { dmgx: 1.08, rate: 1.06 } }]]
  ] },
};
