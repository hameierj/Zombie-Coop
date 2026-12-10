// The start screen (owner 2026-12-10): the painted barricade scene with the painted logo dropping in, then TAP TO START
// (with a summary of your save). Tapping starts the music (the start sting) and the game.
// The battle is paused while it's up, so the title never counts as play time.
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import { game, WAVES } from '../core/state.ts';
import { run, TD } from '../core/td/run.ts';
import * as M from '../core/model.ts';
import { startSting, titleMusic } from '../audio/sfx.ts';

let up = false;
export const titleUp = () => up;

const fmtTime = (sec: number) => { const t = Math.floor(sec), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };

export function showTitle() {
  up = true;
  const s = game.s, fresh = !s.kills && !s.hordes;
  const best = M.bestTier(s.strains);
  const el = document.createElement('div');
  el.id = 'title';
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'Press start');
  el.tabIndex = 0;
  el.innerHTML = `
    <div class="art-bg"><i class="t" style="background-image:url(art/ui/scene-tall.webp)"></i><i class="w" style="background-image:url(art/ui/scene-wide.webp)"></i></div>
    <div class="t-main">
      <div><img class="t-logo-img" src="art/ui/logo.webp" alt="Zombie Co-op" draggable="false"><p class="t-tag">HOLD THE BARRICADE!</p></div>
      <div class="t-foot"><p class="t-start">TAP TO START</p>
      <p class="t-save">${TD ? (run.active ? `CONTINUE · ${run.diff.name.toUpperCase()} · WAVE ${run.s!.wave}` : 'NEW GAME') : ''}${TD ? '' : `${s.prestige?.runs ? `PRESTIGE ${s.prestige.runs} · ` : ''}${fresh ? 'NEW GAME' : `CONTINUE · ${WAVES ? `WAVE ${s.wave?.n ?? 1} · BEST ${s.bestWave ?? 0}` : `TIER ${best} · ${s.hordes} HORDE${s.hordes === 1 ? '' : 'S'}`}${(s.playSec ?? 0) >= 60 ? ` · ${fmtTime(s.playSec)} PLAYED` : ''}`}`}</p></div>
    </div>`;
  document.body.appendChild(el);
  titleMusic();
  // boot → logo (the logo can be skipped to by tapping early)
  let ready = false;
  const showLogo = () => { if (el.classList.contains('t-logo')) return; el.classList.add('t-logo'); window.setTimeout(() => { ready = true; el.classList.add('t-ready'); }, reduce ? 0 : 900); };
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(showLogo, 0);
  const start = (e: Event) => {
    e.preventDefault();
    if (!ready) { showLogo(); return; }
    el.removeEventListener('pointerdown', start); window.removeEventListener('keydown', key);
    startSting();
    el.classList.add('t-go');
    window.setTimeout(() => { up = false; el.remove(); }, 450);
  };
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') start(e); };
  el.addEventListener('pointerdown', start);
  window.addEventListener('keydown', key);
  el.focus();
}
