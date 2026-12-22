import './fonts.css';
import './styles.css';
import { AudioEngine, type FftBands } from './audio';
import { Game, renderAttract } from './game';
import { hpPipsHtml, rankColor } from './hud';
import { SFX_NAMES } from './sfxList';
import { H, W } from './config';
import type { ActionKind, Analysis, Beatmap, DeathInfo, Results, Settings } from './types';

type Phase = 'loading' | 'title' | 'playing' | 'paused' | 'dead' | 'victory';

interface BestRun {
  score: number;
  rank: string;
  accuracy: number;
}

const SETTINGS_KEY = 'fotb-forged-in-ember-settings-v1';
const BEST_KEY = 'fotb-forged-in-ember-best-v1';

const $id = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const canvas = $id<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d', { alpha: false })!;
const stage = $id('stage');
const overlay = $id('overlay');

const audio = new AudioEngine();
let map: Beatmap | null = null;
let analysis: Analysis | null = null;
let game: Game | null = null;

let phase: Phase = 'loading';
let settings: Settings = { music: 80, sfx: 85, offset: 0 };
let best: BestRun | null = null;
let attractT = 0;
let renderScale = 1;
let lastQ = 0;
let loadingDone = false;

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */

function loadSettings(): void {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      settings = {
        music: clampNum(Number(s.music ?? 80), 0, 100),
        sfx: clampNum(Number(s.sfx ?? 85), 0, 100),
        offset: clampNum(Number(s.offset ?? 0), -150, 150),
      };
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw) best = JSON.parse(raw) as BestRun;
  } catch {
    /* ignore */
  }
}

function clampNum(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
}

function saveSettings(): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

function syncSettingsUI(): void {
  document.querySelectorAll<HTMLInputElement>('input[data-setting]').forEach((inp) => {
    const key = inp.dataset.setting as keyof Settings;
    inp.value = String(settings[key]);
  });
  document.querySelectorAll<HTMLElement>('[data-display]').forEach((out) => {
    const key = out.dataset.display as keyof Settings;
    const v = settings[key];
    if (key === 'offset') out.textContent = `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} ms`;
    else out.textContent = String(v);
  });
}

function applyAudioSettings(): void {
  audio.setMusicVolume(settings.music / 100);
  audio.setSfxVolume(settings.sfx / 100);
  audio.setOffset(settings.offset);
}

function bindSettings(): void {
  document.querySelectorAll<HTMLInputElement>('input[data-setting]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.setting as keyof Settings;
      const v = Number(inp.value);
      if (key === 'offset') settings.offset = clampNum(v, -150, 150);
      else settings[key] = clampNum(v, 0, 100);
      syncSettingsUI();
      applyAudioSettings();
      saveSettings();
      if (key !== 'offset' && audio.ctx?.state === 'running') {
        audio.playSfx(key === 'sfx' ? 'slash_1' : 'ui_tick', { gain: key === 'sfx' ? 0.5 : 0.5 });
      }
    });
  });
}

function updateTitleBest(): void {
  const el = $id('title-best');
  if (!best) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML = `Best Run <span class="dot">·</span> <b>Rank ${best.rank}</b> <span class="dot">·</span> ${best.score.toLocaleString('en-US')} pts <span class="dot">·</span> ${best.accuracy.toFixed(1)}%`;
}

function saveBest(res: Results): void {
  if (!best || res.score > best.score) {
    best = { score: res.score, rank: res.rank, accuracy: res.accuracy };
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
    } catch {
      /* ignore */
    }
    updateTitleBest();
  }
}

/* ------------------------------------------------------------------ */
/*  Screens                                                            */
/* ------------------------------------------------------------------ */

const SCREENS = ['screen-loading', 'screen-title', 'screen-pause', 'screen-death', 'screen-results'] as const;
type ScreenId = (typeof SCREENS)[number];

function showScreen(id: ScreenId | null): void {
  for (const s of SCREENS) {
    const el = $id(s);
    if (s === id) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }
  overlay.style.pointerEvents = id ? 'auto' : 'none';
}

function setCanvasFx(mode: 'none' | 'paused' | 'dim'): void {
  canvas.classList.toggle('fx-blur', mode === 'paused');
  canvas.classList.toggle('fx-dim', mode === 'dim');
}

function blurActive(): void {
  const el = document.activeElement as HTMLElement | null;
  if (el && typeof el.blur === 'function') el.blur();
}

