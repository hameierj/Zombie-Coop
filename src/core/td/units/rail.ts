import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Gauss', tiers: [
      t('Focusing Lens', 1000, '+8% range, 15% crits.', { range: 0.08, crit: 0.15 }),
      t('Heavy Slug', 2000, '+2 damage, shoves zombies back.', { dmg: 2, knock: 0.01 }),
      t('Gauss Lance', 7000, '+12 pierce.', { targets: 12, evo: 0 }),
      t('Anti-Matter', 18000, '+6 damage, triple damage to big zombies.', { dmg: 6, bossDmg: 3, evo: 0 }),
      t('Singularity', 140000, '+20 damage, stuns 30%, ×4 damage to big ones.', { dmg: 20, stun: 0.3, bossDmg: 4, evo: 0 }),
    ] },
    { name: 'Pulse', tiers: [
      t('Capacitor', 1500, 'Fires 40% faster.', { rate: 1.4 }),
      t('Twin Coils', 2500, 'Fires 50% faster.', { rate: 1.5 }),
      t('Plasma Rail', 9000, '+3 damage.', { dmg: 3, evo: 1 }),
      t('Sun Rail', 22000, '+8 damage, +10 pierce.', { dmg: 8, targets: 10, evo: 1 }),
      t('True Sun', 180000, '+25 damage, +40 pierce, ×2 fire rate, double to big zombies.', { dmg: 25, targets: 40, rate: 2, bossDmg: 2, evo: 1 }),
    ] },
    { name: 'Overcharge', tiers: [
      t('Arc Coils', 900, '+2 pierce.', { targets: 2 }),
      t('Static Field', 2000, 'Slows zombies by 20%.', { slow: 0.2 }),
      t('Ion Storm', 6000, 'Slugs burst in a small area and leave a crackling ion field that shocks and stuns.', { splash: 0.05, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3, r: 0.06, dps: 4, stun: 0.3 } }),
      t('Overload', 15000, 'Stuns 25% of the zombies it hits. The ion field shocks for 8 a second.', { stun: 0.25, zone: { kind: 'shock', name: 'Ion field', every: 5, dur: 3.5, r: 0.07, dps: 8, stun: 0.5 } }),
      t('Storm God', 120000, '+5 damage; soldiers in its range fire 30% faster. The ion field shocks for 20 a second.', { dmg: 5, aura: { rate: 1.3 }, zone: { kind: 'shock', name: 'Ion storm', every: 4, dur: 4, r: 0.09, dps: 20, stun: 0.6 } }),
    ] },
  ],
};
