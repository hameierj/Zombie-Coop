import { t, type Unit } from './kit.ts';

// Chemist (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): throws flasks that splash a crowd. Corrosion =
// marks and armour melting (a spray canister at 3, an acid cannon at 5); Gel = slows and freezes (a gel launcher at 3, a
// foam cannon at 5); Alchemy = bounty cash (an alembic on his back at 3, a glowing stone flask at 5; its numbers are
// matched to a farm economy, 2026-12-01).
export const unit: Unit = {
  paths: [
    { name: 'Corrosion', tiers: [
      t('Acid Flask', 250, '+1 damage and eats through armour.', { dmg: 1, ap: true }),
      t('Weakening Brew', 500, 'Splashed zombies take 15% more damage from everyone.', { mark: 0.15 }),
      t('Corrosive Cloud', 1700, 'A spray canister: +2 damage, zombies take 30% more, and an acid cloud where it lands (3 a second).', { dmg: 2, mark: 0.3, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4, r: 0.08, dps: 3, slow: 0.1 } }),
      t('Aqua Regia', 5200, '+4 damage, bigger splash, double damage to big zombies; the cloud burns 8 a second.', { dmg: 4, splash: 0.03, bossDmg: 2, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4.5, r: 0.09, dps: 8, slow: 0.1 } }),
      t('Universal Solvent', 44000, 'An acid cannon: +12 damage, zombies take 60% more, triple damage to big ones; the cloud burns 20 a second.', { dmg: 12, mark: 0.6, bossDmg: 3, evo: 0, zone: { kind: 'gas', name: 'Solvent cloud', every: 4, dur: 5, r: 0.11, dps: 20, slow: 0.15 } }),
    ] },
    { name: 'Gel', tiers: [
      t('Sticky Goo', 200, 'Slows zombies by 20%.', { slow: 0.2 }),
      t('Bigger Flasks', 450, 'Bigger splash; slows by 35%.', { splash: 0.03, slow: 0.35 }),
      t('Cryo Gel', 1500, 'A gel launcher: slows by 50%, and a gel puddle at a spot you pick that slows by 65%.', { slow: 0.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.08, slow: 0.65, aimed: true } }),
      t('Flash Set', 4200, 'Freezes 20% solid, throws 50% faster; the puddle freezes a fifth of what steps in it.', { stun: 0.2, rate: 1.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.09, slow: 0.7, stun: 0.2, aimed: true } }),
      t('Total Lockdown', 34000, 'A foam cannon: slows by 75%, freezes 40%, and a huge puddle that freezes half of what steps in it.', { slow: 0.75, stun: 0.4, splash: 0.04, evo: 1, zone: { kind: 'frost', name: 'Lockdown', every: 7, dur: 7, r: 0.12, slow: 0.85, stun: 0.5, aimed: true } }),
    ] },
    { name: 'Alchemy', tiers: [
      t('Gold Dust', 300, 'Splashed zombies pay 10% more cash for every hit they take.', { bounty: 0.1 }),
      t('Longer Arm', 400, '+8% range, throws 20% faster.', { range: 0.08, rate: 1.2 }),
      t('Transmutation', 1000, 'An alembic on his back: splashed zombies pay 30% more.', { bounty: 0.3 }),
      t('Midas Flask', 2750, 'They pay double; +2 damage.', { bounty: 1, dmg: 2 }),
      t("Philosopher's Stone", 48000, 'A glowing stone flask: they pay double; +8 damage, a bigger splash, throws 30% faster.', { bounty: 1, dmg: 8, splash: 0.03, rate: 1.3 }),
    ] },
  ],
  ults: [
    { name: 'The Grand Alchemist', line: 'A full hazmat suit and the acid cannon. Everything it splashes takes double damage from everyone.',
      mods: { dmgMul: 2, mark: 1, splash: 0.04, bossDmg: 3.5 } },
    { name: 'Total Lockdown', line: 'A foam-caked hazmat suit. Whole crowds are glued in place, and even a boss sticks for a moment.',
      mods: { dmgMul: 1.5, rate: 1.3, slow: 0.85, stun: 0.7, splash: 0.05, bossStun: 1.5 } },
    { name: 'The Philosopher', line: 'Gold-trimmed robes and the stone flask. Zombies it hits pay triple, and it throws harder and faster.',
      mods: { bounty: 2, dmgMul: 2, rate: 1.3, splash: 0.03 } },
  ],
  know: { chains: ['Corrosion', 'Gel', 'Alchemy'], perks: [
    [['🧪', 'Strong Acid', { mark: 0.1 }], ['💨', 'Fumes', { pzone: { kind: 'gas', name: 'a cloud of fumes', every: 7, dur: 3, r: 0.07, dps: 2, slow: 0.1 } }], ['🕳️', 'Eat Through', { bossDmg: 1.5 }]],
    [['🫙', 'Thick Goo', { slow: 0.3 }], ['💦', 'Big Splash', { splash: 0.03 }], ['⏱️', 'Quick Set', { stun: 0.1 }]],
    [['🪙', 'Gold Leaf', { bounty: 0.1 }], ['🦾', 'Long Throw', { range: 0.05 }], ['🍀', 'Lucky Flask', { bounty: 0.2, crit: 0.05 }]],
  ] },
};
