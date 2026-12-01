// Co-op networking: rooms on Supabase Realtime. A room is a broadcast channel named by a 4-letter code; presence says
// who's in it. Nothing is written to the database (broadcast and presence never touch tables).
//
// Model: host-authoritative. The host's phone runs the game; everyone else sends actions to it and draws the snapshots
// it broadcasts. The host is the connected player who joined the room first (presence order), so when the host drops
// out, the next player takes over automatically.
import { createClient, type RealtimeChannel } from '@supabase/supabase-js';

const SUPA_URL = 'https://yeigxhkozedgymktunkj.supabase.co';
const SUPA_KEY = 'sb_publishable_LYuhi1OSn4qsiUNAQ_4znw_L1zKTwdp';
const ID_KEY = 'zombie-coop-pid', ROOM_KEY = 'zombie-coop-room';
export const MAX_PLAYERS = 4;
/** A disconnected player has this long to come back before their cash and soldiers are shared out. */
export const REJOIN_MS = 5 * 60 * 1000;

let client: ReturnType<typeof createClient> | null = null;
export const supa = () => (client ??= createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 30 } } }));

/** This device's player id (kept, so a rejoin is recognised as the same player). */
export function myId() {
  try { let v = localStorage.getItem(ID_KEY); if (!v) { v = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem(ID_KEY, v); } return v; } catch { return 'p' + Math.random().toString(36).slice(2, 10); }
}
/** The last room this device was in (for "Rejoin"). */
export function lastRoom(): { code: string; at: number } | null {
  try { const r = JSON.parse(localStorage.getItem(ROOM_KEY) ?? 'null'); return r && Date.now() - r.at < REJOIN_MS ? r : null; } catch { return null; }
}
const rememberRoom = (code: string | null) => { try { if (code) localStorage.setItem(ROOM_KEY, JSON.stringify({ code, at: Date.now() })); else localStorage.removeItem(ROOM_KEY); } catch { /* ignore */ } };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I/O, to avoid mix-ups when reading a code out
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

export interface Peer { id: string; name: string; at: number; /** Knowledge perks this player has on (co-op: their own soldiers get them). */ know?: string[] }
type Handler = (payload: any, from: string) => void;   // eslint-disable-line @typescript-eslint/no-explicit-any

export class Room {
  code = '';
  me: Peer;
  peers: Peer[] = [];
  status: 'idle' | 'joining' | 'joined' | 'closed' | 'error' = 'idle';
  error = '';
  private ch: RealtimeChannel | null = null;
  private handlers = new Map<string, Handler[]>();
  private changeFns: (() => void)[] = [];
  constructor(name: string) { this.me = { id: myId(), name, at: Date.now() }; }

  /** The host: the connected player who has been in the room longest. */
  get hostId() { return [...this.peers].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))[0]?.id ?? this.me.id; }
  get isHost() { return this.hostId === this.me.id; }
  onChange(fn: () => void) { this.changeFns.push(fn); }
  on(evt: string, fn: Handler) { const l = this.handlers.get(evt) ?? []; l.push(fn); this.handlers.set(evt, l); }
  private changed() { for (const f of this.changeFns) f(); }

  /** Join (or create) room `code`. Resolves once presence is live; rejects if the room is full. */
  async join(code: string, joinedAt = this.me.at) {
    this.leave();
    this.code = code.toUpperCase();
    this.me.at = joinedAt;
    this.status = 'joining'; this.changed();
    const ch = supa().channel(`zombie-coop-room-${this.code}`, { config: { broadcast: { self: false, ack: false }, presence: { key: this.me.id } } });
    this.ch = ch;
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState<Peer>();
      this.peers = Object.values(st).map((l) => l[0]).filter(Boolean).map((p) => ({ id: p.id, name: p.name, at: p.at }));
      this.changed();
    });
    ch.on('broadcast', { event: '*' }, ({ event, payload }) => {
      const p = payload as { from: string; to?: string; data: unknown };
      if (p.to && p.to !== this.me.id) return;
      for (const h of this.handlers.get(event) ?? []) h(p.data, p.from);
    });
    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('Could not reach the co-op server')), 12000);
      ch.subscribe(async (s) => {
        if (s === 'SUBSCRIBED') { window.clearTimeout(t); await ch.track(this.me); resolve(); }
        else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { window.clearTimeout(t); reject(new Error('Could not reach the co-op server')); }
      });
    }).catch((e) => { this.status = 'error'; this.error = (e as Error).message; this.changed(); throw e; });
    this.status = 'joined';
    rememberRoom(this.code);
    this.changed();
  }
  /** Send to everyone (or one player). */
  send(event: string, data: unknown, to?: string) {
    if (!this.ch || this.status !== 'joined') return;
    void this.ch.send({ type: 'broadcast', event, payload: { from: this.me.id, to, data } });
  }
  leave(forget = false) {
    if (this.ch) { void this.ch.untrack(); void supa().removeChannel(this.ch); this.ch = null; }
    this.peers = [];
    this.status = 'closed';
    if (forget) rememberRoom(null);
    this.changed();
  }
  /** Keep the "rejoin" memory fresh while playing. */
  touch() { if (this.status === 'joined') rememberRoom(this.code); }
}
