// Tower defense balance: a bot buys the best "damage per dollar" between waves (new soldiers or upgrades, following the
// one-path-to-5 rule) and fights each wave with a throughput model. Prints where it ends on each difficulty.
// Run: npx tsx tools/td-sim.ts [difficulty] [VERBOSE=1]
import type { ClassId } from '../src/core/model.ts';
import { DIFFS, START_CASH, SOLDIERS, soldierDef, waveBonus, ztype, type DiffId } from '../src/core/td/data.ts';
import { baseStats, canUpgrade, dps, price, spawnStats, upgradeCost, waveDef, type Stats, type Tiers } from '../src/core/td/rules.ts';

const SLOTS = 100;
/** How many zombies a shot can realistically reach at once. */
function score(s: Stats) {
  const crowd = 1 + 0.55 * (Math.min(s.targets, 6) - 1) + s.splash * 18;
  const up = 0.55 + 0.45 * s.range;
  const ctrl = 1 + s.slow * 0.6 + s.stun * 0.8 + s.knock * 8;
  const aura = s.aura ? ((s.aura.rate - 1) + s.aura.dmg / 4 + s.aura.range) * 2.5 : 0;
  return (dps(s) * (1 + s.mark * 0.5) * (1 + s.execute * 3) * crowd * up + s.burn * Math.min(s.targets, 4) * 0.6) * ctrl * (1 + aura);
}

export function run(diffId: DiffId, verbose = false, maxWave = 200) {
  const diff = DIFFS.find((d) => d.id === diffId)!;
  let cash = START_CASH, lives = diff.lives;
  const units: { cls: ClassId; tiers: Tiers; main: number; spent: number }[] = [];
  const log: string[] = [];
  const playable = SOLDIERS.filter((s) => !s.soon);
  let n = 0;
  const shop = () => {
    for (let guard = 0; guard < 200; guard++) {
      let best: { v: number; go: () => void; cost: number } | null = null;
      if (units.length < SLOTS) for (const d of playable) {
        const c = price(d.cost, diff), v = score(baseStats(d.cls, [0, 0, 0])) / c;
        if (c <= cash && (!best || v > best.v)) best = { v, cost: c, go: () => units.push({ cls: d.cls, tiers: [0, 0, 0], main: units.length % 3, spent: c }) };
      }
      for (const u of units) for (let p = 0; p < 3; p++) {
        // each bot soldier commits to its main path, plus up to tier 2 in the next one
        if (p !== u.main && (p !== (u.main + 1) % 3 || u.tiers[p] >= 2)) continue;
        if (!canUpgrade(u.tiers, p).ok) continue;
        const c = upgradeCost(u.cls, p, u.tiers[p], diff);
        if (c > cash) continue;
        const nt = [...u.tiers] as Tiers; nt[p]++;
        const v = (score(baseStats(u.cls, nt)) - score(baseStats(u.cls, u.tiers))) / c;
        if (!best || v > best.v) best = { v, cost: c, go: () => { u.tiers = nt; u.spent += c; } };
      }
      if (!best) return;
      cash -= best.cost; best.go();
    }
  };
  while (lives > 0 && n < maxWave) {
    n++;
    shop();
    const w = waveDef(n, diff);
    let work = 0, livesAt = 0, pay = 0;
    // every hit is a level knocked off and pays $1; a zombie that gets through costs every hit it had left
    for (const s of w.spawns) { const st = spawnStats(s, w.hpMult); work += st.total; livesAt += ztype(s.type).big ? Math.min(st.total, Math.ceil(diff.lives * 0.8)) : st.total; pay += st.total * Number(process.env.CX ?? 1); }
    const power = units.reduce((a, u) => a + score(baseStats(u.cls, u.tiers)), 0);
    const time = w.duration + Number(process.env.TB ?? 4);   // soldiers must keep up with the arrivals: only a few seconds of slack
    const leak = Math.max(0, Math.min(1, 1 - (power * time) / work));
    lives -= Math.round(leak * livesAt);
    cash += Math.round(pay * (1 - leak));
    let bossNote = '';
    if (w.boss) {
      const bossTime = 16 / 0.35;
      const ok = power * bossTime * 0.8 >= w.boss.hp;
      if (!ok) lives -= Math.ceil(diff.lives * 0.8);
      bossNote = ok ? ' boss ✓' : ' BOSS LEAKED';
      cash += Math.round(w.boss.hp / 4);
    }
    if (lives <= 0) { log.push(`wave ${n}: lost (leak ${(leak * 100).toFixed(0)}%${bossNote})`); break; }
    cash += waveBonus(n);
    if (verbose || n % 10 === 0) log.push(`wave ${String(n).padStart(3)}  zombies ${String(w.spawns.length).padStart(3)}  hp ${Math.round(work).toString().padStart(7)}  power ${power.toFixed(0).padStart(6)}  leak ${(leak * 100).toFixed(0).padStart(3)}%  lives ${lives}${bossNote}  cash ${cash}  ${units.map((u) => `${u.cls[0]}${u.tiers.join('')}`).join(' ')}`);
  }
  return { wave: n, lives, log, won: n > diff.waves || (lives > 0 && n >= diff.waves) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = (process.argv[2] as DiffId) ?? null;
  for (const d of DIFFS.filter((x) => (want ? x.id === want : x.ready))) {
    const r = run(d.id, !!process.env.VERBOSE);
    console.log(`\n=== ${d.name} (final wave ${d.waves}) ===\n${r.log.join('\n')}\n→ ${r.wave > d.waves ? `won, then fell on wave ${r.wave}` : `fell on wave ${r.wave}`}`);
  }
  void soldierDef;
}
