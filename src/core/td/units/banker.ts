import { t, type Unit } from './kit.ts';

// Banker (rework, owner 2026-12-06; doc "Unit Rework: Every Unit"): never attacks; pays you. What he holds changes at
// tiers 3 and 5. Savings = steady wave income (a small bank at 3, a marble Central Bank at 5); Interest = income from
// your cash (a briefcase of graphs at 3, a gold vault at 5); Loan Shark = bounties on every zombie in range (a henchman
// at 3, a gold briefcase at 5). Income numbers match a well-known tower defense's farms (owner 2026-12-01).
export const unit: Unit = {
  paths: [
    { name: 'Savings', tiers: [
      t('Piggy Bank', 500, '$40 more a wave ($120).', { income: 40 }),
      t('Savings Account', 600, '$40 more a wave ($160).', { income: 40 }),
      t('Branch Office', 3000, 'A small bank beside him: $160 more a wave ($320).', { income: 160, evo: 0 }),
      t('Investment Bank', 19000, '$1,180 more a wave ($1,500).', { income: 1180, evo: 0 }),
      t('Central Bank', 100000, 'A marble bank: $4,500 more a wave ($6,000).', { income: 4500, evo: 0 }),
    ] },
    { name: 'Interest', tiers: [
      t('Interest', 300, 'Pays 5% of your cash every wave (up to $50).', { interest: { pct: 0.05, cap: 50 } }),
      t('Compound Interest', 800, '$20 more a wave; 8% of your cash, up to $150.', { income: 20, interest: { pct: 0.08, cap: 150 } }),
      t('Hedge Fund', 3500, 'A briefcase of graphs: $130 more a wave ($230); 15% of your cash, up to $1,050.', { income: 130, interest: { pct: 0.15, cap: 1050 }, evo: 1 }),
      t('Offshore Accounts', 7500, '15% of your cash, up to $1,500.', { interest: { pct: 0.15, cap: 1500 }, evo: 1 }),
      t('Too Big to Fail', 100000, 'A gold vault: 15% of your cash, up to $6,000.', { interest: { pct: 0.15, cap: 6000 }, evo: 1 }),
    ] },
    { name: 'Loan Shark', tiers: [
      t('Protection Money', 250, 'Zombies in its range pay 10% more cash for every hit they take.', { bounty: 0.1 }),
      t('Bigger Territory', 200, '+8% range.', { range: 0.08 }),
      t('Debt Collector', 2700, 'A henchman beside him: $240 more a wave ($320); zombies pay 20% more.', { income: 240, bounty: 0.2 }),
      t('Hostile Audit', 15000, '$800 more a wave ($1,120); zombies pay 30% more and take 15% more damage from everyone.', { income: 800, bounty: 0.3, mark: 0.15 }),
      t('Golden Parachute', 60000, 'A gold briefcase: $2,880 more a wave ($4,000); zombies pay 50% more; +10% range.', { income: 2880, bounty: 0.5, range: 0.1 }),
    ] },
  ],
  ults: [
    { name: 'The Tycoon', line: 'Top hat, gold cane and a fat cigar. The bank pays out twice a wave: $6,000 more.',
      mods: { income: 6000 } },
    { name: 'Too Big to Fail', line: 'A gold-trimmed suit in front of the vault. The interest cap doubles: 15% of your cash, up to $12,000, plus $500 a wave.',
      mods: { interest: { pct: 0.15, cap: 12000 }, income: 500 } },
    { name: 'Golden Parachute', line: 'A white suit and two henchmen. Every zombie in its wider range pays 80% more cash and takes 20% more damage; $1,500 more a wave.',
      mods: { bounty: 0.8, mark: 0.2, range: 0.12, income: 1500 } },
  ],
  know: { chains: ['Savings', 'Interest', 'Loan Shark'], perks: [
    [['🪙', 'Thrift', { income: 20 }], ['🏦', 'Big Vault', { income: 40 }], ['💹', 'Dividend', { income: 20, bounty: 0.05 }]],
    [['📈', 'Better Rate', { income: 10, interest: { pct: 0.03, cap: 60 } }], ['📊', 'Higher Cap', { income: 15, interest: { pct: 0.04, cap: 150 } }], ['🔁', 'Reinvest', { income: 20, interest: { pct: 0.045, cap: 250 } }]],
    [['🕶️', 'Enforcers', { range: 0.06 }], ['⏰', 'Late Fees', { income: 10, bounty: 0.06 }], ['👊', 'Shakedown', { income: 20, bounty: 0.1 }]],
  ] },
};
