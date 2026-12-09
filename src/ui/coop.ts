// Co-op: the room, the lobby and keeping everyone's game in step (docs/td-design.md §8).
// The host's phone runs the real game. It broadcasts a snapshot of the battle several times a second and the run's state
// (wallets, soldiers, lives, wave) whenever it changes; guests draw that and send their actions (place, upgrade, sell,
// target, start wave, gift) to the host. Presence decides who's connected:
//  - the host is the connected player who joined first, so if the host drops, the next player takes over seamlessly;
//  - a player who drops has 5 minutes to rejoin (Rejoin on the menu) before their cash and soldiers are split at
//    random among the others; the others can also vote to split a dropped player's things right away (they can't come
//    back), or vote to kick a connected player and claim their things.
import { Room, lastRoom, newCode, MAX_PLAYERS } from '../core/td/net.ts';
import { run, type RunSave } from '../core/td/run.ts';
import type { DiffId, MapId, ModeId } from '../core/td/data.ts';
import { offeredMap } from '../core/td/maze.ts';
import type { ClassId } from '../core/model.ts';
import type { Snap } from '../game/BattleScene.ts';
import { log } from '../core/log.ts';

type Scene = { coopSnap(): Snap; coopApply(s: Snap): void; coopPromote(): void; showBanner(t: string, s: string, m: string, h: number): void; tdStartWave(): void;
  onBanner: ((t: string, s: string, m: string, h: number) => void) | null; tdInfo(): { phase: string } };
/** How long a host that presence has dropped stays the host, as long as their game keeps arriving. */
const HOST_GRACE = 5000;
const scene = () => (window as unknown as { zscene?: Scene }).zscene;
const NAME_KEY = 'zombie-coop-name';
export const myName = () => { try { return localStorage.getItem(NAME_KEY) || 'Player'; } catch { return 'Player'; } };
export const setMyName = (n: string) => { try { localStorage.setItem(NAME_KEY, n.slice(0, 16)); } catch { /* ignore */ } };

export interface Lobby { diff: DiffId; map: MapId; mode?: ModeId; started: boolean;
  /** Maze maps: a build zone each, or everyone builds anywhere. */
  space?: 'zones' | 'shared' }
export type VoteKind = 'kick' | 'split';
/** Open votes, by "kind:target": who said yes, and how many are needed. */
export type Votes = Record<string, { kind: VoteKind; target: string; yes: string[]; need: number }>;

class Coop {
  room: Room | null = null;
  lobby: Lobby = { diff: 'medium', map: 'acres', started: false };
  votes: Votes = {};
  /** Shown on the menu after something went wrong (room full, removed from the game, nobody hosting, …). */
  notice = '';
  private fns: (() => void)[] = [];
  private dirty = true;
  private lastState = 0;
  private lastSnap = 0;
  private wasHost = false;
  private heardHost = 0;
  /** Who has actually been sending the game (state, snapshots), and when we last heard from them. Presence can drop a
   * player for a moment on a shaky phone connection; while the real host keeps sending, they stay the host for us. */
  private hostFrom = '';
  private hostAt = 0;
  private timer = 0;
  onChange(fn: () => void) { this.fns.push(fn); }
  private changed() { for (const f of this.fns) f(); }
  get inRoom() { return !!this.room && this.room.status === 'joined'; }
  /** The host as far as this device is concerned: whoever is sending the game, if we heard from them in the last
   * HOST_GRACE ms; otherwise the first player in presence order. */
  get hostId() {
    const r = this.room; if (!r) return '';
    return this.hostFrom && this.hostFrom !== r.me.id && Date.now() - this.hostAt < HOST_GRACE ? this.hostFrom : r.hostId;
  }
  get isHost() { const r = this.room; return !!r && this.hostId === r.me.id; }
  /** A message that only the host sends: accept it from the host we know, or from the player presence says is first. */
  private fromHost(from: string) {
    const r = this.room; if (!r || from === r.me.id) return false;
    if (from === this.hostId || from === r.hostId) { if (from !== this.hostFrom) log('event', `co-op: host is now ${from}`); this.hostFrom = from; this.hostAt = Date.now(); return true; }
    return false;
  }
  /** Connected players, in join order (the host first). */
  get peers() { return [...(this.room?.peers ?? [])].sort((a, b) => a.at - b.at); }

  init() {
    run.on((evt) => { if (evt === 'change' || evt === 'cash' || evt === 'lives' || evt === 'players') this.dirty = true; });
    this.timer = window.setInterval(() => this.tick(), 120);
  }
  /** Host a new room. */
  async host() {
    this.notice = '';
    const r = this.newRoom();
    await r.join(newCode());
    this.lobby = { diff: run.profile.map ? this.lobby.diff : 'medium', map: offeredMap(run.profile.map), started: false };
    this.changed();
  }
  /** Join a room by its code (also used to rejoin after a drop). */
  async join(code: string) {
    this.notice = '';
    const r = this.newRoom();
    await r.join(code);
    // the room may be full: the latest arrivals step back out
    await new Promise((res) => window.setTimeout(res, 900));
    const order = this.peers.map((p) => p.id);
    if (order.indexOf(r.me.id) >= MAX_PLAYERS) { this.leave(`Room ${r.code} is full (${MAX_PLAYERS} players).`); return; }
    this.heardHost = 0;
    r.send('hello', { name: r.me.name });
    // nobody answers: the game is over or everyone left
    window.setTimeout(() => { if (this.room === r && !this.heardHost && !this.isHost) this.leave(`Nobody is hosting room ${r.code} right now.`); }, 6000);
    this.changed();
  }
  /** Rejoin the last room, if it's recent. */
  rejoinCode() { return lastRoom()?.code ?? null; }
  leave(notice = '') {
    this.room?.leave(true);
    this.room = null;
    this.votes = {};
    this.notice = notice;
    if (run.coop) run.quit();
    this.changed();
  }

