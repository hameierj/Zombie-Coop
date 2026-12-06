import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Arc Lancer', tiers: [
      t('Higher Voltage', 600, '+1 damage.', { dmg: 1 }),
      t('Stun Arc', 1200, 'Stuns 20% of the zombies it hits.', { stun: 0.2 }),
      t('Tesla Cannon', 4000, '+5 damage, double damage to big zombies.', { dmg: 5, bossDmg: 2, evo: 1 }),
      t('Ball Lightning', 10000, 'Bolts burst in an area; +5 damage.', { splash: 0.06, dmg: 5, evo: 1 }),
      t('Wrath', 64000, '+24 damage, triple damage to big zombies, stuns 30%.', { dmg: 24, bossDmg: 3, stun: 0.3, evo: 1 }),
    ] },
    { name: 'Storm Caller', tiers: [
      t('Better Coils', 500, 'Chains to 2 more.', { targets: 2 }),
      t('Arc Lightning', 900, 'Chains to 3 more, 20% faster.', { targets: 3, rate: 1.2 }),
      t('Chain Storm', 3000, 'Chains to 6 more.', { targets: 6, evo: 0 }),
      t('Thunderhead', 9000, '+3 damage, chains to 8 more.', { dmg: 3, targets: 8, evo: 0 }),
      t('Zeus Engine', 60000, '+10 damage, chains to 20 more, ×2 fire rate.', { dmg: 10, targets: 20, rate: 2, evo: 0 }),
    ] },
    { name: 'Power Grid', tiers: [
      t('Static Charge', 400, 'Slows zombies by 15%.', { slow: 0.15 }),
      t('Ion Field', 1000, '+8% range.', { range: 0.08 }),
      t('Pulse', 3000, 'Soldiers in its range fire 20% faster. Charges a shock field on a spot you pick: it zaps and stuns what walks through.', { aura: { rate: 1.2 }, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4, r: 0.07, dps: 2, stun: 0.3, aimed: true } }),
      t('EMP Burst', 8000, 'Stuns 25%; marks zombies (+20% damage). The shock field zaps for 5 a second.', { stun: 0.25, mark: 0.2, zone: { kind: 'shock', name: 'Shock field', every: 7, dur: 4.5, r: 0.08, dps: 5, stun: 0.5, aimed: true } }),
      t('Storm Tower', 40000, 'Soldiers in its range do +2 damage and fire 40% faster. A wide shock field zaps for 12 a second.', { aura: { dmg: 2, rate: 1.4 }, zone: { kind: 'shock', name: 'Storm field', every: 6, dur: 5, r: 0.1, dps: 12, stun: 0.6, aimed: true } }),
    ] }],
};
