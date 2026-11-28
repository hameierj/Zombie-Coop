# Zombie Co-op: Tower Defense Design (draft for review)

The wave game becomes a controlled, path-upgrade tower defense: cheap soldiers with flat-priced upgrades, three
upgrade paths per soldier ending in ultimates, street gadgets, heroes, difficulty modes and special modes, then
co-op on a shared rooftop. There's no map selection: there's one street, and its look changes with the boss you face.

Owner decisions so far (2026-11-28):
- **Placement:** soldiers snap into **slots on the rooftop**; gadgets go on the street. The rooftop gets **wider**, and
  in co-op it's **split into sections, one per player**: you can only build in your own section.
- **Upgrades:** **three paths per soldier, mix two.** One path can go all the way to tier 5 (the ultimate), a
  second up to tier 2, and the third stays closed.
- **Money:** **one cash currency** ($) with flat prices. The five DNA colours, the passive tree, gear drops,
  zombie dials and prestige go away.
- **Progression:** **XP unlocks over time**: runs earn XP, and account levels unlock soldiers, heroes, gadgets
  and harder modes. Medals record what you've beaten.

Everything else below is a proposal. Numbers are starting points for the balance sim.

---

## 1. A run

1. Choose a **difficulty** and a **mode** (section 6), and pick your **hero** (section 5).
2. You start with cash (e.g. $650 on Medium) and an empty rooftop.
3. Between waves, tap a free rooftop slot to **buy a soldier**, tap a soldier to **upgrade, set targeting or
   sell**, and place **gadgets** on the street from the second tab.
4. Press **Start wave**. You can also send the next wave early, and a **⏩ 2×** button speeds the game up.
5. Each kill pays cash. Clearing a wave pays a bonus ($100 + the wave number).
6. Zombies that reach the barricade cost **lives**: 1 for a normal zombie, more for big ones, and a boss costs
   most of them. At 0 lives the run is lost.
7. Reaching the **final wave** of the difficulty wins a medal. Then you can keep going in **Endless** until you
   fall, which is what the leaderboard ranks.

Lives (replacing base HP): Easy 200, Medium 150, Hard 100, Harder 75, Hardest 50, Insane 1.

## 2. Zombies: set health, steady climb

Every zombie type has **fixed HP, speed and payout**. Waves bring more of them, tougher types and bigger mixes,
and HP climbs gently from wave 40 on. This keeps the numbers small and readable (a pistol shot does 2–3 damage,
not "4.2e17").

| Type | HP (wave 1–40) | Speed | Cash | Arrives | Notes |
|---|---|---|---|---|---|
| Shambler | 6 | 1.0 | $1 | wave 1 | |
| Crawler | 4 | 0.7 | $1 | 3 | low and small: shotguns hit fewer of them |
| Runner | 5 | 1.8 | $2 | 5 | |
| Office Zombie | 14 | 1.0 | $2 | 8 | |
| Brute | 40 | 0.7 | $5 | 12 | knocks down barbed wire and junk piles faster |
| Spitter | 20 | 1.0 | $4 | 18 | spits on the barricade from mid-road (costs lives without arriving) |
| Bloater | 90 | 0.55 | $8 | 25 | bursts into 4 crawlers when killed |
| Armoured (special) | ×3 | 0.8 | ×3 | 15 | only armour-piercing damage gets through fully |
| Screamer / Medic / Exploder | ×2 | | ×2 | 20+ | same abilities as today |
| Feral / Alpha | ×2.5 / ×6 | | | 30 / 50 | |
| Later forms (Juggernaut, Abomination, …) | 200–2,000 | | | 45+ | the families' later forms become late-game types |

- **HP climb:** ×1 up to wave 40, then +3% a wave to wave 80, then +6% a wave (freeplay ramps fast, so every
  run ends).