function playUi(name: 'ui_click' | 'ui_confirm' | 'ui_back' = 'ui_click'): void {
  if (audio.ctx?.state === 'running') audio.playSfx(name, { gain: 0.6 });
}

/* ------------------------------------------------------------------ */
/*  Stage scaling                                                      */
/* ------------------------------------------------------------------ */

function resize(): void {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const fit = Math.min(vw / W, vh / H);
  stage.style.transform = `translate(-50%, -50%) scale(${fit})`;
  renderScale = fit;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const q = Math.max(1, Math.min(2.6, fit * dpr));
  if (Math.abs(q - lastQ) > 0.015) {
    lastQ = q;
    canvas.width = Math.round(W * q);
    canvas.height = Math.round(H * q);
  }
}

/* ------------------------------------------------------------------ */
/*  Loading                                                            */
/* ------------------------------------------------------------------ */

function setLoading(pct: number, status: string): void {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  $id('loading-fill').style.width = `${p}%`;
  $id('loading-pct').textContent = `${p}%`;
  $id('loading-status').textContent = status;
  $id('loading-bar').setAttribute('aria-valuenow', String(p));
}

async function loadFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  const faces = [
    '700 20px "Cinzel Decorative"', '900 20px "Cinzel Decorative"',
    'italic 500 18px "Cormorant Garamond"', 'italic 600 18px "Cormorant Garamond"',
    '500 16px "Barlow Condensed"', '600 16px "Barlow Condensed"', '700 16px "Barlow Condensed"',
  ];
  await Promise.all(faces.map((f) => document.fonts.load(f).catch(() => undefined)));
  await document.fonts.ready.catch(() => undefined);
}

async function boot(): Promise<void> {
  loadSettings();
  bindSettings();
  syncSettingsUI();
  resize();
  window.addEventListener('resize', resize);

  setLoading(3, 'Unrolling the map of fourteen chapters…');
  await audio.init();
  applyAudioSettings();

  // Load beatmap + analysis
  try {
    const [mRes, aRes] = await Promise.all([fetch('beatmap.json'), fetch('musical_analysis.json')]);
    map = (await mRes.json()) as Beatmap;
    analysis = (await aRes.json()) as Analysis;
  } catch (e) {
    setLoading(0, 'The map could not be read. Reload to try again.');
    throw e;
  }
  setLoading(9, 'Tuning the strings to the tracked beat grid…');

  // Music (decode behind the loading screen)
  await audio.loadMusic(map.song.audio, (f) => {
    setLoading(10 + f * 40, f < 0.95 ? 'Summoning the Iron Maiden…' : 'Decoding four minutes of fire…');
  });
  setLoading(52, 'Sharpening steel and gathering embers…');

  // SFX
  const totalSfx = SFX_NAMES.length;
  await audio.loadSfx(SFX_NAMES, 'sfx/', (done) => {
    setLoading(52 + (done / totalSfx) * 42, done < totalSfx ? `Forging blades & embers (${done}/${totalSfx})…` : 'Polishing the last sparks…');
  });
  setLoading(95, 'Setting the type and lighting the lanterns…');
  await loadFonts();
  setLoading(100, 'The blade is ready.');
  applyAudioSettings();
  updateTitleBest();

  // Create game (hooks refer to phase handlers below)
  game = new Game(map, audio, {
    onDeath: (info) => handleDeath(info),
  });
  game.setBeatTimes(analysis.beatGrid.times);

  await new Promise((r) => setTimeout(r, 380));
  loadingDone = true;
  enterTitle();
}

/* ------------------------------------------------------------------ */
/*  Flow control                                                       */
/* ------------------------------------------------------------------ */

function enterTitle(): void {
  phase = 'title';
  showScreen('screen-title');
  setCanvasFx('none');
  updateTitleBest();
}

async function startRun(): Promise<void> {
  if (!game || !map) return;
  playUi('ui_confirm');
  blurActive();
  await audio.unlock();
  audio.setOffset(settings.offset);
  audio.startMusic();
  game.reset();
  game.setBeatTimes(analysis!.beatGrid.times);
  game.now = Math.max(-0.14, audio.gameTime());
  phase = 'playing';
  showScreen(null);
  setCanvasFx('none');
  audio.playSfx('unsheathe', { gain: 0.65, rate: 1.05 });
}

async function pauseGame(): Promise<void> {
  if (phase !== 'playing' || !game) return;
  phase = 'paused';
  playUi('ui_back');
  game.clearInput();
  const sec = game.currentSection();
  $id('pause-section').textContent = sec.title;
  showScreen('screen-pause');
  setCanvasFx('paused');
  await audio.suspend();
  const resumeBtn = $id('btn-resume');
  resumeBtn.focus({ preventScroll: true });
}

