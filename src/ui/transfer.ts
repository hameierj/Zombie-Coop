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

/** Pulls the code out of whatever was pasted. Sharing and messaging apps add things around it (the share sheet's
 *  title "Zombie Co-op save" on a line before it, quotes, "Sent from my iPhone" after it), break it into lines, or slip
 *  in invisible characters, so the code is found by its tag anywhere in the text and only base64 characters after the
 *  tag are kept (URL-safe - and _ are read as + and /). Returns null when there is no tag at all. `ends` lists where
 *  each line or word break fell, so a reader can drop words someone added after the code. */
export function cleanCode(text: string): { tag: string; body: string; ends: number[] } | null {
  const m = /ZC1([zr]):/i.exec(text);
  if (!m) return null;
  const tag = 'ZC1' + m[1].toLowerCase() + ':';
  const rest = text.slice(m.index + m[0].length).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/-/g, '+').replace(/_/g, '/');
  let body = '';
  const ends: number[] = [];
  for (const ch of rest) {
    if (/[A-Za-z0-9+/]/.test(ch)) body += ch;
    else if (ch === '=') continue;
    else if (/\s/.test(ch)) { if (body && ends[ends.length - 1] !== body.length) ends.push(body.length); }
    else if (body) break; // a closing quote or other punctuation ends the code
  }
  return { tag, body, ends };
}
const pad = (s: string) => { if (s.length % 4 === 1) s = s.slice(0, -1); return s + '='.repeat((4 - (s.length % 4)) % 4); };

/** Reads a code; throws with a message the player can understand. */
export async function readCode(code: string): Promise<{ at: number; keys: Record<string, string> }> {
  const c = cleanCode(code);
  if (!c || !c.body) {
    if (/^\s*eyJ/.test(code)) throw new Error('That is a save code from Zombie Idle, the original game. Co-op has its own progress: use Settings → Get save code in Zombie Co-op on your other device.');
    throw new Error('That isn\'t a save code (it should start with ZC1z:). Copy the whole code and try again.');
  }
  // The whole thing first, then without the last few words in case something was added after the code.
  const tries = [c.body, ...c.ends.slice(-8).reverse().map((n) => c.body.slice(0, n))];
  let bytes: Uint8Array | null = null;
  if (c.tag === GZ && typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to open that code. Update iOS / your browser and try again.');
  for (const t of tries) {
    try {
      const raw = unb64(pad(t));
      bytes = c.tag === GZ ? await pipe(raw, new DecompressionStream('gzip')) : raw;
      JSON.parse(new TextDecoder().decode(bytes));
      break;
    } catch { bytes = null; }
  }
  if (!bytes) throw new Error(`That code is cut short or damaged (${c.body.length.toLocaleString('en-US')} characters arrived). Copy the whole code and try again; the Copy button copies all of it.`);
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
