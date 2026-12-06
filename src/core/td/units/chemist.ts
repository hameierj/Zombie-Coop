import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Corrosion', tiers: [
      t('Acid Flask', 250, '+1 damage and eats through armour.', { dmg: 1, ap: true }),
      t('Weakening Brew', 500, 'Splashed zombies take 15% more damage from everyone.', { mark: 0.15 }),
      t('Corrosive Cloud', 1700, '+2 damage; zombies take 30% more damage; leaves an acid cloud where it lands (3 a second).', { dmg: 2, mark: 0.3, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4, r: 0.08, dps: 3, slow: 0.1 } }),
      t('Aqua Regia', 5200, '+4 damage, bigger splash, double damage to big zombies; the cloud burns 8 a second.', { dmg: 4, splash: 0.03, bossDmg: 2, evo: 0, zone: { kind: 'gas', name: 'Acid cloud', every: 5, dur: 4.5, r: 0.09, dps: 8, slow: 0.1 } }),
      t('Universal Solvent', 44000, '+12 damage; zombies take 60% more damage; triple damage to big ones; the cloud burns 20 a second.', { dmg: 12, mark: 0.6, bossDmg: 3, evo: 0, zone: { kind: 'gas', name: 'Solvent cloud', every: 4, dur: 5, r: 0.11, dps: 20, slow: 0.15 } }),
    ] },
    { name: 'Gel', tiers: [
      t('Sticky Goo', 200, 'Slows zombies by 20%.', { slow: 0.2 }),
      t('Bigger Flasks', 450, 'Bigger splash; slows by 35%.', { splash: 0.03, slow: 0.35 }),
      t('Cryo Gel', 1500, 'Slows by 50%. Throws a gel puddle at a spot you pick: zombies wade through at a third of their speed.', { slow: 0.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.08, slow: 0.65, aimed: true } }),
      t('Flash Set', 4200, 'Freezes 20% solid; ×1.5 fire rate; the puddle freezes a fifth of what steps in it.', { stun: 0.2, rate: 1.5, evo: 1, zone: { kind: 'frost', name: 'Gel puddle', every: 8, dur: 6, r: 0.09, slow: 0.7, stun: 0.2, aimed: true } }),
      t('Total Lockdown', 34000, 'Slows by 75%, freezes 40%, and a huge puddle that freezes half of what steps in it.', { slow: 0.75, stun: 0.4, splash: 0.04, evo: 1, zone: { kind: 'frost', name: 'Lockdown', every: 7, dur: 7, r: 0.12, slow: 0.85, stun: 0.5, aimed: true } }),
    ] },
    { name: 'Alchemy', tiers: [
      t('Gold Dust', 300, 'Splashed zombies pay 10% more cash for every hit they take.', { bounty: 0.1 }),
      t('Longer Arm', 400, '+8% range, throws 20% faster.', { range: 0.08, rate: 1.2 }),
      t('Transmutation', 1000, 'Splashed zombies pay 30% more.', { bounty: 0.3 }),
      t('Midas Flask', 2750, 'They pay double; +2 damage.', { bounty: 1, dmg: 2 }),
      t("Philosopher's Stone", 48000, 'They pay double; +8 damage, a bigger splash and 30% faster throws.', { bounty: 1, dmg: 8, splash: 0.03, rate: 1.3 }),
    ] },
  ],
};