async function resumeGame(): Promise<void> {
  if (phase !== 'paused' || !game) return;
  playUi('ui_click');
  blurActive();
  game.clearInput();
  phase = 'playing';
  showScreen(null);
  setCanvasFx('none');
  await audio.resume();
}

async function returnToTitle(): Promise<void> {
  if (!game) return;
  playUi('ui_back');
  blurActive();
  phase = 'title';
  game.clearInput();
  await audio.unlock();
  audio.stopMusic(0.2);
  enterTitle();
}

function handleDeath(info: DeathInfo): void {
  if (phase !== 'playing') return;
  phase = 'dead';
  const pct = Math.round(info.progress * 100);
  $id('death-progress').textContent = `${pct}%`;
  $id('death-section').textContent = info.sectionTitle;
  $id('death-score').textContent = info.score.toLocaleString('en-US');
  $id('death-combo').textContent = String(info.maxCombo);
  // slight delay so the final hit frame registers before the overlay appears
  window.setTimeout(() => {
    if (phase !== 'dead') return;
    showScreen('screen-death');
    setCanvasFx('dim');
    $id('btn-retry').focus({ preventScroll: true });
  }, 260);
}

function finishRun(): void {
  if (!game || phase !== 'playing') return;
  phase = 'victory';
  const res = game.buildResults(game.now);
  audio.stopMusic(0.05);
  audio.playSfx('victory', { gain: 0.95 });
  fillResults(res);
  saveBest(res);
  showScreen('screen-results');
  setCanvasFx('dim');
  window.setTimeout(() => {
    if (phase === 'victory') $id('btn-replay').focus({ preventScroll: true });
  }, 300);
}

function fillResults(res: Results): void {
  const seal = $id('rank-seal');
  const col = rankColor(res.rank);
  seal.style.setProperty('--rank-color', col.main);
  seal.style.setProperty('--rank-glow', col.glow);
  seal.dataset.rank = res.rank;
  $id('res-rank').textContent = res.rank;
  let title = res.rankTitle;
  if (res.fullCombo && res.hitless) title += ' · Unbroken';
  else if (res.fullCombo) title += ' · Full Combo';
  else if (res.hitless) title += ' · Untouched';
  $id('res-rank-title').textContent = title;
  $id('res-score').textContent = res.score.toLocaleString('en-US');
  $id('res-acc').textContent = `${res.accuracy.toFixed(1)}%`;
  $id('res-combo').textContent = String(res.maxCombo);
  $id('res-hp').textContent = `${res.hp} / 4`;
  $id('res-hp-pips').innerHTML = hpPipsHtml(res.hp, 4);
  $id('res-riposte').textContent = `${res.ripostePerfect + res.riposteGood}`;
  $id('res-rings').textContent = `${res.rings} / ${res.ringsTotal}`;
  $id('res-perfect').textContent = String(res.perfect);
  $id('res-good').textContent = String(res.good);
  $id('res-miss').textContent = String(res.miss);
  // reveal staggered animation
  const panel = document.querySelector('.results-panel');
  if (panel) {
    panel.classList.remove('reveal');
    void (panel as HTMLElement).offsetWidth;
    panel.classList.add('reveal');
  }
}

/* ------------------------------------------------------------------ */
/*  Input                                                              */
/* ------------------------------------------------------------------ */

function codeToAction(code: string): ActionKind | null {
  switch (code) {
    case 'KeyW':
    case 'ArrowUp':
    case 'Space':
      return 'jump';
    case 'KeyJ':
    case 'KeyZ':
      return 'slash';
    case 'KeyK':
    case 'KeyX':
      return 'throw';
    case 'KeyL':
    case 'KeyC':
      return 'guard';
    case 'KeyS':
    case 'ArrowDown':
      return 'slide';
    default:
      return null;
  }
}