- **Bosses every 10 waves**, using the six existing boss kinds and battlegrounds. Fixed HP: e.g. wave 10
  1,200; 20 4,000; 30 12,000; 40 30,000; ×2.2 per boss after that. A boss reaching the barricade costs most of
  your lives. Its mechanics stay (Leaper jumps, Juggernaut's armour bar, Brood Mother spawns, …).
- Wave lists are **designed by hand** for waves 1–40 (named groups, spacing, twists such as stampede, fog,
  armoured column and field hospital), then generated.

## 3. Soldiers: three paths, mix two

All 12 existing soldier types stay, with their art. Each is cheap to place (Pistoleer $200, Sniper $350,
Tesla $900, …). Each has **three paths of 5 tiers** at **flat prices** (tier 1 ≈ $100–250, tier 5 ≈ $15,000–
60,000). Rule: one path to tier 5, one other path to tier 2.

The 24 ultimate weapons that already exist (Akimbo, Hand Cannon, Minigun, Gauss Cannon, …) become the
**tier-5 ultimates of paths 1 and 2**, so their art and effects carry over. Path 3 is new: a utility or support
path. Example: the Pistoleer.

| Tier | Path 1: Rapid | Path 2: Heavy | Path 3: Tactical |
|---|---|---|---|
| 1 | Hair Trigger (+25% fire rate) | Hollow Points (+2 damage) | Laser Sight (+range, +crit) |
| 2 | Extended Mags (+fire rate) | Revolver (slow, pierces 1) | Armour-Piercing Rounds (hits armoured fully) |
| 3 | **Akimbo** (two semi-auto pistols) | **.357 Magnum** (big hits, small knockback) | Spotter (nearby soldiers +10% range) |
| 4 | Machine Pistols (dual full-auto) | **Desert Hawk .50** (huge single shots, pierces 3) | Marked Target (marked zombies take +25% damage) |
| 5 | **Twin Auto Storm** (dual automatic machine pistols, bullet hose) | **Hand Cannon** (one shot, one hole through a line) | **Quickdraw Legend** (ability: every soldier fires double speed for 8 s) |

The other 11 soldiers get the same treatment (full tables written during the build). Path themes:

| Soldier | Path 1 | Path 2 | Path 3 |
|---|---|---|---|
| Hunter | Blast Bolts (explosive) | Repeater (rapid pierce) | Trapper (snares, slows) |
| Shotgunner | Dragon's Breath (fire) | Full Auto | Breacher (big knockback, stun) |
| Rifleman | Battle Rifle (pierce) | Cryo Rounds (freeze) | Squad Leader (buffs nearby) |
| Sniper | Anti-Materiel (heavy, armour) | Designated Marksman (rapid) | Overwatch (reveals fog, crits, boss damage) |
| Pyro | Napalm Cannon (lobbed AOE) | Plasma Torch (wide) | Firestarter (ignites oil slicks, burning ground) |
| Grenadier | Thumper (big blasts) | Auto Launcher (rapid) | Sticky / cluster mines |
| Machine Gunner | Minigun | Heavy MG (pierce, push) | Suppression (slows everything in range) |
| Drone Operator | Kamikaze Swarm | Laser Drones | Recon (reveals fog, +range for nearby soldiers) |
| Railgunner | Gauss Cannon | Pulse Rail | Overcharge (ability: a beam across the whole road) |
| Mortar Team | Heavy Artillery | Rocket Barrage | Gas Shells (poison clouds that linger) |
| Tesla Trooper | Storm Caller (chains) | Arc Lancer (stun) | Power Grid (links to nearby soldiers, shares a speed boost) |

Each soldier also gets **targeting**: First / Last / Strong / Close. **Sell** refunds 70% of everything spent.

## 4. The rooftop and the street

- **Rooftop slots:** the rooftop widens (about a third of the screen in portrait) and holds a grid of slots,
  e.g. 3 columns × 6 rows. A slot's column sets how far forward the soldier stands (the front column reaches a
  little further). In co-op the rows are **split into equal sections**, one per player, each tinted in that
  player's colour.
- **The street** has 5 lanes. Zombies walk their lane and change lanes to get around blockers.
- **Gadgets tab** (the second shop tab). Gadgets go on the street:
  - **Barbed Wire**: slows and damages; wears out after a number of zombies.
  - **Oil Slick**: slows; a Pyro or explosion **ignites** it into a fire strip.
  - **Junk Pile**: blocks a lane, so zombies funnel into the others. Brutes smash it.
  - **Watch Tower**: a placed platform with **2 soldier slots** further up the road (longer reach); upgradable
    to 3 slots.
  - **Landmine**: one big blast when stepped on.
  - **Floodlight**: reveals fog zombies; soldiers near it get +crit.
  - **Sandbag Wall**: the barricade takes the first leaks of each wave instead of your lives.
  - Gadgets are limited per wave or per section, so the street can't be paved over.

## 5. Heroes

One hero per player, placed in a special hero slot on your section of the rooftop. A hero levels **1 → 20 during
the run** from kills and waves, unlocking two active abilities (buttons with cooldowns) and passives.

- **Chad from Finance** (suit, desk, laptop): **doesn't shoot.**
  - Passive: pays **interest** on banked cash every wave, plus a bonus per kill near his desk.
  - Abilities: **Paperwork Avalanche** (drops stacks of files that stun zombies in an area) and **Depreciation**
    (zombies in range lose a percentage of their health and armour over time).
  - Level 20: **Hostile Takeover** (every zombie on screen pays double for 10 s).
- **Father Mercy** (priest): collects the **souls** of zombies that die near him. At level 3 you choose a path:
  - **Heaven:** souls heal lives and slow zombies with holy light; ability **Rapture** lifts the weakest
    zombies off the road.
  - **Hell:** souls fuel hellfire damage; ability **Damnation** opens a burning pit that drags zombies down.