  private newRoom() {
    this.room?.leave();
    const r = new Room(myName());
    r.me.know = run.knowOn ? run.knowOwned : [];   // each player's own knowledge perks reach their own soldiers
    this.room = r;
    this.wasHost = false;
    this.hostFrom = ''; this.hostAt = 0;
    r.onChange(() => this.onPresence());
    r.on('hello', (d: { name: string }, from) => this.onHello(from, d.name));
    r.on('lobby', (d: Lobby, from) => { if (this.fromHost(from)) { this.heardHost = Date.now(); this.lobby = d; this.changed(); } });
    r.on('state', (d: RunSave, from) => { if (this.fromHost(from)) this.onState(d); });
    r.on('snap', (d: Snap, from) => { if (this.fromHost(from) && run.mirror) scene()?.coopApply(d); });
    r.on('banner', (d: { t: string; s: string; m: string; h: number }, from) => { if (this.fromHost(from)) scene()?.showBanner(d.t, d.s, d.m, d.h); });
    r.on('act', (d: { kind: string } & Record<string, unknown>, from) => { if (this.isHost) this.onAct(from, d); });
    r.on('vote', (d: { kind: VoteKind; target: string; yes: boolean }, from) => { if (this.isHost) this.onVote(from, d.kind, d.target, d.yes); });
    r.on('votes', (d: Votes, from) => { if (this.fromHost(from)) { this.votes = d; this.changed(); } });
    r.on('denied', (d: { reason: string }) => this.leave(d.reason));
    r.on('kicked', () => this.leave('The other players voted you out of the game and claimed your squad.'));
    return r;
  }

  // ---------- lobby ----------
  setLobby(l: Partial<Lobby>) { if (!this.isHost) return; this.lobby = { ...this.lobby, ...l }; this.room?.send('lobby', this.lobby); this.changed(); }
  /** Host: everyone in the room starts. Sections go in join order. */
  begin() {
    if (!this.isHost || !this.room) return;
    const ps = this.peers.slice(0, MAX_PLAYERS).map((p) => ({ id: p.id, name: p.name, know: p.id === run.me ? (run.knowOn ? run.knowOwned : []) : p.know ?? [] }));
    run.start(this.lobby.diff, this.lobby.map, ps, this.room.code, this.lobby.mode ?? 'standard', this.lobby.space ?? 'zones');
    this.lobby = { ...this.lobby, started: true };
    this.room.send('lobby', this.lobby);
    this.sendState();
    log('event', `co-op: started room ${this.room.code} with ${ps.length} players`);
    this.changed();
  }
  private onHello(from: string, name: string) {
    if (!this.isHost || !this.room) return;
    const r = this.room;
    if (!run.coop || !run.s) { r.send('lobby', this.lobby); return; }   // still in the lobby
    const p = run.player(from);
    if (!p) { r.send('denied', { reason: `The game in room ${r.code} has already started.` }, from); return; }
    if (p.out) { r.send('denied', { reason: 'You were removed from that game: your cash and squad went to the others.' }, from); return; }
    p.name = name || p.name;
    run.reconnected(from);
    r.send('lobby', this.lobby, from);
    this.sendState();
  }

