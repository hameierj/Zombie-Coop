import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Big Cats', tiers: [
      t('Bobcat', 300, 'A bobcat: 15% crits.', { crit: 0.15 }),
      t('Lynx', 650, '+2 damage.', { dmg: 2 }),
      t('Tiger', 2400, 'A tiger: every 6 s it pounces for ×4.', { power: { every: 6, mult: 4 }, dmg: 2 }),
      t('Lion Pride', 7000, '+5 damage, +4 targets; the roar gives soldiers in its range +1 damage.', { dmg: 5, targets: 4, aura: { dmg: 1 } }),
      t('Sabretooth', 50000, '+20 damage, 30% more crits, kills 8% of what it hits outright; the pounce hits ×8.', { dmg: 20, crit: 0.3, execute: 0.08, power: { every: 5, mult: 8 } }),
    ] },
    { name: 'Birds', tiers: [
      t('Falcon', 250, 'A falcon: +8% range and it spots stealth zombies.', { range: 0.08, detect: true }),
      t('Hawk Pair', 600, 'Two hawks: +2 targets, 20% faster.', { targets: 2, rate: 1.2 }),
      t('Eagles', 2000, 'Eagles: +3 damage, +10% range.', { dmg: 3, range: 0.1, evo: 0 }),
      t('Condor Flock', 6000, 'A flock: +6 targets, ×1.5 attack speed.', { targets: 6, rate: 1.5, evo: 0 }),
      t('Thunderbird', 48000, '+12 damage; its strikes burst and stun 30%.', { dmg: 12, splash: 0.05, stun: 0.3, evo: 0 }),
    ] },
    { name: 'Primates', tiers: [
      t('Monkey', 250, 'A monkey: attacks 30% faster.', { rate: 1.3 }),
      t('Coconuts', 550, '+1 damage and a shove.', { dmg: 1, knock: 0.008 }),
      t('Gorilla', 2200, 'A gorilla: +5 damage, stuns 20%, breaks armour.', { dmg: 5, stun: 0.2, ap: true, evo: 1 }),
      t('Silverback', 6500, '+10 damage, a ground slam around the target, double damage to big zombies.', { dmg: 10, splash: 0.05, bossDmg: 2, evo: 1 }),
      t('King of the Jungle', 54000, '+30 damage, stuns 40%, four times the damage to big zombies.', { dmg: 30, stun: 0.4, bossDmg: 4, evo: 1 }),
    ] }],
};
