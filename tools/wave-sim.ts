// Plays wave survival with a greedy bot: each wave it fights (odds from waves.ts), takes the base damage of whatever
// gets through, banks the wave's DNA, then buys the cheapest thing in every colour. Prints where the run ends.
// Run: npx tsx tools/wave-sim.ts [seed]   (VERBOSE=1 for every wave)
import * as M from '../src/core/model.ts';
import * as W from '../src/core/waves.ts';
import { TREE, treeFx, REGIONS } from '../src/core/tree.ts';

const SEED = Number(process.argv[2] ?? 1);
function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function run(seed = SEED, verbose = !!process.env.VERBOSE) {
  const rng = mulberry32(seed);
  const strains = Object.fromEntries(M.ZOMBIE_IDS.map((s) => [s, { unlocked: s === 'shambler', tier: 1, maxTier: 1, spawn: 0 }])) as M.Strains;
  const units = Object.fromEntries(M.CLASSES.map((c) => [c.id, { cls: c.id, count: c.id === 'pistol' ? 1 : 0, nodes: {}, gun: c.id === 'pistol' ? 1 : null, attach: null, charm: null }])) as Record<M.ClassId, M.Unit>;
  const s = { dna: Object.fromEntries(M.STRAIN_IDS.map((x) => [x, -Infinity])) as Record<M.StrainId, number>, hordes: 0, nextUid: 2, guns: [{ uid: 1, cls: 'pistol', rarity: 'common', ilvl: 1 }] as M.Gun[], gear: [] as M.Gear[], alloc: [] as string[], hp: W.BASE_HP, t: 0 };
  const fx = () => treeFx(s.alloc);
  const owned = () => Object.values(units).filter((u) => u.count > 0);
  const squad = (): M.SquadEntry[] => owned().map((u) => ({ u, gun: s.guns.find((g) => g.uid === u.gun), attach: s.gear.find((g) => g.uid === u.attach) as M.Attachment | undefined, charm: s.gear.find((g) => g.uid === u.charm) as M.Charm | undefined }));
  const pay = (col: M.StrainId, ln: number) => { if (s.dna[col] + 1e-9 < ln) return false; s.dna[col] = M.logSub(s.dna[col], ln); return true; };
  const best = () => M.bestTier(strains);
  const payColour = (z: M.ZombieId): M.StrainId => (strains[M.familyOf(z)].unlocked ? M.familyOf(z) : 'shambler');
  function setTier(n: number) {
    const T = W.waveTier(n);
    for (const c of M.COLOURS) if (strains[c].unlocked) { const d = M.hordeDial(c, T); strains[c].tier = strains[c].maxTier = Math.max(strains[c].maxTier, d); }
    equip();
  }
  function equip() {
    const fl = M.gunFloor(strains);
    for (const g of s.guns) if (g.ilvl < fl) g.ilvl = fl;
    for (const u of Object.values(units)) { const g = s.guns.filter((x) => x.cls === u.cls).sort((a, b) => M.lnGunPower(b) - M.lnGunPower(a))[0]; if (g) u.gun = g.uid; }
    const byPow = owned().sort((a, b) => M.classById(b.cls).dps - M.classById(a.cls).dps);
    const atts = s.gear.filter((g) => g.kind === 'attach' && g.stat === 'dmg').sort((a, b) => b.value - a.value);
    const chs = s.gear.filter((g) => g.kind === 'charm' && g.bane === null).sort((a, b) => b.value - a.value);
    for (const u of byPow) { u.attach = M.nlv(u, 'attach') ? atts.shift()?.uid ?? null : null; u.charm = M.nlv(u, 'charm') ? chs.shift()?.uid ?? null : null; }
  }
  function drop(minR = 0, cls: M.ClassId | null = null, bonus = 0) {
    if (!cls && rng() < 0.4) { s.gear.push(M.rollGear(rng, s.nextUid++, minR)); equip(); return; }
    const os = owned();
    const c = cls ?? os[Math.floor(rng() * os.length)].cls;
    s.guns.push({ uid: s.nextUid++, cls: c, rarity: M.rollRarity(rng, minR), ilvl: best() + bonus });
    equip();
  }
  function shop() {
    for (let guard = 0; guard < 400; guard++) {
      const f = fx();
      const opts: { col: M.StrainId; ln: number; go: () => void }[] = [];
      for (const u of Object.values(units)) {
        const c = M.classById(u.cls);
        if (c.horde <= s.hordes && u.count < M.unitCap(best())) opts.push({ col: c.primary, ln: M.lnHireCost(u.cls, u.count, f), go: () => { if (!u.count && !u.gun) drop(0, u.cls); u.count++; } });
        if (!u.count) continue;
        for (const n of M.UNIT_NODES) {
          const lv = M.nlv(u, n.id);
          if (M.unitNodeMaxed(n, lv) || (n.requires && !M.nlv(u, n.requires))) continue;
          opts.push({ col: M.nodeColour(u.cls, n), ln: M.lnUnitNodeCost(u.cls, n, lv, f), go: () => { u.nodes[n.id] = lv + 1; equip(); } });
        }
      }
      const fr = TREE.filter((n) => n.id !== 'start' && !s.alloc.includes(n.id) && REGIONS[n.region].horde <= s.hordes && n.links.some((l) => l === 'start' || s.alloc.includes(l)));
      for (const n of fr) opts.push({ col: REGIONS[n.region].dna, ln: M.lnTreeCost(s.alloc.filter((a) => TREE.find((t) => t.id === a)?.region === n.region).length, REGIONS[n.region]), go: () => { s.alloc.push(n.id); } });
      let bought = false;
      for (const col of M.STRAIN_IDS) {
        const o = opts.filter((x) => x.col === col && strains[x.col].unlocked).sort((a, b) => a.ln - b.ln)[0];
        if (o && pay(col, o.ln)) { o.go(); bought = true; }
      }
      if (!bought) return;
    }
  }
  const log: string[] = [];
  let n = 0;
  while (s.hp > 0 && n < 400) {
    n++;
    setTier(n);
    const spec = W.waveSpec(n, s.hordes);
    const odds = W.waveOdds(squad(), fx(), spec);
    // whatever the squad can't get through in time reaches the base
    const leak = Math.max(0, Math.min(1, 1 - odds));
    const dmg = leak * spec.count * W.LEAK_DMG[0] * M.HORDE_KINDS[spec.kind].hp * M.varietyAvg(spec.tier) + (spec.horde && odds < 0.85 ? W.BOSS_LEAK : 0);
    s.hp -= dmg;
    const income = W.waveDna(spec, fx(), payColour);
    for (const c of M.COLOURS) if (Number.isFinite(income[c])) s.dna[c] = M.logAdd(s.dna[c], income[c] + Math.log((1 - leak) * 1.25 * Number(process.env.DNAX ?? 1)));
    if (rng() < spec.count * (1 - leak) * M.CONFIG.dropChance * 3) drop();
    s.t += spec.count / spec.perSec + 12 + 4;
    if (s.hp <= 0) { log.push(`wave ${n}: base falls (odds ${odds.toFixed(2)})`); break; }
    if (spec.horde && odds >= 0.85) {
      s.hordes++; s.hp = W.BASE_HP;
      for (const [id, k] of Object.entries(M.COLOUR_HORDE)) if (k === s.hordes) { strains[id as M.ZombieId].unlocked = true; }
      const h = M.hordeDef(s.hordes);
      if (h.cls) drop(2, h.cls, 2); else drop(3);
    } else if (!spec.horde) s.hp = Math.min(W.BASE_HP, s.hp + W.REPAIR_PER_WAVE);
    shop();
    if (verbose || W.isBossWave(n) || n % 5 === 0) log.push(`wave ${String(n).padStart(3)} T${String(spec.tier).padStart(3)} ${spec.kind.padEnd(9)} ×${String(spec.count).padStart(3)}  odds ${odds.toFixed(2).padStart(6)}  hp ${s.hp.toFixed(0).padStart(3)}  ${(s.t / 60).toFixed(1)}m  ${owned().map((u) => `${u.cls}${u.count}:${M.nlv(u, 'dmg')}`).join(' ')}`);
  }
  return { wave: n, min: s.t / 60, hordes: s.hordes, log };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = run();
  console.log(r.log.join('\n'));
  console.log(`\nreached wave ${r.wave} in ${r.min.toFixed(0)} min, ${r.hordes} bosses beaten`);
  const ends = [1, 2, 3, 4, 5, 6, 7, 8].map((sd) => run(sd, false));
  console.log('seeds 1-8 end at waves: ' + ends.map((e) => `${e.wave} (${e.min.toFixed(0)}m)`).join(', '));
}