const PREVENT_CODES = new Set([
  'KeyW', 'ArrowUp', 'Space', 'KeyJ', 'KeyZ', 'KeyK', 'KeyX', 'KeyL', 'KeyC', 'KeyS', 'ArrowDown',
  'KeyP', 'Escape', 'KeyR', 'Enter',
]);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const code = e.code;
  if (phase === 'loading') return;

  if (phase === 'title') {
    if ((code === 'Enter' || code === 'NumpadEnter') && loadingDone) {
      e.preventDefault();
      void startRun();
    }
    return;
  }

  if (phase === 'playing' && game) {
    if (code === 'KeyP' || code === 'Escape') {
      e.preventDefault();
      void pauseGame();
      return;
    }
    if (code === 'KeyR') {
      e.preventDefault();
      void startRun();
      return;
    }
    const action = codeToAction(code);
    if (action) {
      e.preventDefault();
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        game.queuePress(action, audio.gameTime());
      }
    }
    return;
  }

  if (phase === 'paused') {
    if (code === 'KeyP' || code === 'Escape') {
      e.preventDefault();
      void resumeGame();
    } else if (code === 'KeyR') {
      e.preventDefault();
      void startRun();
    }
    return;
  }

  if (phase === 'dead') {
    if (code === 'KeyR' || code === 'Enter' || code === 'Space') {
      e.preventDefault();
      void startRun();
    } else if (code === 'Escape') {
      e.preventDefault();
      void returnToTitle();
    }
    return;
  }

  if (phase === 'victory') {
    if (code === 'KeyR' || code === 'Enter') {
      e.preventDefault();
      void startRun();
    } else if (code === 'Escape') {
      e.preventDefault();
      void returnToTitle();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (phase !== 'loading' && PREVENT_CODES.has(e.code)) e.preventDefault();
});

// Drop focus when the window loses focus while playing so Space doesn't re-trigger buttons.
window.addEventListener('blur', () => {
  if (phase === 'playing') blurActive();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'playing') void pauseGame();
});

function bindButtons(): void {
  $id('btn-start').addEventListener('click', () => void startRun());
  $id('btn-resume').addEventListener('click', () => void resumeGame());
  $id('btn-pause-restart').addEventListener('click', () => void startRun());
  $id('btn-pause-title').addEventListener('click', () => void returnToTitle());
  $id('btn-retry').addEventListener('click', () => void startRun());
  $id('btn-death-title').addEventListener('click', () => void returnToTitle());
  $id('btn-replay').addEventListener('click', () => void startRun());
  $id('btn-results-title').addEventListener('click', () => void returnToTitle());
  // generic hover ticks
  document.querySelectorAll<HTMLElement>('.btn').forEach((b) => {
    b.addEventListener('pointerenter', () => {
      if (audio.ctx?.state === 'running' && (phase === 'title' || phase === 'paused' || phase === 'dead' || phase === 'victory')) {
        audio.playSfx('ui_tick', { gain: 0.35 });
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Main loop                                                          */
/* ------------------------------------------------------------------ */

let lastTs = performance.now();
const zeroFft: FftBands = { bass: 0, mid: 0, high: 0, level: 0 };

function frame(ts: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  attractT += dt;
  if (phase === 'loading' || !map) {
    return;
  }
  ctx.setTransform(lastQ, 0, 0, lastQ, 0, 0);
  ctx.clearRect(0, 0, W, H);

  if (phase === 'title') {
    const fft = audio.isMusicRunning() ? audio.getFft() : zeroFft;
    // soft synthetic idle pulse for the title backdrop (no audio playing)
    const idle: FftBands = {
      bass: 0.28 + 0.16 * Math.sin(attractT * 1.3) + fft.bass,
      mid: 0.22 + 0.1 * Math.sin(attractT * 2.1 + 1) + fft.mid,
      high: 0.16 + 0.08 * Math.sin(attractT * 3.3) + fft.high,
      level: 0.24,
    };
    renderAttract(ctx, attractT, idle);
    return;
  }

  if (!game) return;
  if (phase === 'playing') {
    const now = audio.gameTime();
    const fft = audio.getFft();
    game.update(now, fft);
    if (phase === 'playing' && !game.gameOver && now >= game.duration + 0.05) {
      finishRun();
    }
    game.draw(ctx);
    return;
  }

  // paused / dead / victory: render the frozen scene (paused gets CSS blur)
  game.draw(ctx);
}

/* ------------------------------------------------------------------ */
/*  Boot                                                               */
/* ------------------------------------------------------------------ */

bindButtons();
showScreen('screen-loading');
requestAnimationFrame(frame);
boot().catch((err) => {
  console.error(err);
  setLoading(0, `Could not wake the forge: ${err instanceof Error ? err.message : String(err)}`);
});

// Debug handle for automated browser verification
(window as unknown as { __fotb?: unknown }).__fotb = {
  get phase() { return phase; },
  get audio() { return audio; },
  get game() { return game; },
  get map() { return map; },
  startRun, pauseGame, resumeGame, returnToTitle,
};
