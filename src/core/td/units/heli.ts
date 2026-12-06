import { t, type Unit } from './kit.ts';

export const unit: Unit = {
  paths: [
    { name: 'Gunship', tiers: [
      t('Door Gunner', 500, 'Fires 30% faster.', { rate: 1.3 }),
      t('Rocket Pods', 1100, 'Small rockets: explosions around the target.', { splash: 0.04, blast: true }),
      t('Attack Chopper', 3800, 'A gunship: +2 damage, ×1.5 fire rate.', { dmg: 2, rate: 1.5, evo: 0 }),
      t('Tank Killer', 9500, '+5 damage, bigger blasts, double damage to big zombies.', { dmg: 5, splash: 0.03, bossDmg: 2, evo: 0 }),
      t('Sky Reaper', 72000, '+14 damage, ×1.6 fire rate, triple damage to big ones.', { dmg: 14, rate: 1.6, bossDmg: 3, evo: 0 }),
    ] },
    { name: 'Pursuit', tiers: [
      t('Bigger Fuel Tank', 350, '+6% range.', { range: 0.06 }),
      t('Twin Guns', 800, '+2 pierce.', { targets: 2 }),
      t('Downdraft', 2600, 'The rotor wash shoves zombies back and slows them 20%.', { knock: 0.01, slow: 0.2 }),
      t('Razor Rotors', 7000, '+3 damage, +4 pierce.', { dmg: 3, targets: 4 }),
      t('Night Stalker', 52000, '+10 damage, 25% crits that hit ×4, kills 5% of what it hits outright.', { dmg: 10, crit: 0.25, critx: 2, execute: 0.05 }),
    ] },
    { name: 'Support', tiers: [
      t('Searchlight', 400, 'Sees stealth zombies.', { detect: true }),
      t('Supply Drop', 900, 'Drops a crate worth $40 at the end of every wave.', { income: 40 }),
      t('Command Chopper', 3000, 'A big twin-rotor: soldiers in range of its pad fire 20% faster with +8% range.', { aura: { rate: 1.2, range: 0.08, detect: true }, evo: 1 }),
      t('Air Lift', 9500, 'A supply crate every wave: $1,510 more ($1,550); soldiers in range of its pad do +1 damage.', { income: 1510, aura: { dmg: 1 }, evo: 1 }),
      t('Sky Fortress', 30000, 'A bigger crate: $2,950 more a wave ($4,500); they fire 40% faster and do +2 damage.', { income: 2950, aura: { rate: 1.4, dmg: 2 }, evo: 1 }),
    ] }],
};
