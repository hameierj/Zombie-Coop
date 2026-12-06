import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Kamikaze', tiers: [
      t('Missiles', 500, 'Fires small explosive missiles.', { splash: 0.04, blast: true }),
      t('Hellfire', 1200, '+2 damage, 50% more to big zombies.', { dmg: 2, bossDmg: 1.5 }),
      t('Strike Drone', 3600, '+2 damage, bigger blasts. Every 5 s a bomb drops on a spot you pick (10 hits).', { dmg: 2, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.09, dmg: 10, aimed: true } }),
      t('Bunker Buster', 8000, '+4 damage, bigger blasts. The bombing run hits for 25.', { dmg: 4, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.1, dmg: 25, aimed: true } }),
      t('Carrier Wing', 60000, '+8 damage, triple damage to big zombies. A 70-hit bombing run every 4 s.', { dmg: 8, bossDmg: 3, evo: 0, zone: { kind: 'bomb', name: 'Carpet bombing', every: 4, dur: 0, r: 0.12, dmg: 70, aimed: true } }),
    ] },
    { name: 'Laser', tiers: [
      t('Faster Rotors', 350, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Guns', 700, '+2 pierce.', { targets: 2 }),
      t('Gunship', 2400, '×1.8 fire rate, +1 damage.', { rate: 1.8, dmg: 1, evo: 1 }),
      t('Razor Rotors', 5500, '+4 pierce, 40% faster.', { targets: 4, rate: 1.4, evo: 1 }),
      t('Apache Prime', 56000, '+4 damage, ×2 fire rate, double damage to big zombies.', { dmg: 4, rate: 2, bossDmg: 2, evo: 1 }),
    ] },
    { name: 'Recon', tiers: [
      t('Thermal Camera', 300, 'Sees stealth zombies.', { detect: true }),
      t('Long Range', 600, '+15% range.', { range: 0.15 }),
      t('Spotter Link', 2000, 'Soldiers in its range see stealth zombies and get +5% range.', { aura: { detect: true, range: 0.05 } }),
      t('EMP', 6000, 'Stuns 20% of the zombies it hits.', { stun: 0.2 }),
      t('Recon Network', 36000, 'Marks zombies (+20% damage); soldiers in its range fire 25% faster.', { mark: 0.2, aura: { rate: 1.25 } }),
    ] },
  ],
};
