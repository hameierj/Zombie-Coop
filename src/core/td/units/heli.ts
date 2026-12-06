import { t, type Unit } from './kit.ts';

// Helicopter (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): you place its pad; the helicopter flies
// anywhere, chasing what its targeting picks. The airframe changes at tier 3 (the scene: Gunship 3 an attack chopper,
// Support 3 a twin-rotor). Gunship = rockets and damage (Sky Reaper at 5); Pursuit = speed and chasing (the stealth
// Night Stalker at 5); Support = supply crates and a boost round its pad (the Sky Fortress transport at 5).
export const unit: Unit = {
  paths: [
    { name: 'Gunship', tiers: [
      t('Door Gunner', 500, 'A gunner in the door: fires 30% faster.', { rate: 1.3 }),
      t('Rocket Pods', 1100, 'Small rockets: explosions around the target.', { splash: 0.04, blast: true }),
      t('Attack Chopper', 3800, 'An attack chopper: +2 damage, ×1.5 fire rate.', { dmg: 2, rate: 1.5, evo: 0 }),
      t('Tank Killer', 9500, '+5 damage, bigger blasts, double damage to big zombies.', { dmg: 5, splash: 0.03, bossDmg: 2, evo: 0 }),
      t('Sky Reaper', 72000, 'A heavy attack helicopter: +14 damage, ×1.6 fire rate, triple damage to big ones.', { dmg: 14, rate: 1.6, bossDmg: 3, evo: 0 }),
    ] },
    { name: 'Pursuit', tiers: [
      t('Bigger Fuel Tank', 350, '+6% range.', { range: 0.06 }),
      t('Twin Guns', 800, '+2 pierce.', { targets: 2 }),
      t('Downdraft', 2600, 'The rotor wash blows zombies back and slows them 20%.', { knock: 0.01, slow: 0.2 }),
      t('Razor Rotors', 7000, '+3 damage, +4 pierce.', { dmg: 3, targets: 4 }),
      t('Night Stalker', 52000, 'A stealth helicopter: +10 damage, 25% crits that hit ×4, kills 5% of what it hits outright.', { dmg: 10, crit: 0.25, critx: 2, execute: 0.05 }),
    ] },
    { name: 'Support', tiers: [
      t('Searchlight', 400, 'Sees stealth zombies.', { detect: true }),
      t('Supply Drop', 900, 'Drops a crate worth $40 at the end of every wave.', { income: 40 }),
      t('Command Chopper', 3000, 'A big twin-rotor: soldiers in range of its pad fire 20% faster with +8% range.', { aura: { rate: 1.2, range: 0.08, detect: true }, evo: 1 }),
      t('Air Lift', 9500, 'A supply crate every wave: $1,510 more ($1,550); soldiers in range of its pad do +1 damage.', { income: 1510, aura: { dmg: 1 }, evo: 1 }),
      t('Sky Fortress', 30000, 'A twin-rotor transport: $2,950 more a wave ($4,500); soldiers in range fire 40% faster and do +2 damage.', { income: 2950, aura: { rate: 1.4, dmg: 2 }, evo: 1 }),
    ] },
  ],
  ults: [
    { name: 'Sky Dreadnought', line: 'A black heavy gunship bristling with pods. Every 4 seconds it lets off a 12-rocket salvo, and every shot hits far harder.',
      mods: { dmgMul: 2.5, splash: 0.04, blast: true, burst: { every: 4, shots: 12 } } },
    { name: 'Night Stalker', line: 'A matte-black stealth helicopter that hunts the strongest: four times the damage to big zombies and bosses, more crits, sees stealth.',
      mods: { dmgMul: 2, range: 0.08, crit: 0.15, execute: 0.1, bossDmg: 4, detect: true } },
    { name: 'Sky Fortress', line: 'An armoured heavy transport. Bigger crates, $3,000 more a wave, and soldiers in range of its pad fire 60% faster and do 20% more damage.',
      mods: { income: 3000, dmgMul: 1.6, aura: { rate: 1.6, dmg: 3, dmgx: 1.2, range: 0.08, detect: true } } },
  ],
  know: { chains: ['Gunship', 'Pursuit', 'Support'], perks: [
    [['🚀', 'Bigger Rockets', { dmg: 1 }], ['💥', 'Wide Salvo', { splash: 0.02 }], ['🔩', 'Hard Point', { bossDmg: 1.5 }]],
    [['🔥', 'Afterburner', { range: 0.05 }], ['🔫', 'Twin Feed', { rate: 1.1 }], ['🌪️', 'Rotor Wash', { knock: 0.008 }]],
    [['📦', 'Spare Crate', { income: 40 }], ['🔦', 'Bright Lamp', { range: 0.08 }], ['⏱️', 'Quick Turnaround', { rate: 1.08 }]],
  ] },
};