- **General Kane** (military general): fires an **RPG** (area damage). His aura boosts nearby soldiers'
  damage. Abilities: **Rally** (fire-rate boost) and **Airstrike** (a carpet of explosions along a lane).
- **Ghost** (sniper hero): very long range and strong single target, built for bosses. Abilities: **Mark for
  Death** (one zombie takes triple damage) and **Overwatch** (8 s of auto-headshots).
- More later: a Mechanic (deploys auto-turrets), a Medic (restores lives), and **DJ Rot**, the zombie DJ from
  the record party, now on our side, whose **bass drop** stuns everything on screen.

## 6. Difficulties and modes

| Difficulty | Final wave | Lives | Prices | Zombie HP |
|---|---|---|---|---|
| Easy | 40 | 200 | ×0.85 | ×0.9 |
| Medium | 60 | 150 | ×1 | ×1 |
| Hard | 80 | 100 | ×1.08 | ×1.1 |
| Harder | 100 | 75 | ×1.15 | ×1.2 |
| Hardest | 120 | 50 | ×1.2 | ×1.35 |
| Insane | 120 | 1 | ×1.2 | ×1.35 |

Special modes (each its own medal), unlocked by beating the difficulty below:
- **Sidearms Only:** only the Pistoleer, Hunter, Shotgunner and Rifleman.
- **No Gadgets:** soldiers only.
- **Half Cash:** everything pays half.
- **Bunker Down:** a fixed cash pile at the start and no income at all.
- **Thick Skulls:** zombies have double HP.
- **Rush Hour:** waves overlap, with no breaks.
- **Last Stand:** 1 life.
- **Mutations:** remixed waves, more specials and Alphas.
- **Endless Night:** after the final wave, freeplay with rising HP. The leaderboard ranks it.

## 7. Progression (between runs)

- **XP** per run, from waves survived × the difficulty's multiplier. Account levels unlock the next soldier type,
  hero, gadget or mode. An unlocks screen shows what's next.
- **Medals** per difficulty and mode.
- **Per-soldier mastery** (later): using a soldier unlocks cosmetic skins.
- Auto-play options that unlock over time: **auto-start waves** (like War Drums) and **auto-upgrade** (keeps
  buying along the paths you set). These are earned with account levels.

## 8. Co-op (after single player is solid)

- 2–4 players. The rooftop is split into sections (one per player), with shared lives.
- Cash from every kill is **split equally** (earlier decision), so each player has their own wallet. **Gifting:**
  a one-time gift or a standing percentage.
- One hero per player.
- Gadgets: each player places them on the shared street, with a limit per player.
- Zombie HP scales with party size (e.g. ×1.6 for 2, ×2.2 for 3, ×2.8 for 4, tuned in play).
- The host's phone runs the game; others send their actions (place, upgrade, sell, ability) and get state
  snapshots a few times a second (Supabase Realtime).
- **Leaderboards per party size and difficulty:** fastest win, and the highest Endless Night wave.

## 9. What changes in the code

- **Removed from play:** DNA colours, the passive tree, gear and item drops, zombie dials, prestige, the combo's
  DNA multiplier (the combo stays as a fun counter) and the idle record parties. The idle code is deleted as each
  piece is replaced, so the code stays readable.
- **Kept:** the battlefield, art, effects, sound, the 12 soldier types and their 24 ultimate weapons, zombie types
  and bosses, the commander name and HQ cutscenes (rewritten), settings, save slots and problem reports.
- **New:**
  - `src/core/td/`: the rules (zombie types, wave lists, soldiers and paths, gadgets, heroes, modes, cash, lives),
    kept separate from rendering so the co-op host can run it.
  - A rooftop slot grid and street lanes in the scene.
  - A bottom drawer UI: the Soldiers / Gadgets shop and the selected soldier's three-path upgrade panel.
  - A main menu: Play (difficulty, mode, hero), Heroes, Unlocks, Ranks, Settings.

## 10. Build order

1. **Core:**
   - Cash, lives and fixed-HP waves to 40 with bosses at 10/20/30/40.
   - Rooftop slots (wider rooftop): place, upgrade, sell and target.
   - Three paths with full tables for the first 4 soldiers (Pistoleer, Hunter, Shotgunner, Rifleman).
   - Easy and Medium, 2× speed, win and lose screens, and the play menu.
   - The DNA, tree and gear UI removed.
2. **All 12 soldiers'** paths and their tier-5 art, waves to 120, and Hard through Insane.
3. **Gadgets** (lanes, wire, oil, junk, watch tower, mines, floodlight, sandbags).
4. **Heroes** (Chad, Father Mercy, General Kane, Ghost) with their art, then XP, unlocks, medals and the special
   modes.
5. **Co-op** (rooms, host-run game, rooftop sections, cash split and gifting).
6. **Leaderboards** (`coop_*` tables; I'll send the SQL).
