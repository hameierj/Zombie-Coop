// Moving a save between devices (owner 2026-12-02): every `zombie-coop-` key in this browser's storage is packed into
// one text code (JSON, gzipped where the browser can, base64). Copy or share it on the old device, paste it on the
// new one. Only `zombie-coop-` keys are ever read or written; the live game's `zombie-idle-` saves are never touched.

const PREFIX = 'zombie-coop-';
/** Keys that belong to this device or this moment, not to the player's progress. */
const SKIP = new Set(['log', 'alive', 'fps-stable', 'room', 'online', 'save-v4'].map((k) => PREFIX + k));
const GZ = 'ZC1z:', RAW = 'ZC1r:';

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function pipe(data: Uint8Array, t: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer());
}

function collect(): Record<string, string> {
  const o: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX) && !SKIP.has(k)) o[k] = localStorage.getItem(k) ?? '';
  }
  return o;
}

/** This device's save as a code. */
export async function exportCode(): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, at: Date.now(), keys: collect() }));
  if (typeof CompressionStream !== 'undefined') return GZ + b64(await pipe(json, new CompressionStream('gzip')));
  return RAW + b64(json);
}

/** Reads a code; throws with a message the player can understand. */
export async function readCode(code: string): Promise<{ at: number; keys: Record<string, string> }> {
  const c = code.replace(/\s+/g, '');
  let bytes: Uint8Array;
  try {
    if (c.startsWith(GZ)) {
      if (typeof DecompressionStream === 'undefined') throw new Error('old');
      bytes = await pipe(unb64(c.slice(GZ.length)), new DecompressionStream('gzip'));
    } else if (c.startsWith(RAW)) bytes = unb64(c.slice(RAW.length));
    else throw new Error('bad');
  } catch (e) {
    throw new Error((e as Error).message === 'old' ? 'This browser is too old to open that code. Update iOS / your browser and try again.' : 'That isn\'t a save code. Copy the whole code and try again.');
  }
  let d: { v?: number; at?: number; keys?: Record<string, string> };
  try { d = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('That code is damaged or cut short. Copy the whole code and try again.'); }
  if (d.v !== 1 || !d.keys || typeof d.keys !== 'object') throw new Error('That code is damaged or from a newer version of the game.');
  const keys: Record<string, string> = {};
  for (const [k, v] of Object.entries(d.keys)) if (k.startsWith(PREFIX) && !SKIP.has(k) && typeof v === 'string') keys[k] = v;
  if (!keys[PREFIX + 'td-profile']) throw new Error('That code has no progress in it.');
  return { at: d.at ?? 0, keys };
}

/** Replaces this device's progress with the code's (this device's own settings like graphics stay unless the code has them). */
export function applyKeys(keys: Record<string, string>) {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX) && !SKIP.has(k)) old.push(k); }
  for (const k of old) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v);
}

/** A one-line summary of a save's profile for the confirm step. */
export function describe(keys: Record<string, string>): string {
  try {
    const p = JSON.parse(keys[PREFIX + 'td-profile']);
    const bits: string[] = [];
    if (p.xp !== undefined) bits.push(`${Number(p.xp).toLocaleString('en-US')} XP`);
    if (Array.isArray(p.wins)) bits.push(`${p.wins.length} medal${p.wins.length === 1 ? '' : 's'}`);
    const best = Math.max(0, ...Object.values(p.best ?? {}).map(Number)); if (best) bits.push(`best wave ${best}`);
    return bits.join(' · ');
  } catch { return ''; }
}