  // ---------- in game ----------
  private onState(state: RunSave) {
    this.heardHost = Date.now();
    // a new game for this device (not just a host that took a moment to be heard from again)
    const first = !run.s || run.s.room !== state.room;
    if (!run.mirror) log('event', 'co-op: another player is hosting; following their game');
    run.mirror = true;
    run.forward = (kind, data) => this.room?.send('act', { kind, ...data }, this.hostId);
    const wasWon = !!run.s?.won, wasOver = !!run.s?.over;
    run.adopt(state);
    if (first) run.emit('start');
    if (state.won && !wasWon) run.emit('won');
    if (state.over && !wasOver) run.emit('lost');
    this.changed();
  }
  private onAct(from: string, d: { kind: string } & Record<string, unknown>) {
    switch (d.kind) {
      case 'place': run.place(d.cls as ClassId, d.slot as number, from); break;
      case 'upgrade': run.upgrade(d.id as number, d.p as number, from); break;
      case 'ult': run.ultimate(d.id as number, from); break;
      case 'sell': run.sell(d.id as number, from); break;
      case 'target': run.setTarget(d.id as number, d.t as never, from); break;
      case 'route': run.setRoute(d.id as number, d.route as number, from); break;
      case 'aim': run.setAim(d.id as number, d.aim as { path: number; p: number; l: number }, from); break;
      case 'gadget': run.placeGadget(d.kind as never, d.p as number, d.l as number, from, (d.path as number) ?? 0); break;
      case 'gsell': run.sellGadget(d.id as number, from); break;
      case 'clear': run.clearObstacle(d.i as number, from); break;
      case 'hero': run.placeHero(d.id as never, d.slot as number, from); break;
      case 'hpath': run.heroPath(d.id as number, d.path as never, from); break;
      case 'ability': run.useAbility(d.id as number, d.k as 0 | 1, from); break;
      case 'go': scene()?.tdStartWave(); break;
      case 'gift': this.gift(from, d.to as string, d.amount as number); break;
    }
    this.dirty = true;
  }
  /** Send `amount` of your cash to a teammate (host applies it; guests ask the host). */
  gift(from: string, to: string, amount: number) {
    if (!this.isHost) { this.room?.send('act', { kind: 'gift', to, amount }, this.hostId); return; }
    const a = run.player(from), b = run.player(to);
    if (!a || !b || b.out || a === b) return;
    const n = Math.max(0, Math.min(a.cash, amount));
    a.cash -= n; b.cash += n;
    run.emit('change');
  }
  /** Ask the others to remove a player: 'split' (dropped player: shares out their things, no coming back) or 'kick'
   * (connected player: kicked, the rest claim their things). Passes with a majority of the other connected players. */
  vote(kind: VoteKind, target: string, yes = true) {
    if (this.isHost) this.onVote(run.me, kind, target, yes); else this.room?.send('vote', { kind, target, yes }, this.hostId);
  }
  private onVote(from: string, kind: VoteKind, target: string, yes: boolean) {
    const p = run.player(target);
    if (!p || p.out || from === target) return;
    const connected = new Set(this.peers.map((x) => x.id));
    if (kind === 'split' && connected.has(target)) return;   // only for players who dropped out
    const voters = run.inGame.filter((x) => x.id !== target && connected.has(x.id)).map((x) => x.id);
    const key = `${kind}:${target}`;
    const v = this.votes[key] ?? { kind, target, yes: [], need: Math.floor(voters.length / 2) + 1 };
    v.yes = yes ? [...new Set([...v.yes, from])] : v.yes.filter((x) => x !== from);
    v.need = Math.floor(voters.length / 2) + 1;
    this.votes = { ...this.votes, [key]: v };
    if (v.yes.filter((x) => voters.includes(x)).length >= v.need) {
      delete this.votes[key];
      if (kind === 'kick') this.room?.send('kicked', {}, target);
      run.removePlayer(target, kind === 'kick' ? 'vote-kick' : 'vote-split');
      log('event', `co-op: ${p.name} removed by vote (${kind})`);
    }
    this.room?.send('votes', this.votes);
    this.dirty = true;
    this.changed();
  }
  private sendState() { if (run.s && this.room) { this.room.send('state', run.s); this.lastState = performance.now(); this.dirty = false; } }

  /** Who's connected changed: the host marks drop-outs and returns; a guest who is now first in line takes over. */
  private onPresence() {
    const r = this.room;
    if (!r) return;
    this.checkPromote();
    if (this.isHost && run.coop && run.s) {
      const here = new Set(r.peers.map((p) => p.id));
      for (const p of run.s.players) {
        if (p.out || p.id === run.me) continue;
        if (!here.has(p.id)) run.disconnected(p.id);
        else if (p.dcAt) { run.reconnected(p.id); this.dirty = true; }
      }
      // votes about players who came back (or left) no longer apply
      for (const [k, v] of Object.entries(this.votes)) if ((v.kind === 'split' && here.has(v.target)) || (v.kind === 'kick' && !here.has(v.target))) delete this.votes[k];
    }
    if (this.isHost && !run.coop) { this.room?.send('lobby', this.lobby); }
    this.changed();
  }
  /** A guest takes over the game only once the old host has really gone quiet (HOST_GRACE without a word from them),
   * not when presence drops them for a moment. */
  private checkPromote() {
    const host = this.isHost;
    if (host && !this.wasHost && run.coop && run.mirror) {
      log('event', `co-op: the host went quiet; taking over room ${this.room?.code}`);
      scene()?.coopPromote();
      this.sendState();
    }
    this.wasHost = host;
  }
  private tick() {
    const r = this.room;
    if (!r || r.status !== 'joined') return;
    r.touch();
    this.checkPromote();
    if (!this.isHost || !run.coop || !run.s) return;
    const sc = scene(), now = performance.now();
    if (sc) {
      sc.onBanner = (t, s, m, h) => r.send('banner', { t, s, m, h });
      const fast = sc.tdInfo().phase === 'wave';
      if (now - this.lastSnap >= (fast ? 120 : 500)) { r.send('snap', sc.coopSnap()); this.lastSnap = now; }
    }
    if ((this.dirty && now - this.lastState > 300) || now - this.lastState > 2000) this.sendState();
    run.checkTimeouts();
  }
}
export const coop = new Coop();
