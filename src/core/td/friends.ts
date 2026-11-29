// Friends: a friend code per player, requests and the friend list (stored in Supabase: coop_profiles / coop_friends,
// set up by supabase/coop_friends.sql), plus who's online and invites to a room (Realtime presence and broadcast on one
// shared channel, so those need no tables).
//
// There are no accounts: this device's player id (net.ts) and a random secret kept in the browser identify the player.
// The tables are locked; every read and write goes through database functions that check the secret.
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supa, myId } from './net.ts';

const SECRET_KEY = 'zombie-coop-secret';
type RpcResult = { data: unknown; error: { code?: string; message: string } | null };
/** Call one of the coop_* database functions (the client is untyped, so its rpc() doesn't know their arguments). */
const rpc = (fn: string, args: Record<string, unknown>) => (supa() as unknown as { rpc(f: string, a: Record<string, unknown>): PromiseLike<RpcResult> }).rpc(fn, args);
function secret() {
  try {
    let v = localStorage.getItem(SECRET_KEY);
    if (!v) { const b = new Uint8Array(16); crypto.getRandomValues(b); v = [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem(SECRET_KEY, v); }
    return v;
  } catch { return 'no-storage-' + myId() + '-secret'; }
}

export interface Friend { id: string; code: string; name: string; level: number; lastSeen: number; status: 'pending' | 'accepted'; incoming: boolean }
export interface Invite { from: string; name: string; code: string; at: number }
type State = 'idle' | 'loading' | 'ready' | 'setup' | 'offline';

class Friends {
  /** This player's friend code ('' until signed in). */
  code = '';
  list: Friend[] = [];
  state: State = 'idle';
  /** Who's online right now (by player id): their name and the lobby they're in, if any. */
  online = new Map<string, { name: string; room?: string }>();
  invites: Invite[] = [];
  private ch: RealtimeChannel | null = null;
  private me = { name: 'Player', room: undefined as string | undefined };
  private fns: (() => void)[] = [];
  private lastSync = 0;
  onChange(fn: () => void) { this.fns.push(fn); }
  private changed() { for (const f of this.fns) f(); }

  get friends() { return this.list.filter((f) => f.status === 'accepted'); }
  get requests() { return this.list.filter((f) => f.status === 'pending' && f.incoming); }
  get sent() { return this.list.filter((f) => f.status === 'pending' && !f.incoming); }
  get onlineFriends() { return this.friends.filter((f) => this.online.has(f.id)); }

  /** Sign in (makes the profile the first time) and load the list. Quietly does nothing if it ran in the last 20 s. */
  async sync(name: string, level: number, force = false) {
    if (!force && Date.now() - this.lastSync < 20000 && this.state === 'ready') return;
    this.lastSync = Date.now();
    if (this.state !== 'ready') { this.state = 'loading'; this.changed(); }
    const id = myId(), sec = secret();
    const me = await rpc('coop_me', { p_id: id, p_secret: sec, p_name: name, p_level: level });
    if (me.error) { this.state = /function|schema cache|PGRST202|42883|404/i.test(`${me.error.code} ${me.error.message}`) ? 'setup' : 'offline'; this.changed(); return; }
    this.code = String(me.data ?? '');
    await this.load();
  }
  private async load() {
    const r = await rpc('coop_friend_list', { p_id: myId(), p_secret: secret() });
    if (r.error) { this.state = 'offline'; this.changed(); return; }
    this.list = (r.data as { id: string; code: string; name: string; level: number; last_seen: string; status: 'pending' | 'accepted'; incoming: boolean }[])
      .map((x) => ({ id: x.id, code: x.code, name: x.name, level: x.level, lastSeen: Date.parse(x.last_seen), status: x.status, incoming: x.incoming }));
    this.state = 'ready';
    this.changed();
  }
  /** Send a request by friend code. Returns what happened, as a line to show. */
  async add(code: string) {
    code = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) return 'Friend codes are 6 letters and numbers.';
    const r = await rpc('coop_friend_add', { p_id: myId(), p_secret: secret(), p_code: code });
    if (r.error) return 'Could not reach the server. Try again in a moment.';
    await this.load();
    return ({ sent: `Request sent to ${code}.`, accepted: 'They had asked you too: you are now friends!', already: 'You already sent them a request.', 'not-found': `No player has the code ${code}.`, self: "That's your own code!", limit: 'Your friend list is full.' } as Record<string, string>)[String(r.data)] ?? 'Done.';
  }
  async answer(other: string, accept: boolean) { await rpc('coop_friend_answer', { p_id: myId(), p_secret: secret(), p_other: other, p_accept: accept }); await this.load(); }
  async remove(other: string) { await rpc('coop_friend_remove', { p_id: myId(), p_secret: secret(), p_other: other }); await this.load(); }

  /** Join the online channel (once) and say who you are and which lobby you're in. */
  presence(name: string, room?: string) {
    if (this.ch && this.me.name === name && this.me.room === room) return;
    this.me = { name, room };
    if (!this.ch) {
      const ch = supa().channel('zombie-coop-online', { config: { broadcast: { self: false, ack: false }, presence: { key: myId() } } });
      this.ch = ch;
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState() as Record<string, { name?: string; room?: string }[]>;
        this.online = new Map(Object.entries(st).filter(([k]) => k !== myId()).map(([k, v]) => [k, { name: v[0]?.name ?? 'Player', room: v[0]?.room || undefined }]));
        this.changed();
      });
      ch.on('broadcast', { event: 'invite' }, ({ payload }) => {
        const p = payload as { to: string; from: string; name: string; code: string };
        if (p.to !== myId() || !this.friends.some((f) => f.id === p.from)) return;   // only invites from friends
        this.invites = [...this.invites.filter((i) => i.from !== p.from), { from: p.from, name: p.name, code: p.code, at: Date.now() }];
        this.changed();
      });
      ch.subscribe((s) => { if (s === 'SUBSCRIBED') void ch.track({ name: this.me.name, room: this.me.room ?? '' }); });
    } else void this.ch.track({ name, room: room ?? '' });
  }
  invite(to: string, code: string) { void this.ch?.send({ type: 'broadcast', event: 'invite', payload: { to, from: myId(), name: this.me.name, code } }); }
  dismiss(from: string) { this.invites = this.invites.filter((i) => i.from !== from); this.changed(); }
}
export const friends = new Friends();
