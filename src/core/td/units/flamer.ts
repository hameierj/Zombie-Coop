import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Plasma', tiers: [
      t('Hotter Flame', 300, '+1 damage.', { dmg: 1 }),
      t('Blue Flame', 700, '+1 damage, melts armour.', { dmg: 1, ap: true }),
      t('Plasma Torch', 2200, '×1.6 fire rate, +1 damage.', { rate: 1.6, dmg: 1, evo: 1 }),
      t('Cutting Beam', 6000, '+4 damage, +4 pierce, double damage to big zombies.', { dmg: 4, targets: 4, bossDmg: 2, evo: 1 }),
      t('Sun Lance', 46000, '+10 damage, +10 pierce, triple damage to big ones.', { dmg: 10, targets: 10, bossDmg: 3, evo: 1 }),
    ] },
    { name: 'Firestarter', tiers: [
      t('Wide Nozzle', 200, '+3 pierce.', { targets: 3 }),
      t('Heat Wave', 600, 'Pushes zombies back.', { knock: 0.006 }),
      t('Fire Wall', 1800, 'Burning zombies take 20% more damage.', { mark: 0.2 }),
      t('Smoke Screen', 3800, 'Smoke slows zombies by 20%.', { slow: 0.2 }),
      t('Wildfire', 32000, 'Fire 6 a second; soldiers in its range do +1 damage.', { burn: 6, aura: { dmg: 1 } }),
    ] },
    { name: 'Napalm', tiers: [
      t('Bigger Tank', 250, '+4% range.', { range: 0.04 }),
      t('Sticky Fuel', 500, 'Burns 1 hit a second more.', { burn: 2 }),
      t('Napalm Lobber', 1600, 'Burning napalm splashes nearby zombies; fire 4 a second. Lobs napalm at a spot you pick on the road: the patch burns everything that steps on it.', { splash: 0.06, burn: 4, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 5, r: 0.07, dps: 4, aimed: true } }),
      t('Firebomb', 5000, 'Bigger splashes, fire 8 a second. A bigger napalm patch that burns 8 a second.', { splash: 0.03, burn: 8, evo: 0, zone: { kind: 'fire', name: 'Napalm patch', every: 6, dur: 6, r: 0.09, dps: 8, aimed: true } }),
      t('Hellstorm', 42000, 'Fire 20 a second over a wide area. The patch is a lake of fire that never goes out.', { burn: 20, splash: 0.05, evo: 0, zone: { kind: 'fire', name: 'Lake of fire', every: 5, dur: 6, r: 0.12, dps: 20, aimed: true } }),
    ] }],
};
