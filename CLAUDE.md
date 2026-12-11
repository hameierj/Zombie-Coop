# Zombie Co-op

An experimental fork of **Zombie Idle** (repo `hameierj/Zombie-Shooter`, live at
https://hameierj.github.io/Zombie-Shooter/). The goal here is a **live co-op version, structured around surviving
waves of zombies** instead of the idle stream. The original game must stay untouched; all experiments happen here.

This repo started as an exact copy of Zombie Idle (full history kept), so today it *is* the idle game with a few
safety changes (below). `docs/game-spec.md` describes everything the idle game does; read it before changing systems.

## Who it's for
- The owner plays on an **iPhone in Safari** (sometimes added to the home screen). Design phone-first, portrait,
  touch; test at 390×844. It must also work on desktop.
- They like: big humorous moments (the commander cutscenes, the DJ zombie record party), mandatory cutscenes whose
  text must finish typing before Next works, leaderboards and competition, auto-play options that unlock over time.
- They report bugs with the in-game **Settings → Help → Report a problem** text (device, build, game summary, log).

## Stack
- **Vite + TypeScript**, no framework. `npm run dev` / `npm run build` / `npx vite preview --port 4173`.
- **Phaser 3.90** draws the battlefield (`src/game/BattleScene.ts`); everything else is plain DOM (`src/ui/`).
- Economy in **log space** (DNA amounts are natural logs; `fmtLn` formats them). Model and balance numbers:
  `src/core/model.ts`; game state, saves, auto-buy, prestige: `src/core/state.ts`.
- Audio is WebAudio synth + a few music files (`src/audio/sfx.ts`, `src/assets/audio/`).
- Balance sim: `npx tsx tools/sim.ts` (prestige perks via `PERKS='{"dmg":30}'`).

## Map of the code
- `src/main.ts`: boot, Phaser setup, layout, clocks, adaptive graphics (Auto/High/Medium/Low), frame-error safety
  net, self-update check (reloads to a newer build when the tab comes back on screen).
- `src/game/BattleScene.ts`: the battle (zombies, units, shots, hordes, bosses, effects; `setFxLevel` 0–3 trims effects).
- `src/ui/ui.ts`: tabs, HUD, Settings, save slots, AUTO menu, clicks (delegated `data-action` attributes, `act()`).
- `src/ui/leader.ts`: Supabase leaderboard, records, commander naming + HQ cutscenes, problem reports.
- `src/ui/party.ts`: record celebration. `src/ui/evolve.ts`: evolution scenes. `src/ui/unlocks.ts`: reward cards and
  `overlayUp()` (anything that pauses the battle). `src/ui/tutorial.ts`: coach tips.
- `src/core/log.ts`: ring-buffer log + crash detection used by problem reports.

## Safety rules (important)
1. **Same website origin as the live game.** Both games live on `hameierj.github.io`, so they share browser storage.
   Every storage key in this repo uses the prefix **`zombie-coop-`** (the live game uses `zombie-idle-`), and the
   service-worker cache is `zombie-coop-v*` and only deletes its own caches. Keep it that way: never read or write
   a `zombie-idle-*` key, or you will corrupt the owner's real saves.
2. **Shared Supabase project.** `src/ui/leader.ts` still points at the live game's Supabase project (public
   publishable key only, never a secret key). `LIVE_SITE` is hard-coded to `false`, so this copy **never writes**
   scores or reports there; it only reads the live board. Do not turn writes back on against the live tables.
   For co-op, create new tables (e.g. `coop_*`) or a new Supabase project, with row-level security, and give the
   owner the SQL to run (they run SQL themselves in the Supabase SQL editor).
3. **Never create test rows on any real leaderboard** (the owner asked for this explicitly). Test and dev copies
   must not submit.
4. Commits/PRs: no AI model names in commit messages, PR text or code comments.

## Standing permission (owner, 2026-11-28)
The owner wants every finished change **committed, pushed and merged to `main` without asking** (open a PR from the
working branch, merge it, then check the deploy). `.claude/settings.json` allows `git add/commit/push` and creating and
merging pull requests.

## Deploying
- GitHub Actions (`.github/workflows/deploy.yml`) builds and publishes to GitHub Pages on every push to `main`.
  Expected URL: https://hameierj.github.io/Zombie-Coop/ (needs Settings → Pages → Source: **GitHub Actions** once).
- Check a deploy: `https://api.github.com/repos/hameierj/Zombie-Coop/actions/runs?per_page=1&head_sha=<sha>`.
- `vite.config` uses `base: './'`, so it works under any sub-path.

## Testing
- Build, then `npx vite preview --port 4173` and drive it with Playwright (Chromium is preinstalled; just
  `require('playwright')`).
- Debug handles on `window`: `zgame` (state: `zgame.s`, `zgame.emit(...)`, `zgame.setDna(colour, ln)`, `zgame.hire(cls)`)
  and `zscene` (the Phaser scene).
- On a fresh game the title screen needs a tap, and tutorial tips pause the battle: click `#coach >> text=Skip tutorial`
  whenever it appears, or the battle clock won't move.
- `localStorage` / `sessionStorage` setup goes in `page.addInitScript`.

## Co-op direction (starting point, not decided)
- Realtime: **Supabase Realtime** (channels with broadcast + presence) fits what's already here: a room code to join,
  presence for the player list, broadcast for actions.
- Simplest robust model: **host-authoritative**. The host's client runs the wave simulation and broadcasts a compact
  state snapshot (wave, zombies, HP, shared resources) a few times a second. Other players send their actions
  (build/upgrade/deploy/ability) to the host, and the host applies them. Clients interpolate for smooth movement.
  If the host leaves, migrate to the next player in presence order.
- Wave survival instead of the idle stream: discrete waves with a build/upgrade break between them, a shared base
  HP (game over when it falls), each player controlling their own unit types or a lane, and difficulty scaling with
  player count. Keep the idle game's art, units, zombies and bosses where they fit.
- Ask the owner before big design calls.

## Open items the owner parked (2026-12-05): remind them when a session wraps up or asks what's next
- **Unit-by-unit rethink:** go through every unit one at a time and rethink its art, upgrades and knowledge perks.
- **Beautiful maps:** make the maps much more visually beautiful (pilot built 2026-12-09: Hollow Hill Junction, see
  "New painted maps"; waiting on the owner's verdict before redoing the rest).

## Tower defense (current game; design in `docs/td-design.md`)
`TD = true` in `src/core/td/run.ts` turns the game into a path-upgrade tower defense. It replaces the wave-survival
mode below (which stays in the code, unreachable, as do the idle systems).
- **Rules** (no rendering, so a co-op host can run them):
  - `src/core/td/data.ts`: zombie types with set HP/cash/lives, difficulties, soldiers and their 3×5 upgrade paths.
  - `src/core/td/rules.ts`: stats from upgrades, the one-path-to-5/second-to-2 rule, prices, seeded wave lists,
    boss HP.
  - `src/core/td/run.ts`: the run (cash, lives, wave, placed soldiers). Saved under `zombie-coop-td-run`, with a
    profile (best wave, medals) under `zombie-coop-td-profile`.
- **Scene:** the `td*` methods in `BattleScene.ts` cover the wider rooftop with a 3×6 slot grid (tap → `td-slot`
  event), spawning from `waveDef`, firing with each soldier's own stats and targeting, armour, burn, slow, stun,
  marks, auras, cash on kill and lives on leak.
- **UI:** `src/ui/td.ts` (owner 2026-11-29, both orientations):
  - The HUD (cash, lives, wave), the difficulty menu, and the lost/won cards.
  - Painted front end (owner 2026-12-10, iterated for iPhone 15 / 16 Pro): `public/art/ui/street5-tall` / `street6-wide` are the
    barricade scene with ZOMBIE CO-OP painted into the sky (no separate logo on the title or hub; `logo.webp` stays for other
    uses), the Titan boss looming under it, the Army Ranger seen from behind firing down the street one-handed and shouting
    back, the Pistoleer curled up with his pistol dropped, the Farmer kneeling and forking a face-down zombie while chewing
    straw, and the shady Banker leaning on the sandbags handing more cash to a confused zombie holding a bill. The crowd up the street is our own zombie kinds (no cone; owner 2026-12-10), pasted in from an edit with masks (scratchpad `menu/v3/comp.py`) so the barricade stays untouched; every crowd zombie is drawn solid, no haze or fading (owner 2026-12-10). Mask edges must run across plain background, never through a zombie, or it looks half faded. Painted with the
    Gemini 3 Pro image model (scratchpad `menu/v3/gen*.py`), then zoomed out by outpainting so the phone UI sits on plain
    scenery: the wide one is 21:9 (fills a sideways iPhone), the tall one 9:16 with its left 8% trimmed; `i.t` is placed at
    `center 30%` so tall iPads keep the sky title. On short sideways screens TAP TO START is small and low (end of `styles.css`). The title is static, no slow zoom (owner 2026-12-10: animation comes later, in layers). Faces and single figures are fixed by a Gemini edit of a small crop round them, pasted back with a feathered ellipse (scratchpad `menu/v3/fixes.py`, `facecomp.py`); the Farmer and Banker faces must match their unit art (the Banker: heavy-lidded eyes glancing sideways, thick angled brows, a one-sided smug smirk; use `u/banker/base` as the reference). The wide scene's Ranger face and fist were sharpened the same way, with the tall scene's Ranger as the reference (owner 2026-12-11; scratchpad `menu/rf/`). A Gemini crop edit can leave a faint ghost copy of a figure (the ice zombie had two hoods) and a dark haze over the crowd’s legs: check feet and outlines at full size.
    `ic-<name>` button icons (keyed off magenta; scratchpad `menu/art.py`, `menu/cut.py`). The load-in is an inline
    `#splash` in `index.html` (dark from the first frame, the scene + a loading bar), removed in `main.ts` when the title
    shows; the title (`title.ts`) is the same scene with TAP TO START; the hub uses glossy blue
    tile buttons (`.hub-ic`, orange for Co-op) and a green PLAY bar (CSS block at the end of `styles.css`).
  - The hub is drawn from the first `tick()`, under the start screen too (owner 2026-12-01), so the idle game's
    single-lane battlefield never shows through the start screen or as it closes.
  - The dock (`dockHtml`): status + AUTO + speed, Start, a Soldiers / Heroes / Gadgets toggle (`tb-tabs`), and a grid
    of cards showing just a picture and a price (`tb-grid`).
  - Portrait: the dock is at the bottom, with the toggle down its left side.
  - Landscape (`#app.wide`): the dock is a bar on the right, with the toggle bottom-left and Start bottom-right.
  - The upgrade panel `#tdupg` (`panelTick`/`upFrame`; soldier, hero or gadget). In portrait it covers the dock. In
    landscape it floats over the map on the side away from the selection (`tdSideOf`).
  - `--dock-w` is set on `body` as well as `#app.wide`: `#tdupg` and `#tdabil` live outside `#app`, and without it
    `right: var(--dock-w)` is invalid and the panel falls back to the left edge.
  - While an ability is being aimed the panel is hidden and `#tdaimmsg` shows AIM YOUR … mid-map; picking a spot or
    tapping off the road (cancel) brings the panel back.
  - Panel layout (owner 2026-12-01, `upFrame` / `soldierPanel`): picture, name and stat chips (DPS, kills, XP); then
    targeting ◀ name ▶ and Sell on one line; then the boost chips; then a card per path (`.up-path`: path name, pips,
    the tier owned) whose button shows the next tier's picture, name, what it does (sentence + chips + DPS change) and
    its price. Upright phones stand the three paths side by side (no sentence: long press).
    Simpler panel (owner 2026-12-03): a big portrait (92px, 80 on short screens, 74 upright), and a maxed or closed path
    is one short line (`.up-path.mini`: name, pips, ★ Maxed / 🔒; the reason on a long press); buy buttons show the
    next tier's picture at up to 70px.
  - A long press on anything with `data-help` shows that text above it (`#tdtip`). A long press never buys.
  - A double tap on a soldier card (`doubleTap`) opens its upgrade tree (`showInfo`), and on a hero card, the hero's
    page. The tree has ◀ ▶ through the soldiers, a portrait card, and a 3 × 5 grid of round tier badges. Tapping a tier
    shows it in the big portrait (owner 2026-12-05: the wide layout is the standard on every screen; the bubble is gone):
    on the left on wide screens, on top in portrait, with its picture, what it does and ⭐ Unlock (`.tt-pdesc`); badges
    scale with the screen. A sixth column holds each path's Ultimate (`k` 5 in `infoTier`: its picture framed in the badge,
    `tt-ult-unlock`). The idle tabs, rail and AUTO
  menu are hidden by `body.td` CSS.
