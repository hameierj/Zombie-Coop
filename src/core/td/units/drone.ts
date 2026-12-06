import { t, type Unit } from './kit.ts';

// Drone Op (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): flies a drone that hits anything in a wide area.
// The drone changes at tiers 3 and 5. Kamikaze = missiles and blasts (a Strike Drone at 3, a Carrier Wing mother drone
// at 5); Laser = fire rate (a Gunship Drone at 3, the heavy Apache Prime at 5); Recon = marks, stealth sight (from the
// Spotter Drone at 3) and EMP (three scout drones at 5).
export const unit: Unit = {
  paths: [
    { name: 'Kamikaze', tiers: [
      t('Missiles', 500, 'Fires small explosive missiles that blast the zombies around the target.', { splash: 0.04, blast: true }),
      t('Hellfire', 1200, 'Hellfire missiles: +2 damage, 50% more to big zombies.', { dmg: 2, bossDmg: 1.5 }),
      t('Strike Drone', 3600, 'A strike drone: +2 damage, bigger blasts, and a bomb on a spot you pick every 5 s (10 hits).', { dmg: 2, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.09, dmg: 10, aimed: true } }),
      t('Bunker Buster', 8000, '+4 damage, bigger blasts. The bombing run hits for 25.', { dmg: 4, splash: 0.03, evo: 0, zone: { kind: 'bomb', name: 'Bombing run', every: 5, dur: 0, r: 0.1, dmg: 25, aimed: true } }),
      t('Carrier Wing', 60000, 'A mother drone launching small ones: +8 damage, triple damage to big zombies, a 70-hit bombing run every 4 s.', { dmg: 8, bossDmg: 3, evo: 0, zone: { kind: 'bomb', name: 'Carpet bombing', every: 4, dur: 0, r: 0.12, dmg: 70, aimed: true } }),
    ] },
    { name: 'Laser', tiers: [
      t('Faster Rotors', 350, 'Fires 30% faster.', { rate: 1.3 }),
      t('Twin Guns', 700, 'Two guns: fires 25% faster, +1 pierce.', { rate: 1.25, targets: 1 }),
      t('Gunship Drone', 2400, 'A gunship drone: fires 80% faster, +1 damage.', { rate: 1.8, dmg: 1, evo: 1 }),
      t('Razor Rotors', 5500, 'Fires 40% faster, +3 pierce.', { rate: 1.4, targets: 3, evo: 1 }),
      t('Apache Prime', 56000, 'A heavy gunship drone: fires twice as fast, +4 damage, double damage to big zombies.', { dmg: 4, rate: 2, bossDmg: 2, evo: 1 }),
    ] },
    { name: 'Recon', tiers: [
      t('Thermal Camera', 300, 'Zombies it hits take 10% more damage from everyone.', { mark: 0.1 }),
      t('Long Range', 600, '+15% range.', { range: 0.15 }),
      t('Spotter Drone', 2000, 'A spotter drone: it and soldiers in its range see stealth zombies and get +5% range.', { detect: true, aura: { detect: true, range: 0.05 } }),
      t('EMP', 6000, 'Stuns 20% of the zombies it hits; they take 15% more damage.', { stun: 0.2, mark: 0.15 }),
      t('Recon Network', 36000, 'Three scout drones: zombies take 25% more damage, and soldiers in its range fire 25% faster.', { mark: 0.25, aura: { rate: 1.25 } }),
    ] },
  ],
  ults: [
    { name: 'Swarm Lord', line: 'A ground-station case and a sky full of drones. A swarm of 12 kamikaze drones every 4 seconds, and every blast hits far harder.',
      mods: { dmgMul: 2.2, splash: 0.03, bossDmg: 3.5, burst: { every: 4, shots: 12 } } },
    { name: 'Apache Prime', line: 'Pilot helmet and a heavy gunship with twin lasers that never stop: fires much faster and harder.',
      mods: { rate: 1.8, dmgMul: 1.6, targets: 3, crit: 0.1 } },
    { name: 'Recon Network', line: 'A folding antenna mast and scout drones over the whole map. Zombies take 50% more from everyone, and soldiers in its range fire faster.',
      mods: { dmgMul: 1.6, range: 0.2, mark: 0.5, detect: true, aura: { rate: 1.35, dmgx: 1.15, detect: true } } },
  ],
  know: { chains: ['Kamikaze', 'Laser', 'Recon'], perks: [
    [['💥', 'Bigger Payload', { dmg: 1 }], ['🎆', 'Wide Blast', { splash: 0.03 }], ['🧱', 'Bunker Charge', { bossDmg: 1.5 }]],
    [['⚙️', 'Overclock', { rate: 1.1 }], ['🔗', 'Twin Feed', { rate: 1.12 }], ['🔆', 'Hot Lens', { crit: 0.08 }]],
    [['📡', 'Long Antenna', { range: 0.05 }], ['📶', 'Signal Boost', { mark: 0.1 }], ['📵', 'Jammer', { pzone: { kind: 'shock', name: 'a jamming pulse', every: 8, dur: 1.5, r: 0.06, dps: 1, stun: 0.4 } }]],
  ] },
};
