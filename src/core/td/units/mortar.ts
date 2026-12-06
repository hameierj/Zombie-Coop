import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Heavy Artillery', tiers: [
      t('Bigger Blast', 400, 'Bigger blasts.', { splash: 0.03 }),
      t('Heavy Shells', 600, '+2 damage.', { dmg: 2 }),
      t('Artillery', 2500, '+4 damage, bigger blasts.', { dmg: 4, splash: 0.03, evo: 0 }),
      t('Shell Shock', 8000, 'Stuns 30% of the zombies in a blast; bigger blasts.', { stun: 0.3, splash: 0.04, evo: 0 }),
      t('Big Bertha', 64000, '+20 damage, huge blasts, double damage to big zombies.', { dmg: 20, splash: 0.06, bossDmg: 2, evo: 0 }),
    ] },
    { name: 'Rocket Barrage', tiers: [
      t('Rapid Reload', 400, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Tubes', 800, 'Fires 50% faster.', { rate: 1.5 }),
      t('Barrage', 3200, '×2 fire rate.', { rate: 2, evo: 1 }),
      t('Burning Shells', 6000, '+1 damage; shells set zombies on fire: 5 hits a second.', { dmg: 1, burn: 5, evo: 1 }),
      t('Rain of Fire', 48000, '×2.5 fire rate, +2 damage, fire 12 a second.', { rate: 2.5, dmg: 2, burn: 12, evo: 1 }),
    ] },
    { name: 'Gas Shells', tiers: [
      t('Signal Flare', 300, 'Sees stealth zombies.', { detect: true }),
      t('Spotter Team', 600, '15% crits.', { crit: 0.15 }),
      t('White Phosphorus', 2400, 'Fire 2 a second; marks zombies (+15% damage).', { burn: 2, mark: 0.15 }),
      t('Nerve Gas', 5000, 'Gas slows zombies by 30%. Every 9 s a gas shell lands on a spot you pick: the cloud slows and chokes (2 a second).', { slow: 0.3, zone: { kind: 'gas', name: 'Gas cloud', every: 9, dur: 6, r: 0.1, dps: 2, slow: 0.35, aimed: true } }),
      t('Fire Mission', 36000, 'Soldiers in its range see stealth zombies and do +1 damage. A bigger gas cloud that chokes 6 a second.', { aura: { detect: true, dmg: 1 }, zone: { kind: 'gas', name: 'Gas cloud', every: 8, dur: 7, r: 0.13, dps: 6, slow: 0.45, aimed: true } }),
    ] },
  ],
};