- **Step 2 (built):**
  - All 12 soldiers have full three-path tables. New effects: `execute` (instant kill, not bosses) and `bossDmg`.
  - All six difficulties are open. A difficulty's extra zombie health phases in over waves 1–40.
  - Mutants arrive at wave 90.
  - The greedy sim wins Easy/Medium/Hard and falls at 82/100 on Harder and 76/120 on Hardest.
- **Built so far (step 1):**
  - Pistoleer, Hunter, Shotgunner and Rifleman with full paths; the other 8 show "Soon".
  - Easy and Medium only.
  - A boss every 10 waves (six boss kinds in rotation, with battleground changes).
- **Maze map list:** (superseded by the 50-map set below.) (Rooftop Classic, the straight one-lane map, is no longer offered in the pickers: owner 2026-12-01;
  its code stays so old saves load.) 23 maps in `MAZES` (`maze.ts`), each with a tier (Beginner/Intermediate/Advanced/Expert: tabs in
  the map picker), a look (`LOOKS` in `mazeart.ts`: ground, road, props), a battle theme, 1–4 roads (`paths`; zombies
  take turns, `z.path`, sent in co-op snapshot flags bits 5–6) and no-build `blocks` (water, lava, rock, pillar…).
  Names and descriptions live in `MAPS` (`data.ts`). Original designs, only loosely inspired by other tower defense
  games' map ideas; balance-check new ones with the in-browser bot (the bot script lives in the session scratchpad).
- **Maze maps** (`src/core/td/maze.ts` rules, `src/game/mazeart.ts` drawing): every map except Rooftop Classic is a
  winding road on a portrait MW×MH map (turned sideways on a wide field: `mz` view in the scene). Zombies keep road
  position p / lane l (`roadPoint`, `along`, `nearest`); soldiers stand anywhere off the road, stored as slot
  `MAZE_SLOT + x×2000 + y` (`spotSlot`/`slotSpot`, `run.spotOk`); range is a circle (`RANGE_UNITS`), splash uses map
  distance (`DIST_UNITS`), auras `AURA_UNIT`. Zombies walk `MAZE_WALK` map units a second (`pK`; tuned with an in-browser bot so the mazes match Rooftop Classic on
  Medium, the Scrapyard harder); placing is drag-and-drop only (`tdGhost*` in the scene; owner 2026-11-29: a tap on a card or the map never places, a map tap on empty ground just closes the panel). A reload turns AUTO off, so a resumed game waits in the break. Speeds are 1×, 2×, 4×, 8× and 16× (the last two for testing). gadget sizes along
  the road scale with `pU`. Co-op build space is chosen in the lobby: a zone each (`zoneOf`, `zoneRects`) or shared
  (`run.s.space`). `run.s.layout` is 'maze' or 'roof' (Rooftop Classic and old saves); the Watch Tower is roof-only.
- **Spike traps stay out** (owner 2026-12-05): `trap` zones (Hunter, Engineer, the Nail Pouch perk) never time out; they
  last until their catches are used up, wave after wave, up to `TRAP_MAX` (28) per soldier, the oldest going first (a
  basic Bloons TD6 Spike Factory's peak: a pile every 1.75 s lasting 50 s). Mines keep 4. Cleared on a new game
  (`zoneGame`), not saved across a reload.
- **Gadgets** (`GADGETS` in `data.ts`, `placeGadget`/`sellGadget` in `run.ts`, `tdGadgets` in the scene): Barbed Wire,
  Landmine, Oil Slick (lit by burning zombies or a mine), Floodlight (+20% damage taken), Sandbag Wall (soaks 5 leaks a
  wave), Junk Pile (zombies steer round it; Brutes and bosses wear it down) and Watch Tower (2 soldier slots numbered
  `TOWER_SLOT + id×2 + k`; its soldiers cover the road around the tower, see `inReach` in the scene). Pick one in the
  Gadgets tab, then tap the road (`td-road` event with road position p and lane l).
- **Friends** (`src/core/td/friends.ts`, `showFriends` in `td.ts`): friend codes, requests and the list live in
  `coop_profiles`/`coop_friends`, created by `supabase/coop_friends.sql` (the owner runs it). No logins: player id +
  a random secret (`zombie-coop-secret`); the tables are locked and only `coop_*` functions that check the secret touch
  them. Online status and lobby invites use presence/broadcast on the `zombie-coop-online` channel. Test the SQL
  against a local Postgres (`/usr/lib/postgresql/16`), never by creating rows in the real project.
- **Heroes** (`src/core/td/heroes.ts`; `placeHero`/`useAbility`/`heroPath`/`heroSoul` in `run.ts`; `tdAbility` and
  `tdHeroTick` in the scene; `heroPanel`/`abilityBar`/`showHeroes` in `td.ts`): one per player (no level tag on the map, owner 2026-12-05: the level shows in its panel), a `Placed` with `hero`
  set. There is a hero for every kind of soldier except the Handyman (owner 2026-11-29; 20 in `HEROES`), drawn as that soldier.
  - Levels 1-20 from hero XP (every kill and wave cleared; `heroXpFor` is 24 x (lv-1)^2, slowed from 16). Every
    level gives something (`heroTrack`): steady growth (`per`), two abilities, and major upgrades at 5, 10, 15 and 20
    (`majors`, as `Mods`), each of which also moves the hero one step up its costume (`heroTiers`, `fit`).
  - Two abilities with cooldowns on the run clock (`run.s.clock`, wave seconds). The four originals have their own
    code in `tdAbility` (Kane: Rally, Airstrike; Chad: interest, Paperwork, Depreciation / Hostile Takeover; Ghost: Mark
    for Death, Overwatch; Father Mercy: souls, Heaven or Hell). Every other hero's are data (`Ability.fx`: frenzy,
    rally, nuke, stun, slow, shove, burn, zone, cash, boom, strike), carried out by the `default` branch.
  - Heroes that never attack (rate 0: Chad, Major Static, The Baroness) skip `tdFire`; hero income is paid with the
    soldiers' in `waveCleared`. Captain Hawk and Ace McCloud fly like the Helicopter and Plane.
