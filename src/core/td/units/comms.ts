import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Firepower', tiers: [
      t('Ammo Runner', 500, 'Soldiers in its range do 10% more damage.', { aura: { dmgx: 1.1 } }),
      t('Signal Booster', 600, '+8% range.', { range: 0.08 }),
      t('Fire Direction', 2600, 'They do 25% more damage.', { aura: { dmgx: 1.25 } }),
      t('Heavy Ordnance', 7500, 'They do 40% more damage.', { aura: { dmgx: 1.4 } }),
      t('Supreme Command', 52000, 'They do 60% more damage and fire 20% faster.', { aura: { dmgx: 1.6, rate: 1.2 } }),
    ] },
    { name: 'Tempo', tiers: [
      t('Clear Channel', 300, 'Soldiers in its range fire 18% faster.', { aura: { rate: 1.18 } }),
      t('Fire Orders', 700, 'They fire 26% faster.', { aura: { rate: 1.26 } }),
      t('Battle Rhythm', 2400, 'They fire 36% faster.', { aura: { rate: 1.36 }, evo: 1 }),
      t('Rapid Dispatch', 7000, 'They fire 50% faster.', { aura: { rate: 1.5 }, evo: 1 }),
      t('War Drums', 48000, 'They fire 70% faster.', { aura: { rate: 1.7 }, evo: 1 }),
    ] },
    { name: 'Recon', tiers: [
      t('Spotter Scope', 250, 'Soldiers in its range see stealth zombies.', { detect: true, aura: { detect: true } }),
      t('Field Antenna', 450, 'They get +6% range.', { aura: { range: 0.06, detect: true } }),
      t('Target Designator', 1800, 'Zombies in its range take 15% more damage from everyone; soldiers get +10% range.', { mark: 0.15, aura: { range: 0.1, detect: true }, evo: 0 }),
      t('Satellite Uplink', 5000, 'Zombies take 25% more damage; soldiers get +15% range.', { mark: 0.25, aura: { range: 0.15, detect: true }, evo: 0 }),
      t('Eye in the Sky', 36000, 'Zombies take 40% more damage; soldiers get +22% range; its own range grows by 20%.', { mark: 0.4, range: 0.2, aura: { range: 0.22, detect: true }, evo: 0 }),
    ] }],
};