- **Upgrade outfits** (owner 2026-11-29: every upgrade must change the unit's look, obviously, building up along a path):
  - `OUTFITS` in `art.ts`: per soldier, per path, five patches to its `HeroLook` (shirt colour, hats like cowboy / hard
    hat / mohawk / crown / officer / horned, coats, capes, armour, masks, packs, banners, a glow at tier 5). `outfit()`
    applies them tier by tier across the paths; `paintHero` draws any look. Tiers 1–2 add one piece, tier 3 re-dresses
    the soldier, tier 4 adds armour or a coat, tier 5 is the legend.
  - `gear.ts` caches the pictures (`gearBody`, `gearIcon`; debug handle `zgear`); the scene's `gearTex` swaps them in.
    Upgrade buttons and the tree page show the outfit a tier gives (`fitPic` in `td.ts`).
- **Signature moves** (owner 2026-11-29: specialised things per unit; `zone`/`burst`/`power`/`spin` in `Mods`):
  - `zone` (`ZoneDef`): something left on the road every few seconds. Aimed at a spot the player picks (panel 🎯 Aim,
    then tap the road; `Placed.aim`, `run.setAim`, reach `AIM_REACH`): Pyro napalm patch, Rifleman frost patch, Hunter
    spike traps, Grenadier mines, Mortar gas cloud, Tesla shock field, Drone Op bombing run. Not aimed (lands where it
    shoots): Shotgunner scorched road, Railgunner ion field. Scene: `tdZoneAimed`, `tdDrop`, `tdZones`, `tdAimSpot`.
  - `burst` Pistoleer fan fire, `power` Sniper called shot, `spin` Machine Gunner spin-up (all in `tdFire`).
  - The balance sim does not model these.
- **Shots and sizes:** soldiers turn to face their target and the gun swings right round (`Shooter.face`, `KICK`,
  `shotExtras`: recoil lean, spent cases, smoke). `shotFx` colours shots by upgrades (Pyro Blue Flame = blue fire
  `hue: 'b'`, Cutting Beam = a beam, slows = icy tracers…). Units and zombies are drawn bigger (`tdFit`, `zK`).
- **Zombie art:** `tdZombie(kind, look, lv, frame)` in `art.ts`: 8-step shamble (`paintZombie`), each kind its own
  outfit (`TD_KINDS`: Red riot armour, Black blast suit, White parka, Purple cultist, Grey welder), greens wear one
  layer per level (`TD_GREEN`). They keep their look when hit (owner 2026-12-05: an armoured zombie shouldn't
  downgrade): `gLook` draws a green at the highest level it has reached (`z.lvLook`), so hits only slow it (`GREEN_SPEED`)
  and a regrowing green still visibly grows. No tint for kinds any more (big ones and bosses keep theirs).
- **Guns show what was bought** (owner 2026-11-29): `drawGearGun` in `art.ts` adds one part per tier owned, picked
  by `gunPartOf` from the tier's name first ("Marksman Scope" a scope, "Extended Mags" a magazine, a second magazine
  a drum…) and then from what it does, in its path's colour; tier 5 glows. A whole-weapon swap happens at whichever
  tier carries `evo` (the Pistoleer's Revolver at tier 2), highest tier wins (`baseStats`). When a tier names a
  different weapon or a built thing, give it `evo` or an outfit piece (e.g. `HeroLook.sentry`). Cached by `gearGun`.
- **Support units** (owner 2026-11-29; `ClassId`s that are TD-only, not in `CLASSES`): Farmer (melee; a tractor at
  Machinery tier 3 via `HeroLook.ride`), Chemist (splash flasks: Corrosion marks, Gel slows, Alchemy `bounty`), Banker
  (`income` on the soldier def and in `Mods`, `interest`; paid in `run.waveCleared`), Comms Specialist (auras; calls
  in shells). `bounty`: zombies it hits pay that much more per hit (`z.bounty` in `tdHit`).
  - Engineer (aimed road traps; a `shredder` zone that drags zombies in and grinds them; a sentry path) and Zoo
    Keeper (its attacks are animals: `pet-bird` / `pet-ape` / `pet-cat` by its furthest path, in `shoot`).
- **Flying units** (`FLYERS` in `data.ts`: Helicopter, Plane; owner 2026-11-29): what's placed and tapped is a base
  (`base-heli` helipad, `base-plane` hangar; the shooter's `body`). The aircraft (`Shooter.craft`) can't be tapped and
  goes anywhere on the map, fighting whatever is within its own range of where it is (`unitXY`, used by `inReach`).
  The Plane is the exception (owner 2026-12-01): it fires on zombies anywhere on the map, wherever it is on its route
  (`inReach`; no range ring, and it has no range upgrades). The helicopter chases the zombie its targeting picks and comes home between waves. The plane flies a route
  (`Placed.route`, `run.setRoute`, `routePoint`): round its base, round the map, a figure 8 across, or a figure 8 up
  and down; the panel button cycles them and the selected plane's route is drawn. Scene: `tdFly`. Art: `vehicle()`
  in `art.ts` (airframe changes at tier 3 of a path; a stripe per tier). Boosts are measured from the base. No
  picking up units. Aircraft can shoot a zombie that is in the air (the Leaper mid-jump; `hittable(z, by)`); ground units can't.
- **Attack moves** (owner 2026-11-29: the animation must match the attack): `Shooter.swing` (the weapon swings through
  an arc) and `Shooter.dash` (a lunge at the target), set in `shoot`. Farmer: a jab, a sweep from Wide Sweep on
  (`ShotFx.style`), a tractor charge. Banker: no gun; it flicks spinning `coin` sprites (it holds a coin, a gold bar
  or a roll of notes). Chemist throws overarm; aircraft with explosive rounds fire rockets.
- **Pure support units** (owner 2026-11-29): Banker and Comms Specialist never attack (`SoldierDef.passive`; `tdField`
  in the scene). Their marks and bounties apply to every zombie in their range. The Comms unit has a boost from the
  start (`SoldierDef.aura`).
  They earn soldier XP (and count an assist) for every zombie that dies in their range, whatever killed it, and for
  every kill by a soldier standing in their range (`run.killed(by, at)`).
  Any soldier with wave income or interest also earns 1 XP for every $5 it pays out (`INCOME_XP`, in `waveCleared`).
- **Slide to place** (owner 2026-11-30): a soldier let go over the map where it can't stand stays there, red
  (`nudging` in `td.ts`, `tdNudge` / `tdGhostPeek` / `tdGhostSet` in the scene). A finger put down anywhere then moves
  it by however far it slides, so the thumb isn't on top of it; letting go on a clear spot places it, and the prompt
  (`#tdaimmsg.nudge`) has Cancel. Scrolling is blocked meanwhile (`body.td-nudge`, a non-passive `touchmove`), or the
  browser cancels the touch.
- **Boss armour bar** (owner 2026-11-30): `tdBoss()` also returns `armour` (0-1 of `z.armourMax`) for a boss that has
  any (the Iron Juggernaut); `#tdboss` then shows a grey armour bar over the health bar, and the % follows whichever
  is being worn down. Co-op guests see it too: the snapshot's `ar` lists
  [zombie id, armour left in thousandths] for each armoured boss.
- **Iron Juggernaut toughness** (owner 2026-12-01: it felt impossible on wave 120): its armour used to be a pool the
  size of its whole health at half damage, so it took three times the hits of any other boss. Now it has 70% of a
  normal boss's health and armour worth a quarter of that (`TD_JUG_HP`, `TD_JUG_ARMOUR`): about 1.05 bosses in all.
- **Income cap** (owner 2026-12-01; `incomeCap`, `takePassive` in `run.ts`): each unit's passive income is capped per
  wave (owner 2026-12-07: per unit, not per player) at $500 + $100 × wave (a backstop; price is the main limit): soldiers' and heroes' end-of-wave income and interest, plus the extra cash from bounties
  during the wave (`bountyPay`). Kill cash, the wave bonus and ability payouts are not capped. The panel of an
  income unit shows used / cap.
- **Banker economy** (owner 2026-12-01: mimic a well-known tower defense's farm numbers): $1,250 for $80 a wave.
  Savings pays 120 / 160 / 320 / 1,500 / 6,000 a wave for $500 / 600 / 3,000 / 19,000 / 100,000; Interest is the bank
  ($230 a wave plus 15% of your cash up to $1,050, then $1,500, then $6,000); Loan Shark is the market (320 / 1,120 /
  4,000 a wave for $2,700 / 15,000 / 60,000, plus smaller bounties than before).
- **Other income** (owner 2026-12-01, the same game's other income towers): Farmer Homestead pays 50 / 200 / 500 / 800
  a wave (a trading ship: $2,300, $5,500, $23,000 for tiers 3 to 5); Helicopter Support drops a crate worth 1,550 then
  4,500 a wave ($9,500, $30,000); Plane Cargo a supply drop worth 1,100 then 3,000; Chemist Alchemy has no wage, but
  zombies it hits pay double from tier 4 ($2,750).
- **Boss pace** (owner 2026-12-01, `tdBossPace`): a boss spends at least `TD_BOSS_SECONDS` (90, divided by its own speed
  factor) on a maze road, so it walks slower on short roads; before, a boss crossed Crossroads in about 15 s and Street
  in about 100 s. Long roads keep their longer walk. Rooftop Classic is unchanged.
- **Ultimates** (owner 2026-12-01; `ULTIMATES`, `ULT_MODS`, `ultCost`, `ultXp` in `data.ts`; `ultimate` / `unlockUlt` /
  `ultReady` / `ultOwned` in `run.ts`; `ultCard` in `td.ts`): one last step for a fully upgraded soldier (a path at 5
  and a second at 2). Unlocked once per soldier type with that soldier's XP (6 × a tier 5 unlock), bought for 3 × its
  dearest tier 5 (at least $150,000), and each player can have one of each type on the map. The soldier's tiers become
  5-5-5, `Placed.ult` is set and `ULT_MODS` (×2.5 damage, 25% faster, more range) go on top in `ownStats`; its range is the best
  legal build's (`bestBuildRange`), not all three paths' range upgrades added up, plus perks and `ULT_MODS`. It stands in
  a gold ring, and its soldier card in the dock gets a small 👑 in the top-right corner (`.tc-ult`). Sandbox has them all open. Co-op guests send `ult`.
- **Set waves and boss packs** (owner 2026-12-01): `waveDef`'s line-up depends on the wave number alone, so it is the
  same on every map and difficulty (a difficulty only scales big-zombie and boss health). Boss waves send a pack
  (`bossPack`): the wave's own boss leads with half the boss health, and the bosses of up to four earlier boss waves
  follow, sharing the other half (smaller, `z.share` also scales the lives they cost). The boss bar follows the
  toughest one alive and shows `+N`.
- **Late-wave crowds** (owner 2026-12-01): `waveDef` buys zombies at their plain toughness, so late waves are packs of
  Brutes and Juggernauts (up to 6 / 4 together) with the odd Abomination, not one or two giants; a kind too big for
  five to fit in the wave is rare. Ordinary zombies get `MOB_CLIMB` (0.6, as a power) of the late health climb; bosses
  get all of it.
- **Handyman** (owner 2026-12-07; replaced the Cryo Trooper under the same `cls: 'cryo'`, so saves keep the unit; Tech):
  melee with a wrench, swung like the Farmer's fork (`shoot` case, `shotFx` style: a jab, a sweep from the Circular Saw).
  Paths (`units/cryo.ts`): Handyman (raw damage: Power Drill at 3, Industrial Chainsaw at 5), Electrician (speed, and from
  tier 3 live wires on the road at an aimed spot: a `shock` zone), Plumber (a burst pipe at an aimed spot: a `water` zone
  whose stream pushes zombies back at `push` times their walk, up to `pushMax` of the road per zombie (`z.pushLeft`; a
  stronger pipe tops it up; never bosses or big ones), and from Frozen Spray (tier 2) the road ices: slow, then freezes,
  growing through a Chest Freezer to a walk-in Commercial Freezer). One stream per Handyman (`tdDrop` replaces the old one).
  Art: new painted base / tiers / Ultimates / item pictures (scratchpad `keys/handy.py`; olive cap, beard, grey work shirt).
  It has no hero.
- **Tier 5 prices** were doubled (owner 2026-12-01), except the income tiers already matched to a farm economy.
- **Hero power** (`HERO_POWER` = 4 in `heroes.ts`): a hero's damage and fire are multiplied by up to 4 by level 20
  (((lv-1)/19)^1.5 of the way there), on top of its levels and major upgrades.
- **Late-game cash** (owner 2026-12-01: income was far above a well-known tower defense's): every hit pays
  `cashRate(wave)` of $1 (100% to wave 50, 50% to 60, 20% to 85, 10% to 100, 5% after), bounty extras included, and a
  boss pays `BOSS_CASH` (1/8) of its health times the same rate (was 1/4, no falloff). Totals earned (Hardest, no income
  units): about $30k by wave 40, $91k by 60, $144k by 80, $256k by 100, $409k by 120 (1.5-1.8× that game's).
- **Victory pause** (owner 2026-12-05): clearing the final wave sets `s.hold` and turns AUTO off (`waveCleared`), so the
  game waits in the break behind the Victory card; Keep going or not, the next wave only starts when the player presses
  Start (the scene's auto-start, Rush Hour included, skips while `hold` is set; `tdStartWave` clears it).
- **Retry wave** (owner 2026-12-01; `markRetry` / `canRetry` / `retryWave` in `run.ts`): at the start of a game and every
  time a wave is cleared, the run is copied into `s.retry` (JSON). After a loss the Overrun card offers ↺ Retry wave N,
  which puts that copy back: lives, cash, soldiers, tiers and gadgets as they were when that wave's break began, so
  everything bought, placed or sold since is undone. Kills and XP from the lost attempt stay earned. Not for co-op guests.
- **Knowledge in co-op** (owner 2026-12-01): each player joins with their perk ids (`Peer.know` in presence, kept as
  `Player.know`), and `run.knowOf(owner)` gives the perks for whatever that player owns: soldier stats (`knowMods`,
  `stats`, `boostsOf`), place and upgrade prices, sell value, starting cash, and their own share of kill cash and wave
  bonuses. Shared things (lives, boss leaks, Last Breath, life regen) use the host's perks (`run.know`).
- **Knowledge rebalance** (owner 2026-12-01: maxed trees made a few units carry every map): every number in a unit
  perk is halved toward nothing (`PERK_POWER` 0.5, `soften` in `knowledge.ts`), and stealth sight and armour breaking
  come from perks only for the Rifleman (Night Vision Goggles, AP Rounds) and the Sniper (Thermal Scope); the other
  units' perks of that kind were replaced. Insane is always 1 life: no starting-lives perks, no Last Breath.
- **Move your save** (owner 2026-12-02; `src/ui/transfer.ts`, Settings → Get / Load save code): every `zombie-coop-` key
  except device-only ones (`SKIP`: log, alive, fps-stable, room, online, the idle save) packed as JSON, gzipped, base64
  (`ZC1z:`…). Loading replaces this device's `zombie-coop-` keys and reloads. It carries the player id and secret, so
  friends follow; never touches `zombie-idle-*`.
  Reading is forgiving (`cleanCode`, owner 2026-12-03: a full paste was refused): the code is found by its `ZC1z:` tag
  anywhere in the paste, line breaks, invisible characters, quotes and words added after it are dropped, and the share
  sheet sends the code alone (a title used to land on a line before it). A refused paste is logged with its length.
- **Profit so far** (owner 2026-12-05; `profit` in `td.ts`): an income unit's panel chip starts at minus `Placed.spent`
  (place + upgrades + Ultimate) and climbs with `Placed.earned`: red "−$X to break even", then green "+$X profit".
  Shown for anything with income, interest or bounty, or that has earned anything.
- **Earned so far:** `Placed.earned` adds up the cash a unit has made this game (wave income and interest in
  `waveCleared`, hero payouts, and the extra from its bounties via `z.bountyBy` and `run.credit`); the panel shows it.
- **Boost reach = the unit's own range** on maze maps (`auraUnits` / `auraReach` in `run.ts`, no cap since 2026-12-05 (owner: the boost circle must match the range circle);
  Rooftop Classic keeps `AURA_SLOTS`). While a unit is dragged, `drawGhost` draws a purple line from every soldier
  whose boost would reach it, and `buffMarks` rings every soldier a dragged (or selected) booster would reach.
- **Companions** (`tdPets`, `petStrike`): the Zoo Keeper's animals and the Drone Op's drone stay out around their
  owner and go for zombies inside the owner's range; nothing is thrown.
- **Streams:** the Pyro's fire is drawn every frame while it fires (`flameStream`: a rippling ribbon plus puffs; the
  Cutting Beam is a steady lance), not one burst per shot (owner 2026-11-29). `shoot` only records where it points.
- **Sandbox** opens everything for that game (`run.open`: every soldier, hero, gadget and tier) and earns no XP.
- **Knowledge perks** (`knowledge.ts`; owner 2026-11-29: unique and on brand for each unit, discounts only as two
  one-offs): each unit has chains of Gear, Training and Tactics (three perks each, in `UNIT_PERKS` as `Mods`, e.g. the
  Rifleman's Night Vision Goggles, AP Rounds, Grenade Launcher) and a Supply chain (15% off placing, 15% off
  upgrades, one more perk). They reach every soldier of that type through `run.knowMods` → `baseStats(…, extra)`.
  Two perk-only mods: `vet` (stronger for every wave since it was placed, `Placed.w0`; each wave it grows, a green ▲ with
  the gain pops up over the soldier, `run.vetOf` / `powerUp` in the scene, owner 2026-12-06) and `pzone` (a zone left where
  it shoots, as well as any zone from its tiers). Descriptions are generated (`describe`). Changing perk ids returns
  the points spent on them.
- **Status shows on the zombie** (owner 2026-11-29: Chilled Rounds must look chilled): `hitStatusFx` adds a frost
  puff, flame, crackle, red flash or gold glint to every hit by a soldier whose stats slow, burn, stun, mark or raise
  bounty (`shotFx` flags); in `drawZombies` a slowed zombie is tinted blue, a burning one orange, a marked one gets a
  red ring and a bounty one a gold ring.
- **Helpful tips** (on by default, `run.tipsOn`, toggle in the in-game menu): `waveTip` in `td.ts` warns between waves
  about what's coming (a new zombie kind this wave or in 5, stealth, regrowing, bosses).
- **Quiet explosions** (owner 2026-12-01): in tower defense `explode` is a short flash, a ring, a few flames and
  sparks, with no bright glow or hanging smoke, so zombies and their health bars stay visible under a blast.
- **Boss stun** (`Mods.bossStun`, seconds; owner 2026-12-01): the Sniper's Maim (1 s) and Cripple (2.5 s) stop even a
  boss; the boss then can't be stopped that way for `BOSS_STUN_REST` (6 s; `z.stunRest`), whoever shoots it.
- **Performance at high speed** (owner 2026-12-01: wave 150+ at 16× lagged): `run.ownStats` and `run.boostsOf` are cached
  per soldier (`ownCache`, `boostCache`, cleared with `statsCache`); `boostsOf` was being worked out for every soldier
  against every other soldier every frame. At 4× and up `fxThin()` skips a share (all but 2 / speed) of purely visual
  effects: drawn shots (`shoot`; the Pyro's stream and called shots always), sparks (also capped at 60 alive), particles,
  tracers, gib bursts and non-crit damage numbers. Damage is never skipped. Profile with the scratchpad `perf.cjs`.
- **Shots on the real clock** (owner 2026-12-05: the Rifleman's tracer vanished at 2x): tracers and muzzle flashes age by
  real time (`dt / run.speed` in `tickParts` and `tdShooters`), and a tracer ages after it is drawn, so it always shows.
- **No screen shake** in tower defense (`shake` is a no-op there; only the Titan's footfalls force it).
- **Single file:** on maze maps zombies walk down the middle of the road (`tdSpawn` sets `l` ≈ 0), so road gadgets
  are placed at `l` 0 and their lane is ignored when checking who's on them.
- **Burrower** (`ZTYPES`, wave 13+): digs under for 0.4 s at a time (was 1.5 s; shortened by the owner 2026-12-03) (`z.under`: can't be hit, moves faster, drawn as
  a mound), then walks 3.4 s.
- **Soldier XP** (1 + wave/10 a kill): on maze maps each soldier earns it for its own kills (`ownXp`), and every kill
  (anyone's, or a gadget's) also gives a quarter (`TEAM_XP`, owner 2026-12-01) to each of your other kinds on the map; on Rooftop
  Classic every kill is shared equally between the kinds of soldier you've placed (`shareXp`).
- **Zombies & damage (layers, owner 2026-11-29):** health is counted in hits. A soldier's `dmg` is how many levels one
  hit knocks off, `targets` is pierce (zombies one shot passes through), and every level knocked off pays $1 (`tdPay`).
  - Types are in `ZTYPES` (`data.ts`). Greens have levels 1–5 (`GREEN_SPEED`, `GREEN_TINT`), then Yellow (fast), Red
    (armour: only `ap`, `blast` or fire), Black (`blastProof`), White (`frostProof`), Purple (`immune` to burn, slow,
    stun, knock and mark), Grey (Black + White), Bloater, and the big ladder Brute → Juggernaut → Abomination.
    `big` zombies can't be knocked back or executed, and `bossDmg` applies to them.
  - A zombie that dies breaks into its `children`. The killing blow's leftover (`z.over`) carries into the first child.
    `rbe()` gives total hits.
  - Stealth (`camo`, wave 18+; Reds only from 35; packs of at most 5) can only be targeted with `detect` (or a
    Floodlight), though splash still hits it. Regrowing (wave 15+) greens get a level back every 2.5 s unhit. Neither
    applies to a kind in its first 6 waves.
  - A leak costs `tdLeft(z)`: the hits left, including children (big ones capped at 0.8× max lives; a boss costs
    0.8× max lives × (0.3 + 0.7 × health left)).
  - Scene: `tdSpawn`, `tdHit(z, dmg, st, crit, by, label, type)` where type is 'hit' | 'blast' | 'fire' | 'pct', `canSee`,
    `tdKilled` (children), `tdRegrow`.
  - Co-op snapshots send the kind id, and flags (boss 1, camo 2, regrow 4, armoured 8, fog 16, path<<5).
  - Main-screen 🧟 Zombies guide (`showZombies` in `td.ts`).
  - Maze range is `RANGE_UNITS` = 600. It used to be 520, but every maze soldier also wrongly got the Watch Tower's
    +0.05 (a slot-number bug, now fixed with `towerOf`).
  - Browser bot (scratchpad `mazebot.cjs`, buys detection and armour breaking as waves need them): Easy is won;
    Medium reaches about wave 41 on every map tested. It mostly loses lives to bosses and stealth packs.
- **Balance pass (owner 2026-12-01):** Grenadier, Mortar, Shotgunner and Tesla raised (more base damage and bigger top
  tiers), the Minigun trimmed (519 → about 370 DPS at full spin), and the Comms Specialist's Firepower is a share of the
  soldier's own damage (`aura.dmgx`, 10/25/40/60%; applied after flat `aura.dmg` in `withAuras`), not a flat bonus.
- **Balance:** `npx tsx tools/td-sim.ts [easy|medium]` (greedy bot; knobs BA/BB/BC wave budget, BM boss multiplier,
  TB slack seconds). In the browser a simple bot cleared Medium wave 31 with 19 lives (it lost 120 to the wave-20 boss).
- **Test handles:** `ztd` (the run: `ztd.s`, `place(cls, slot)`, `upgrade(id, path)`, `sell(id)`),
  `zscene.tdStartWave()`, `zscene.tdInfo()`, `zscene.slotFeet(slot)`, `zgame.emit('td-slot', slot)`.

## Art with Gemini (owner 2026-12-02/03: style approved, everything painted)
- Every soldier (base + 3 paths × 5 tiers), hero (5 stages: levels 0/5/10/15/20), aircraft and pad, zombie kind (greens
  by level), boss, gadget, projectile, effect, obstacle, map prop and map texture has a painted picture. The owner picked
  the Flash image model's look (cartoon, thick outlines); `style-ref.jpg` is sent with every prompt.
- **Sheets** (4K PNGs, figures on flat magenta, effects on black) are kept in `/mnt/project-files/art-test/sheets/`
  (not in git); previews in `/mnt/project-files/art-test/gallery/`. Generate with
  `python3 /mnt/project-files/art-test/gen.py`-style calls (key: env `Value` / `GEMINI_API_KEY`; never print, log or
  commit it; about 4–15 cents an image).
- **Build:** `python3 tools/art/build.py SHEETS_DIR` cuts every sheet (`tools/art/cut.py`: background removal, connected
  pieces, rows by k-means, a regular column grid, `--cols 6,6,5` per row, `--nolines` for sheets with grid lines,
  `--black` for glows; cached in `/tmp/artcut/<sheet>/`, delete it to re-cut) and writes `public/art/**.webp` plus
  `src/game/artmeta.json` (`name: [w, h, feet x, feet y, gun tip x, gun tip y]`). Takes ~10 min. Props and the
  sandbag are trimmed to their main piece (`trim`). **Bump `ART_V`** in `artlib.ts` whenever the files change.
- **Names:** `u/<cls>/base`, `u/<cls>/p{path}t{tier}`, `u/heli|plane/pad`, `h/<hero>/{0-4}`, `z/green1-5` and `z/<kind>`,
  `boss/<bossKind>`, `g/<gadget>`, `p/*` projectiles, `fx/*` effects, `b/*` obstacles, `prop/<look>/{0-5}`,
  `map/<look>-ground|road`, `map/water|lava`.
- **Code:** `src/game/artlib.ts` (lazy loading, `onArt`, `artCanvas` smooth downscale, `unitArt`/`heroArt`/`zombieArt`,
  `refHeight`). Until a picture loads (or when there is none) the old code-drawn art is used, so nothing breaks.
  - White outline (owner 2026-12-03: units blended into the maps; thinned three times 2026-12-05: now a faint sub-pixel line, 0.5-1px offsets at 55% white;
    it was 3%, then 1.1%): `artCanvas(p, h, true)` / `artTex(…, true)` pads the
    picture and draws a white edge round it, for soldiers, heroes, aircraft, pads and the drag ghost (not zombies).
  - Bright units (owner 2026-12-05: soldiers looked dull next to the helicopter): the battlefield's colour grade
    (`dusk`, a MULTIPLY rectangle at depth 8500, `GRADE` per theme) darkened everything under it, and only aircraft
    (8640) were above. Ground units, guns, muzzle flashes, pads, and ground pets now use `unitDepth(y)`:
    8501–8581, still sorted top to bottom, above the grade and below shots (8590+). Zombies and the map stay graded.
  - Recoil (owner 2026-12-04): the painted soldier moves as one piece. A shot nudges it back along the aim (0.45 of
    `s.recoil`) with a small shoulder punch (0.035 rad), and it leans only slightly toward the target (0.15). An earlier
    `artSplit` cut a rectangle round the gun out of the picture and slid it; that split the gun in two on every shot.
  - Body animation (owner 2026-12-05: units felt like stiff cardboard cut-outs): a painted soldier is drawn on a bendable
    `Phaser.GameObjects.Mesh` (`Shooter.mesh`, 3 x 9 vertices built in pixels from the feet, `bendAnim`; the sprite stays
    as an invisible stand-in for positions). Two springs (`bend`: how far the top leans, `sq`: squash/stretch) drive it:
    idle sway and breathing, and a jolt per attack by `ANIM` style (`animKick`): guns kick the shoulders back (heavy
    guns harder, with a squash), automatic fire shudders, throws (Chemist, Banker, Zoo Keeper) and the bow wind up for
    `WIND` seconds before the shot is due (from `s.cd`) and then whip forward, melee lunges. Feet stay planted.
  - Pose pictures (owner 2026-12-05, Rifleman pilot): `u/<cls>/<look>-aim` and `-kick` (all 16 Rifleman looks). The
    scene shows `-aim` while the soldier has fired within `POSE_AIM` (1.4 s) and `-kick` for `POSE_KICK` (0.11 s) after a
    shot (`POSE_KICK` 0.14 s), falling back to the standing picture until a pose loads. Poses are loaded as soon as the
    soldier is on the map. Changes cross-fade (owner 2026-12-05: swaps looked like flashing): a second mesh (`Shooter.mesh0`)
    keeps the old picture underneath while the new one fades in on top, then the old one fades out, so the soldier is
    never see-through. `fadeFor`: in and out of the recoil is instant (a blend showed two guns: "two shots", owner
    2026-12-05), standing ↔ aiming blends over 0.07 s.
    Phaser places a mesh's points on screen in its `preUpdate`, which runs before the scene's update, so `bendAnim` calls
    it again after moving the points; without that, a mesh rebuilt for a new pose drew nothing for a frame (the blink the
    owner saw on every shot). The springs start at 0 and are reset if they ever stop being finite numbers: after a reload the first frames
    have dt 0 (paused behind the title), and an unset spring used to turn into NaN for good, hiding every soldier. Made with the Gemini 3 Pro image model (the Flash
    model drifted the proportions or ignored the pose): "redraw this exact character AIMING" from the standing picture,
    then "one instant later, just after he fires" from the aim; cut and sized by `tools/art/poses.py`. Tier-5 glows
    sometimes drop out of the poses.
  - One tracer per bullet (owner 2026-12-05: the rifle looked like it fired two): the draw loop already adds the
    white core, so shots must not add a second white tracer (two lives = two dashes that drift apart).
    A shot starts at the recoil pose's barrel (`Shooter.kickFeet`/`kickOff`, mirrored to the facing chosen in `shoot`),
    and its flash stays at that spot (`flashAt`) while the soldier recoils: firing happens after drawing, so the shot
    frame still shows the aiming picture, and a glow at its barrel plus a flash at the recoil barrel a frame later read
    as two shots (owner 2026-12-05).
  - Zombie walk (owner 2026-12-05: they slid along like cut-outs, then "baby steps but moving fast": steps must match
    speed): a painted zombie is drawn on a pooled mesh (`zWalkMesh`, `zMeshPool`, `zUnmesh`; the sprite stays as an
    invisible stand-in and takes over to topple when it dies) whose columns run through its two painted feet (`zFeet`
    finds them in the picture's bottom band). The step cycle is driven by distance moved on screen, so a planted foot
    stays put on the ground while the body passes over it. The gait comes from the zombie's own speed (1 = a level-1
    green, slows count): `pace` 0 is a short shuffling walk (greens 1-2), about 0.5 a jog (greens 3-5, Black, White,
    Purple), 1 a long-striding run with a forward lean (Yellows); stride, foot lift, bob and lean all grow with pace.
    Each foot moves at most 40% of the gap between the painted feet, so the legs never cross and the picture never
    folds or tears (owner 2026-12-05: the wave-10 boss was sliced with the map showing through); big ones and bosses
    don't scissor their legs at all, they only bob and sway. Arms swing, the head lolls, one leg drags (`z.gait`). Low graphics
    and anything over `ZWALK_MAX` (150) walking at once keep the plain picture. Test clip: scratchpad `zmix.cjs`.
  - Shot effects (owner 2026-12-05: lacklustre next to the painted soldiers): tracers are a glowing streak with a
    white-hot core sized by `crowd` (the draw loop of `this.tracers`), muzzle flashes `FLASH_ART` (1.8x) bigger on painted
    soldiers with a random twist and size per shot (`flashJ`, `flashS`), a smoke puff and a glow at the muzzle for
    `SMOKY` guns, bigger turning impact sparks, a bigger three-layer shotgun cone with 4 pellets per zombie.
  - Scene: soldiers (`ART_SOLDIER`; feet anchor, flip, aim tilt, muzzle at `s.tip`), zombies
    (`ART_ZOMBIE`, painted ones face right, `z.goRight`; no kind tint on painted ones, status tints stay), aircraft and
    pads in `tdFly`, gadgets (`gadgetArt`), and `SKINS`: shared textures (muzzle, boom, arrow, grenade, shell, coin,
    drone, pets, shard, smoke, gas, fire puffs, sparks) redrawn from the art once it loads (`skinTextures`).
  - Maps (`mazeart.ts`): textured ground and road, painted props and obstacles (`BLOCK_ART`); `mazeArtReady` puts
    `art`/`code` into the map texture key so it is redrawn when the art arrives.
  - UI (`td.ts`): dock cards, upgrade panel and tree, hero pages, zombie guide and gadget cards use `artSrc`.
  - Sizes (owner 2026-12-03: bigger everywhere): `ART_SOLDIER` 1.45, aircraft 1.5× `VEH_W`; the CSS block at the end of
    `styles.css` sizes painted `img[src*="art/"]` by height (they are upright figures, the old icons were wide guns).
    Dock cards (owner 2026-12-03, ~50% bigger): the picture fills the card and the price is laid over its foot on a
    dark fade; landscape card rows are 108px. Dock cards, the roster, the knowledge page and the tree's default portrait
    always show the painted standing picture `u/<cls>/base` (`unitPic` with no tiers; owner 2026-12-05); the Rifleman
    shows the painted version of its 3D look (`u/rifle/card/`, owner 2026-12-06).

## 2.5D pilot (owner 2026-12-05: "everything looks super flat", units should turn to shoot; chose 2.5D sprites from our art)
Only the Rifleman's base look and the level-1 green so far; the owner decides with us what comes next.
- Pictures (Gemini 3 Pro image model from our painted art, cut by `tools/art/dirs.py SHEETS`): `u/rifle/base-d0..d4`
  aiming down, down-right, right, up-right, up (the left side is mirrored) and `z/green1-w<dir>-<frame>` walk cycles
  (4 frames per direction, all from one 2K sheet with a row per direction, `GSIZE=2K` in `tools/gemini-art.py`). Owner
  2026-12-05: arms always raised forward in the same pose in every direction (an arms guide picture as a third
  reference), and the frames are lined up on the head, so a zombie walking down the screen walks straight instead of
  shuffling side to side.
  The front walk (dir 0) is its own sheet with a big knee lift (`v2/front-a.png`): left knee up, stance, the same frame
  mirrored for the right knee, stance (owner 2026-12-05: the front walk barely moved; Gemini drew the same knee twice). Generating per-direction walk sheets often ignored the direction;
  giving the right facing as a second reference image helped. Sheets kept in the scratchpad `dir8/`.
- Soldiers: a look with `-d0` art picks the picture nearest its aim (`dirs` in `tdShooters`; no tilt, no idle sweep back
  to sideways, no `-kick` pose, turning is instant in `fadeFor`). The muzzle is each picture's gun tip in `artmeta.json`.
- Zombies: `zWalkFrame` picks the direction from the road (`z.dang`) and steps through the cycle by distance walked (a
  cycle per 0.8 of its height); these zombies skip the bending mesh walk. Upgraded looks and other kinds are unchanged.

## 3D models (owner 2026-12-05: Meshy models rendered into sprites)
- The owner makes models on the Meshy website (Image to 3D from A-pose pictures, rigged and animated there) and sends
  the FBX zip. Meshy's API is reachable from cloud sessions (key saved as a network secret for api.meshy.ai; it only
  lists tasks made through the API). Blender runs here as the `bpy` pip module.
- `tools/art/render3d.py -- MODEL.fbx OUT [frames]`: renders the animation from the game's camera (orthographic, 35°
  down), 5 directions (0 toward the camera ... 4 away; the game mirrors the left), the camera following the hips so the
  cycle runs in place; writes PNGs and the feet position of each.
- `tools/art/sprites3d.py OUT z/green1 z/green1`: dark outline, one shared scale (the reference picture's height),
  feet anchors; replaces `NAME-w<dir>-<frame>` in `public/art` and `artmeta.json`. The scene's `zWalkFrame` plays it
  (12 frames).
- Meshy API animating (owner 2026-12-05): the owner's unanimated goblin (`goblin.glb`) rigged with `POST /openapi/v1/rigging`
  (5 credits), then library actions applied with `POST /openapi/v1/animations` (`rig_task_id`, `action_id`; 3 credits each;
  `GET /openapi/v1/animations/library` lists 805, e.g. 112 Frankenstein Walk, 113 Mummy Stagger, 8 Dead, 183/184 shot and
  fall, 178 hit reaction, 386 zombie scream). Download `animation_fbx_url`, put the texture PNG next to it named like the FBX.
- Arms held out (`ARMS=pose.json` for `render3d.py`; `tools/art/armpose.py` saves a pose from any animation): each arm bone
  is turned to a direction in the body's own frame (up = hips to neck, side = shoulder to shoulder) and keyed into the
  animation at every rendered frame (a render re-applies the animation, so a pose that isn't keyed is lost). Works across
  rigs (Meshy and Mixamo bone names). `tools/art/arms-zombie.json` is the zombie pose: both arms straight forward at
  shoulder height, wrists drooping.
- Steady body (owner 2026-12-05: "they bob up and down, keep them the same, just move the legs"): `render3d.py` pins
  every picture at the top of the head (its height and its place on the ground; `BOB=1` turns this off), so the head stays
  put and only the legs and arms move; the feet leave the ground in the airborne part of a stride. `sprites3d.py` no
  longer clamps the anchor to the picture (it can be past 1, below the feet), and `zWalkFrame` scales every frame the
  same (`h / (base[3] * t.h)`; it used each frame's own anchor, so frames grew and shrank).
- Death (owner 2026-12-05): Meshy action 183 "Shot and Fall Backward" on the same rig, rendered with `DEATH=1 START=0.17`
  (camera stays where the hips start, 768px at 2.4x the height so the lying body fits at the walk's size per metre, the
  idle lead-in skipped) and cut with `KIND=x SCALE=0.652` into `z/green1-x<dir>-<frame>` (10 frames). `zWalkFrame`
  remembers the zombie's direction and size (`z.wzp/wdi/wright/wzH`); `kill` then calls `zDie`, which plays the fall in
  0.75 s where it died, stamps the lying body into the decal layer (darkened; `stampAt` can now mirror, `flip`) and fades
  the sprite. Reduced effects and zombies without death frames keep the old topple.
- Now in the game (owner 2026-12-05: the Mummy Stagger was worse than the run, keep the run with arms up): the goblin's
  Running animation with `arms-zombie.json` as the level-1 green; `zWalkFrame` plays a loop per 1.4 of its height.

## Every unit reworked (owner 2026-12-06; design in the Claude doc "Unit Rework: Every Unit")
- One file per unit, `src/core/td/units/<cls>.ts` (`unit: Unit` = paths, per-path `ults`, `know` chains; helpers in
  `units/kit.ts`, list in `units/index.ts`). `data.ts` takes paths from it and builds `PATH_ULTS`; `knowledge.ts` builds
  `REWORKED` (every unit: a General chain, then one chain per path; the Banker's and Comms' General grows pay / reach).
- Paths now run damage / speed / utility. Nine units had their paths reordered (`PATH_MOVE`, `PATH_V` 2): saves, the
  profile's unlocks and Ultimates, outfits, hero `fit`, painted tier pictures and tier-position code were remapped.
- Mechanics the Mods can't express are approximated (noted in each file's header). Not balance-tested in play; the
  painted per-tier pictures still show the old tier wherever an effect moved within a path. 3D art waits on Meshy credits.
- Smoke test: scratchpad `smoke.cjs` places every unit on every path at 5/2 with its Ultimate and runs waves at 16x.

## Rifleman rework (owner 2026-12-05; design in the Claude doc "Unit Rework: Rifleman")
- Rules for every unit's rework: gun swaps at tiers 3 and 5, attachments stay on, one Ultimate per path, a knowledge tree
  of a General branch plus one branch per path.
- One Ultimate per path (owner 2026-12-05, every unit): unlocked per path with XP (`profile.ult` holds `cls:path`; an old
  bare `cls` opens all three), and each player can have one per path (`ultOwned(cls, by, p)`, `ultCount`), so up to three
  of a type. Reworked units (`PATH_ULTS` in `data.ts`, the Rifleman: Spec Ops, Army Ranger, The General) keep their own
  build and add the path's mods in `ownCalc`; the rest still go 5-5-5 + `ULT_MODS`. Names via `ultInfo`. The panel's
  Ultimate card shows a big picture of the Ultimate's look (`.uu-pic`, `unitArt(cls, tiers, path)`).
- Knowledge (owner 2026-12-05): `REWORKED` in `knowledge.ts` gives a reworked unit four chains (General, Firepower,
  Attack Speed, Support for the Rifleman; ids `rifle-r<chain><step>`; old ids drop out and their points come back).
  Rally Point (`RALLY_PERK`) gives every Rifleman a small aura, drawn as a faint ring when it has no Support upgrades.
  Night Vision Goggles (owner 2026-12-06): every look has a goggles version, `u/rifle/3d/<look>-nvg-<dir>` (rendered with
  `NVG=1 ALL=1 tools/art/rifle3d.py`; `soldier3d.py` builds the goggles from primitives at the head bone), shown for a
  player who owns the perk (`run.hasPerk(owner, NVG_PERK)`; `nvgOn` in `td.ts`, the `nvg` argument of `unitArt`).
  Menus (owner 2026-12-06: the 3D renders looked out of place next to the painted units) show a painted cartoon version
  of each look, `u/rifle/card/<look>[-nvg]` (`menuArt` in `artlib.ts`, used by `unitPic`, the panel portrait, the
  Ultimate cards and the tree); the map stays 3D. Painted by the Gemini 3 Pro image model from each look's three-quarter
  render with the painted Pistoleer and the painted base look as style and face references, and the look's exact gun and
  attachments in the prompt (without them it invents scopes and bipods); the goggles versions are painted from the plain
  painting plus the goggles render. Script: scratchpad `sty/paint.py`; cut with `tools/art/cards.py DIR rifle`.
  Rule for every unit (owner 2026-12-05): the knowledge branches are themed after the paths, but no perk is path based;
  every perk works on every soldier of that type, whatever its upgrades or Ultimate (`need` [0, 0, 0]), and the page
  says so (`isReworked`, `.kn-all`). Write perk text without path conditions.
- Paths (`data.ts`): Firepower (damage + range; Red Dot, Suppressor, SCAR, Laser Sight, Marksman Rifle), Attack Speed
  (fire rate + crits; Extended Mag, Drum Mag, M4 Carbine, Bipod, Machine Gun), Support (an aura of damage share `dmgx`,
  rate, range and crits for soldiers in range, itself included; stealth sight at 3; `aura.crit` is new in `withAuras`).
  Numbers are starting points, not balanced. Bullets: white, orange from Firepower 1, red at Firepower 5, blue at Attack
  Speed 5 (`shotFx`); Support 5 sheds gold sparks.
- 3D art: Gemini drew A-pose fronts and backs (4 body stages, 3 Ultimate outfits), guns and attachments
  (prompts: scratchpad `rifle/jobs.py`); Meshy made models (multi-image / image to 3D, 30 credits each), decimated to
  120k triangles in Blender (`decimate.py`, rigging refuses over 380k) and rigged by Meshy (`rig.py`). Models are kept
  in the session scratchpad only (`rifle/3d`), not in git.
- `tools/art/soldier3d.py BODY GUN OUT [att=file …]`: puts the gun at the right shoulder (thin end = muzzle), attachments
  by the gun's size, arms by IK, renders the 5 directions with the feet and muzzle. `tools/art/rifle3d.py` renders every
  look (39: body by highest tier, gun by the path past 3, attachments from tiers 1/2/4, `u0-u2` Ultimates);
  `tools/art/cut3d.py` outlines and scales them into `public/art/u/rifle/3d/<look>-d{0-4}` plus `<look>` (the
  three-quarter view for cards). `rifleLook` in `artlib.ts` must match `rifle3d.py`; `unitArt(cls, tiers, ult)` uses it
  and falls back to the painted pictures. `Placed.ultP` remembers the Ultimate's path for its outfit.
  Render quality (owner 2026-12-05: "looks a bit low quality"): Cycles at 1024 px, 96 samples, denoised, a key, fill and
  rim light (the old single sun looked flat); `cut3d.py` sharpens after the reduction. About 1 minute a look, 2 at once.
  The laser hangs from the barrel's underside near 0.7 of the gun (`barrel_bot`), not the gun's lowest point (the magazine).
- Upgrade buttons show the item a tier gives (owner 2026-12-05), not the whole soldier: `u/<cls>/item/p{p}t{t}` (`fitPic`
  in `td.ts`, `.tp-item`), cut by `tools/art/items.py` from the Gemini attachment / gun pictures and knowledge icons.
- Laser sight (owner 2026-12-05: it should always show): the laser hangs under the barrel (`soldier3d.py`), the renders store its lens (`artmeta` entries 7-8, `cut3d.py`), and the scene draws a short red beam
  from it every frame along the gun's direction (`laserBeam`, `Shooter.lens`/`lensAng`).

## Approved designs, painted (owner 2026-12-06)
- Gemini review sheets per unit (body stages, weapons/gear at tiers 3 and 5, Ultimates; artifact "3D Art Review"),
  approved by the owner. Scripts in the session scratchpad `keys/` (`jobs.py` sheets, `paint.py` in-game pictures,
  `mrefs.py` Meshy front/back references, `run*.py` runners). Body stage by highest tier (t1 → 2, t2-3 → 3, t4-5 → 4);
  weapon: start, the path's tier 3 item at tiers 3-4, its tier 5 item at 5.
- In-game pictures for every unit but the Rifleman (base, p{p}t{t}, and `u{p}` per Ultimate, which `unitArt` now uses),
  cut by `tools/art/tiers.py PAINT_DIR [cls…]` (keys the magenta out itself, one figure per file, every picture of a unit
  at the same height; Ultimates 8% taller). Planes must be top-down with the nose to the right.
- 3D models wait for Meshy credits (owner: later). Gemini has a spend-rate limit: run big batches with fewer threads.

## Firing and reload frames (owner 2026-12-06; only the base Rifleman look `b0-m1` so far)
- `soldier3d.py` with `ANIM=1` renders poses f1 f2 (kick) and r1-r7 (reload: tip the rifle, magazine out, new one from
  the hip, bolt) per direction; `cut3d.py` writes `<look>-<dir>-<frame>`. ~11 min and ~1.8 MB a look.
- Scene (`tdShooters`): f1/f2 right after a shot; the reload plays after `RELOAD_IDLE` (1.6 s) without firing or once
  `RELOAD_CLIP` (8) shots are spent, on the real clock. Only a shot in its first `RELOAD_LOCK` s cancels it (otherwise the
  next zombie always cut it off and it was never seen). Visual only: it never delays a shot.

## 32 directions (owner 2026-12-06: the standard for every unit; live 3D and the 8/16 setting were removed)
- 3D-rendered soldiers turn in 32 directions: 17 pictures per look, 11.25° apart, mirrored for the left. Names: `-d0..d4`
  every 45°, `-q1/q3/q5/q7` (22.5°, rendered with `HALF=1 tools/art/rifle3d.py`) and `-o1/o3/…/o15` (11.25°, `QUART=1`),
  saved as `q*.png`/`o*.png` with `meta-q.json`/`meta-o.json` and cut by `cut3d.py` with the rest. `tdShooters` picks the
  nearest (`dn`), falling back to 16 or 8 when a look is missing a set. About 8 MB for the Rifleman's 39 looks.
- Live 3D (three.js models drawn in the browser) was tried and dropped (owner 2026-12-06): it looked only a little better
  and costs far more on a phone than pictures.

## 3D zombies and more 3D soldiers (owner 2026-12-06/07)
- Every zombie kind has its own 3D walk and death fall (owner: "more unique walks similar to the base green"): Gemini
  A-pose refs from the painted picture (scratchpad `keys/zrefs.py`), Meshy model + rig + a library walk and death
  (`keys/zall.py`, table `ZW`: e.g. Yellow sprint 509, Bloater penguin walk 62, Purple mummy stagger 113, Red Frankenstein
  walk 112; deaths 181/183/184/188/366), rendered by `render3d.py` and cut by `sprites3d.py` into `z/<kind>-w*`/`-x*`.
  Bosses the same (`boss/<kind>-w*`) except the Brood (eight legs: Meshy only rigs two or four, so it stays painted).
- Stride: `render3d.py` measures how far one cycle carries the body (the planted foot's speed x the cycle) and
  `sprites3d.py` stores it as the 7th artmeta entry of each walk frame; `zWalkFrame` steps through the cycle by distance
  walked over that stride (the green's run measures 1.44, it had been tuned by eye to 1.4).
- The Leaper boss jumps, it doesn't run (owner 2026-12-07): `boss/leaper-j<dir>-<frame>` (Meshy 466 Regular Jump, 16
  frames rendered with `DEATH=1` so the height is in the pictures) played in step with `leap`: standing, crouch frames
  1-4 in the last 0.32 s, 5-8 in the air, 9-15 landing; no extra lift or squash on top.
- Soldiers from their approved designs: `tools/art/unit3d.py CLS MODELDIR OUTDIR` renders every look (body by highest
  tier, weapon g1-g6 by the path at tier 3/5, `u0-u2` Ultimates; `HOLD` per class, `GUNSUB` for items not held such as
  the MG's nest and bunker) into `u/<cls>/3d/`, matching `gearLook` / `LOOK3D` in `artlib.ts`. Menus keep the painted
  pictures (`menuArt` → `paintedArt`). `soldier3d.py` has `HOLD=pistol` (both hands out front) and `AKIMBO=1`.
  Done: every gun unit (the Rifleman keeps its older hold, owner 2026-12-08: skip its re-render), the Chemist; the Farmer
  and Engineer are being rendered. Weapon refs with beams or flames drawn in model as solid sticks: redraw them clean first
  (`keys/gfix.py`).
- Natural hold (owner 2026-12-07: arms held straight out looked unnatural): the upper body turns (`TWIST`) and the gun sits
  where both hands reach it with bent elbows. Every weapon picture has its muzzle on the right, which Meshy keeps as the
  model's -x; `FLIPGUN` per class for exceptions (the rocket truck, the Farmer's upright scythes).
- More holds (owner 2026-12-08): `HOLD=throw` (Chemist flask and potions: raised by the right shoulder, ready to throw
  overarm, left arm pointing ahead); `PROP=file PROPH=metres` stands a thing on the ground centred behind the soldier
  (`PROPAT=front`, used for low ones under 0.6 m such as dogs and traps, puts it in front; beside him it jumped sides when
  the game mirrors a left-facing aim), off the turning pivot so it stays put while he aims, in a frame twice as wide (`PROP` per class in `unit3d.py`: the Farmer's
  tractor, machine, dogs and barn; the Engineer's traps, shredders and turrets; he keeps his starting tool, `GUNSUB`). Shipped
  in 3D: the Farmer and the Engineer (2026-12-09). The Engineer holds her nail gun with `HOLD=pistol`.
- Attachments (owner 2026-12-07: scopes, sights, lasers must show on the unit after the upgrade): `ATT` in `unit3d.py` /
  `ATT3D` in `artlib.ts` list the tiers that put a part on the gun (Pistoleer red dot, extended mag, laser, light; Shotgunner
  drum, breaching muzzle; Sniper suppressor, range finder; MG tripod; Railgunner lens; Grenadier sight). Looks are named
  `b2-g0-laser.reddot`; the game falls back to the plain look while a render is missing (`gearAttLook`). Parts are the
  Rifleman's models plus Meshy ones made from the item pictures (`keys/m3d/att/`: scope, nscope, light, muzzle);
  `soldier3d.py` sizes them by gun length, times `ATTK` (2 for the Pistoleer, 1.5 for rifle-sized guns, or they vanish at
  game size). `tools/art/gclean.py IN.glb [OUT.glb]` finds and drops stray pieces in a weapon model (Meshy models the
  faint ghost copies some references have: the Shotgunner held two shotguns).
- Upgrade buttons for every unit show the item a tier gives (`u/<cls>/item/p{p}t{t}`), made by scratchpad `keys/titems.py`
  (tiers 3/5 reuse the weapon references) and cut by `tools/art/items.py` (drops smudges and specks without dark outlines).
  Support units' buildings, machines and animals stand beside them in 3D (`PROP`). Banker, Comms and Zoo Keeper wait for
  Meshy credits (a unit costs ~455: 7 bodies at 35 with the rig, 7 items at 30); their references are in `keys/out/meshy/`.
- Meshy: `keys/m3d.py go CLS NAMES` (models, decimate, rig) and `anim CLS NAME IDS` (library actions). Run decimation
  jobs a few at a time: many at once ran out of memory.

## 50-map plan (owner 2026-12-09; Claude doc "Map Plan: 50 Maps")
- Five tiers of ten (Beginner, Intermediate, Advanced, Expert, Nightmare). Owner's measure is walk time: a level-1 green
  walks ~150 map units a second at 1x (`walkSec` 16 x len / `MAZE_WALK` 2400). Reference: Bloons TD 6's first two
  Beginner maps take 35 s and 48 s; Beginner maps stay long and get harder through less overlap (crossings, rings),
  then tall things that block shots, clear-for-a-fee obstacles, less open ground, and length last.
- Map 1 **Sunny Acres** (`acres`, built 2026-12-09): one road, two big loops that each cross themselves, no obstacles,
  ~5,700 units (~38 s). Drawn as a Catmull-Rom curve in the scratchpad (`maps50/m01b/b.py`, `g.py`), painted upright and
  wide (the wide one from the transposed guide), road points sampled every 40 units. Hollow Hill Junction moved to Advanced.
- **All 50 built** (owner 2026-12-09: "restyle them all, then create the actual maps, replace existing ones"):
  - `src/core/td/maps50.ts` (generated by scratchpad `maps50/build/gen.py` from the layouts in `maps50/all/t1-t5.py`)
    holds 48 maps (`MAZES50`) plus the picker entries (`MAPS50`); Sunny Acres and Hollow Hill Junction stay in `maze.ts`.
    Old ids are reused where the names match, so medals carry over. Oak, Beach and Ring are tier `'Legacy'`: kept so old
    saves load, hidden from pickers (`offeredMap` sends a saved legacy pick to `acres`).
  - New rule `land` (shapes): soldiers may only stand inside them (Swamp islands, Docks quay, X Marks island).
  - Style (owner: the first paintings didn't match the characters): soft 3D shading like the unit and zombie sprites,
    no outlines, calm ground; `maps50/look/chars.png` is sent as the style reference.
  - Pipeline (`maps50/build/`): `paint3.py` (Gemini 3 Pro image, 2K, guide + style) → `align.py` (finds the painted road
    by colour clusters, matches it to the designed road, thin-plate warp so the painted road sits exactly on the game road,
    for tall and wide) → `finish.py` writes `public/art/maps/<id>[-wide].webp`; `retry.py` repaints the worst. Scores are
    low on grey asphalt, night and tunnel maps even when they look right: check the overlays by eye.
  - Map picker previews are small ready-made pictures, `public/art/maps/thumb/<id>.webp` (480×224 from the wide painting).
  - Map feature rules (owner 2026-12-09, `MazeDef` fields in `maze.ts`, generated by `gen.py` with measured fixes in
    `maps50/build/ovr.py`):
    - `tall`: blocks a ground soldier's line of sight (`sightClear`, cached per soldier in the scene's `sight`); high
      ground and flyers shoot over. On roof maps (4, 6, 25, 35) the tall shapes are high ground instead.
    - `clear {cost, at, wide}`: wrecks that block building until a player pays to clear them (tap the 🧹 tag;
      `run.clearObstacle`, `s.cleared`, co-op action `clear`). `wide` gives their places in the wide painting (same order;
      `setWideArt`/`clearList`). A cleared wreck is painted over with nearby ground (`patchOver`, big ones in pieces).
    - `pace` (fast ×1.6 ski/carnival/glacier, mud ×0.55 corn), `fog` (zombies hidden unless the shooter has detect or
      they are lit), `dark` (manor: range ×`DARK_RANGE` outside lamp circles), `flood` (every 3rd wave the meadows flood:
      soldiers there can't fire or be placed), `search` (prison searchlights light zombies: seen, +20% damage),
      `storm` (a strike every `STORM_EVERY` s; soldiers near it are stunned unless a rod is close), `graves` (every 5th
      zombie climbs out of a grave part-way along the road). Each has a wave-1 tip.
    - Per-painting features (owner 2026-12-11: "high ground, off-limit zones, obstacles that limit sight, for all maps"):
      the upright and wide paintings put props in different places, so `MazeDef.upFeat` / `wideFeat` add each painting's
      own `blocks`, `tall` and `high` to the shared ones (`blocksOf` / `tallOf` / `highOf` in `maze.ts`, picked by
      `setWideArt`; a change of painting clears the scene's sight cache and `run.viewChanged()` the stats). Tall shapes are
      no-build too unless the spot is high ground. Roofs (owner 2026-12-11: "just the roofs, not the building"): every building is tall, and only
      its roof surface is high ground (the top part upright, usually the left part in the wide painting; a roof the road runs
      close to is stretched away from it just far enough to stand on; `feat/ROOFS.md`, `feat/roofchk.ts` checks every roof
      has a legal spot). Authored
      for all 50 maps on both paintings (scratchpad `feat/`: `BRIEF.md`, `one.py MAPID` to view, `out/<id>.json` with
      `drop` / `both` / `up` / `wide`, merged by `ovr.py` → `gen.py`; Sunny Acres and Hollow Hill Junction by hand in
      `maze.ts`; `verify.py` reports buildable share and tall shapes over roads, `final.py` draws the merged result). In
      co-op the host's painting sets the rules. The high-ground glow while placing draws rects and polygons too.
    - Still painted only: nests and the Crossroads lever barrier. 

## New painted maps (owner 2026-12-09: "maps are super ugly and messy and the pathing isn't very exciting")
Pilot: **Hollow Hill Junction** (`junction`, first in the Beginner tab, tagged ✨ New); the owner decides from it how the
other maps are redone. Owner's picks: path features = bridges & tunnels, split & merge, switching routes, map hazards; and
high ground.
- One painting per map, not tiles and scattered props: `MazeDef.art` (portrait) and `artWide` (painted again for wide
  screens from the transposed layout, so buildings stay upright), `public/art/maps/`. `drawMaze` draws it instead of the
  ground/road/props/blocks; painted maps get a much lighter colour grade (`soft` in the scene). The map picker's preview
  is cached only once the painting has loaded.
- How to paint one (scratchpad `map1/`): write the map's roads in `maze.ts`, dump them (`dump.ts`), draw a flat colour
  guide (`guide.py`: roads at their real width, water, hill, tunnel mouths, bridges, rails, barricade), then the Gemini 3 Pro
  image model at 2K, aspect 2:3 (guide padded to 1066 wide), with the guide, a painted unit as style, and `prompt.txt`
  ("keep every element exactly where it is"). Check with `overlay.py` (game road edges drawn on the painting) and move the
  road points to match. The wide one: aspect 3:2, the transposed guide, plus the portrait painting as a third reference.
  It drifted only a little; it turned my over-the-hill road into a second tunnel, which became the design (a hollow hill).
  Wide screens (desktop, and a phone whose battlefield is wider than tall even upright) always show the wide painting.
  Check that its buildings stand upright: with the portrait painting as a reference Gemini copied it turned on its side
  (owner 2026-12-09). Without that reference and with a "camera" paragraph (scratchpad `map1/promptw.txt`) they came out
  upright; the grass was then pushed greener in code to sit closer to the portrait painting. The paintings put the
  bridges in slightly different places, so a gate can have `atWide`. The scene redraws the battlefield when a `maps/`
  picture loads (`onArt`); before that fix a slow load left the plain code-drawn map on screen.
- Rules (`maze.ts`): `tunnels` (stretches of a road between two points; `m.hid`, `inTunnel`): zombies there are not
  drawn, can't be targeted (`hittable`) or hurt (`tdHit` returns), and the ground above can be built on (`nearest(…, open)`).
  `routes` (open roads per wave, cycling; `openRoads`) with `gates` (where a closed road is shut: water over the drawbridge
  and striped barriers, `tdMapFx`); spawns and bosses use only open roads; `waveTip` says which bridge is down (left/right,
  top/bottom when wide). `train` (a line and a period): on the run clock, `TRAIN_WARN` s of flashing crossing lights and a
  bell, then the train (`maps/train`, painted side view) runs the line in `TRAIN_SECS`; what it touches on a crossing takes
  `TRAIN_DMG` levels (big ones `TRAIN_BIG` of their health, bosses nothing); the rails can't be built on (`blocked`).
  `high` (shapes): soldiers there get `HIGH_RANGE` (×1.2) range (`run.high`, in `run.stats`), a ⛰️ chip in the panel, and
  high ground glows while placing.

## Wave survival (step 1, single player, built)
`WAVES = true` in `src/core/state.ts` switches the idle game into wave survival; the idle stream, hordes, zombie dials
and prestige code is still there but unreachable. Model and balance numbers: `src/core/waves.ts`.
- Numbered waves with a break between them: the player presses **Start wave** (wave bar at the bottom of the map, or
  the button in a menu's header); with **War Drums** (Basic Training passive) the next wave starts by itself after 8 s.
- The wave sets every zombie's tier (`waveTier`: boss wave 10k sits at Horde k's tier up to wave 50, then +2.4 a wave).
  Each wave's zombies are the colours earned so far; every 5th wave has a twist (stampede, armoured, swarm, fog, …).
- Every 10th wave ends with the boss of the next unbeaten horde (its battleground too). Beating it unlocks what that
  horde did (recruit, colour, tree region, reward item) and repairs the base fully; a boss that gets away returns on
  the next boss wave.
- Shared base: 100 HP; leaks do 2/4/8 (normal/Feral/Alpha, ×1.5 specials), a boss 35. +6 HP per wave cleared. At 0 the
  run ends (game-over card → **Play again**, a fresh run; lifetime stats, best wave, commander, tracks stay).
- Every run starts with 60 Green. Kills pay `WAVE_DNA` (0.4) × a stream kill × the number of colours in the wave.
- Auto-buy switches open by most bosses beaten in one run: Tree 2, Globals 3, Troops 4, Ultimates 5 (HQ radio scenes
  have wave-mode lines). The Zombies tab is hidden; the Hordes tab is now **Waves**.
- Record parties are off (they compared against the idle board). The Ranks tab still shows the idle board (read only).
- Balance: `npx tsx tools/wave-sim.ts` (greedy bot; ends around wave 80 after ~53 min; `DNAX=0.5` scales income).
  In the browser, a bot run (auto-buy every break) cleared 24 waves without the base taking damage.
- Test handles: `zscene.waveInfo()`, `zgame.emit('wave-go')`, `zgame.s.wave` (`n`, `hp`), `zgame.waveOdds()`.
  Speed a test up with `zscene.sys.sceneUpdate` wrapped to multiply the frame delta.

## Co-op decisions (owner, 2026-11-28)
- **Party size:** 2–4 players per room.
- **Economy:** every kill by anyone earns DNA for the whole squad, split **equally** among members; each player
  then has their **own wallet** and buys their own things. **Gifting** to teammates: a one-time gift, or an automatic
  standing split (send N% of my income to a chosen player).
- **Run length:** **endless** waves until the shared base falls, with a **boss every 10 waves**.
- **Leaderboard:** **separate boards per party size** (solo / duo / trio / squad), in new `coop_*` tables.
