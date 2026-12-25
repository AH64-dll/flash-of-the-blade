import '../src/fonts.css';
import './base.css';
import './menu.css';
import { Run, clock } from './game';
import { paint, loadArt } from './scene';
import { Sound } from './sound';
import { recording } from './library';
import type { Action, Analysis, Chart, Settings } from './types';

type Phase = 'loading' | 'title' | 'playing' | 'paused' | 'death' | 'victory';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const modal = el<HTMLDialogElement>('options');
const canvas = el<HTMLCanvasElement>('play');
const ctx = canvas.getContext('2d', { alpha: false })!;
const sound = new Sound();
const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
let phase: Phase = 'loading',
  game: Run,
  chart: Chart,
  data: Analysis,
  alt = false,
  busy = false;
let chapterStart = -1;
let settings: Settings = { music: 80, sfx: 85, offset: 0 };
const inputs: Record<string, Action> = {
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyS: 'slide',
  ArrowDown: 'slide',
  KeyJ: 'slash',
  KeyZ: 'slash',
  KeyK: 'throw',
  KeyX: 'throw',
  KeyL: 'parry',
  KeyC: 'parry',
};
const defaults = { ...settings };
const storeKey = 'blade-remake-settings';
function phaseTo(p: Phase) {
  phase = p;
  el('screen-title').classList.toggle('hidden', p !== 'title');
  el('loading').hidden = p !== 'loading';
  el('arena').hidden = p === 'loading' || p === 'title';
  el('intermission').hidden = !['paused', 'death', 'victory'].includes(p);
  el('touch').hidden = !touch || p !== 'playing';
  (document.activeElement as HTMLElement)?.blur();
  if (!el('intermission').hidden) el('proceed').focus({ preventScroll: true });
}
function resize() {
  const k = Math.max(1, Math.min(1.65, (el('arena').clientWidth * devicePixelRatio) / 1280));
  canvas.width = Math.round(1280 * k);
  canvas.height = Math.round(720 * k);
  ctx.setTransform(k, 0, 0, k, 0, 0);
}
function icon(id: string, name: string, title: string) {
  el(id)
    .querySelector('use')!
    .setAttribute('href', '#' + name);
  el(id).title = title;
  el(id).setAttribute('aria-label', title);
}
function sync() {
  sound.mix(settings);
  for (const s of document.querySelectorAll<HTMLInputElement>('[data-setting]')) {
    const key = s.dataset.setting as keyof Settings;
    s.value = String(settings[key]);
    s.parentElement!.querySelector('output')!.textContent = s.value + (key === 'offset' ? ' ms' : '%');
  }
  icon('mute', sound.muted ? 'quiet' : 'sound', sound.muted ? 'Unmute' : 'Mute');
  try {
    localStorage.setItem(storeKey, JSON.stringify(settings));
  } catch {}
}
function panel(p: 'paused' | 'death' | 'victory') {
  phaseTo(p);
  const g = game;
  const done = p === 'victory',
    pause = p === 'paused';
  el('location').textContent =
    (g.rehearsing ? 'Rehearsal · ' : '') +
    g.section.name +
    '   ·   ' +
    clock(g.now) +
    '   /   ' +
    clock(chart.duration);
  el('result').textContent = pause
    ? 'Paused'
    : done
      ? g.rehearsing
        ? 'Rehearsal'
        : 'Victory'
      : 'Fallen';
  if (done) el('result').insertAdjacentHTML('beforeend', ' <b>' + g.rank + '</b>');
  const rows = done
    ? {
        Score: g.score.toLocaleString('en-US'),
        'Max combo': g.best,
        Accuracy: g.accuracy.toFixed(1) + '%',
        Health: g.rehearsing ? 'Free' : g.hp + ' / 4',
        Perfect: g.perfect,
        Good: g.good,
        Miss: g.miss,
        Rings: g.collected + ' / ' + g.ringCount,
        'High paths': g.routes,
        Counters: g.counters,
        'Seals won': g.sealsWon,
        'Seals used': g.sealsSpent,
      }
    : pause
      ? {}
      : {
          Progress: ((100 * g.now) / chart.duration).toFixed(1) + '%',
          Score: g.score,
          'Max combo': g.best,
          Miss: g.miss,
        };
  el('stats').innerHTML = Object.entries(rows)
    .map(([key, val]) => '<div>' + key + '<strong>' + val + '</strong></div>')
    .join('');
  el('pause-settings').hidden = !pause;
  el('restart').hidden = !pause;
  el('proceed').textContent = pause ? 'Resume' : done ? 'Replay' : 'Retry';
}
async function start() {
  if (busy || phase === 'loading' || modal.open) return;
  busy = true;
  try {
    await sound.ctx.resume();
    game = new Run(chart, sound);
    if (chapterStart >= 0) game.rehearse(chapterStart);
    phaseTo('playing');
    resize();
    sound.start(game.from);
  } finally {
    busy = false;
  }
}
function pause() {
  if (phase !== 'playing') return;
  game.releaseJump(sound.time);
  void sound.ctx.suspend();
  panel('paused');
}
async function resume() {
  if (phase !== 'paused') return;
  await sound.ctx.resume();
  if (phase === 'paused') {
    phaseTo('playing');
    sound.play('ui_back', 0.38);
  }
}
function title() {
  chapterStart = -1;
  sound.stop();
  if (sound.ctx.state === 'suspended') void sound.ctx.resume();
  phaseTo('title');
  const best = el('title-best');
  try {
    best.textContent = localStorage.getItem('blade-remake-best');
    best.hidden = !best.textContent;
  } catch {}
}
function frame() {
  requestAnimationFrame(frame);
  if (phase !== 'playing') return;
  const now = sound.time;
  game.update(now);
  paint(ctx, game, sound.tick(data), alt, touch);
  if (game.dead || (game.victory && sound.playhead >= chart.duration)) {
    sound.stop();
    sound.play(game.dead ? 'death' : 'victory');
    panel(game.dead ? 'death' : 'victory');
    if (game.victory && !game.rehearsing) {
      try {
        if (game.score > Number(localStorage.getItem('blade-remake-high'))) {
          localStorage.setItem('blade-remake-high', String(game.score));
          localStorage.setItem(
            'blade-remake-best',
            'Best run   ·   ' + game.rank + '   ·   ' + game.score.toLocaleString('en-US'),
          );
        }
      } catch {}
    }
  }
}
const remember = el<HTMLInputElement>('remember-song');
const status = el('file-status');
const storageNote = el('storage-note');
let saved = false;
let playingSaved = false;
function showSong() {
  el('mode').textContent = sound.hasSong ? 'Song loaded' : 'Practice cues';
  el('track-button').querySelector('span')!.textContent = sound.hasSong ? 'Song ready' : 'Load song';
  el('forget-song').hidden = !saved;
  el('restore-song').hidden = !saved || playingSaved;
  storageNote.textContent = saved
    ? 'Saved in this browser. Check the box to replace the saved copy.'
    : 'Save a local copy to load automatically next time.';
  remember.checked = false;
}
function loadingSong(active: boolean) {
  busy = active;
  modal
    .querySelectorAll<HTMLButtonElement>('#music-pane button, #music-pane input, #close-dialog')
    .forEach((b) => (b.disabled = active));
}
async function restoreSong() {
  loadingSong(true);
  try {
    const song = await recording();
    saved = !!song;
    if (song) {
      if (phase === 'loading') el('load-info').textContent = 'Loading your saved song';
      await sound.choose(song, data);
      playingSaved = true;
      status.textContent = 'Ready to play · Saved on this device';
      if (modal.open) modal.close();
    } else if (modal.open) status.textContent = 'No saved song found in this browser.';
  } catch {
    status.textContent = saved
      ? 'Could not read the saved copy. Choose the file again.'
      : 'Local storage unavailable. You can still choose a file for this session.';
  } finally {
    showSong();
    loadingSong(false);
  }
}
function bindSoundtrack() {
  const file = el<HTMLInputElement>('song-file');
  el('browse').onclick = () => file.click();
  el('restore-song').onclick = () => void restoreSong();
  el('practice').onclick = () => {
    sound.clear();
    playingSaved = false;
    status.textContent = '';
    showSong();
    modal.close();
  };
  el('forget-song').onclick = async () => {
    loadingSong(true);
    try {
      await recording(null);
      saved = false;
      if (playingSaved) sound.clear();
      playingSaved = false;
      showSong();
      status.textContent = 'The saved copy was removed from this browser.';
    } catch {
      status.textContent =
        'Removal failed. Clear this site’s data in your browser to remove the saved copy.';
    } finally {
      loadingSong(false);
    }
  };
  file.onchange = async () => {
    const input = file.files?.[0];
    if (!input || busy) return;
    loadingSong(true);
    file.value = '';
    status.textContent = 'Decoding and checking the beat alignment…';
    try {
      await sound.choose(input, data);
      playingSaved = false;
      status.textContent = 'Ready to play · ' + input.name;
      if (remember.checked) {
        try {
          status.textContent = 'Saving to this browser…';
          await recording(new Blob([await input.arrayBuffer()], { type: input.type }));
          saved = playingSaved = true;
          status.textContent = 'Ready to play · Saved on this device';
        } catch {
          showSong();
          status.textContent = 'Ready for this session. The browser could not save this file.';
          return;
        }
      }
      showSong();
      modal.close();
    } catch (e) {
      status.textContent =
        e instanceof DOMException ? 'Unable to read this file. Try MP3 or WAV.' : (e as Error).message;
    } finally {
      loadingSong(false);
    }
  };
}
function bind() {
  el('pause-settings').append(document.querySelector('.audio-settings')!.cloneNode(true));
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || '{}');
    for (const key of Object.keys(settings) as (keyof Settings)[]) {
      if (Number.isFinite(saved[key]))
        settings[key] = Math.min(
          key === 'offset' ? 150 : 100,
          Math.max(key === 'offset' ? -150 : 0, saved[key]),
        );
    }
  } catch {}
  sync();
  document.querySelectorAll<HTMLInputElement>('[data-setting]').forEach((inp) => {
    inp.oninput = () => {
      const key = inp.dataset.setting as keyof Settings;
      settings[key] = Number(inp.value);
      if (key !== 'offset') sound.muted = false;
      sync();
    };
    inp.onchange = () => {
      if (inp.dataset.setting === 'sfx') sound.play('slash_1');
    };
  });
  el('reset-settings').onclick = () => {
    settings = { ...defaults };
    sound.muted = false;
    sync();
    sound.play('ui_confirm');
  };
  el('btn-start').onclick = () => void start();
  el('proceed').onclick = () => void (phase === 'paused' ? resume() : start());
  el('restart').onclick = () => void start();
  el('leave').onclick = title;
  el('mute').onclick = async () => {
    await sound.ctx.resume();
    sound.muted = !sound.muted;
    sync();
    sound.play('ui_click');
  };
  el('fullscreen').hidden = !document.fullscreenEnabled;
  el('fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  };
  document.onfullscreenchange = () =>
    icon(
      'fullscreen',
      document.fullscreenElement ? 'shrink' : 'expand',
      document.fullscreenElement ? 'Exit full screen' : 'Full screen',
    );
  el('close-dialog').onclick = () => modal.close();
  modal.onclose = () => {
    sound.play('ui_back', 0.4);
    (document.activeElement as HTMLElement)?.blur();
  };
  modal.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  modal.onclick = (e) => {
    if (busy) return;
    if (e.target === modal) {
      const b = modal.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        modal.close();
    }
  };
  document.querySelectorAll<HTMLElement>('[data-open]').forEach((button) => {
    button.onclick = () => {
      void sound.ctx.resume().then(() => sound.play('ui_click'));
      const tab = button.dataset.open!;
      el('options-title').textContent =
        tab === 'music'
          ? 'Soundtrack'
          : tab === 'settings'
            ? 'Sound settings'
            : tab === 'chapters'
              ? 'Chapter rehearsal'
              : 'Controls';
      for (const p of ['controls', 'music', 'chapters', 'settings']) el(p + '-pane').hidden = tab !== p;
      modal.showModal();
    };
  });
  bindSoundtrack();
  document.onkeydown = (e) => {
    if (modal.open || phase === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat) {
      if (inputs[e.code]) e.preventDefault();
      return;
    }
    if (phase === 'title' || phase === 'victory' || phase === 'death') {
      if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        void start();
      }
      if (phase !== 'title' && e.code === 'KeyR') void start();
      if (phase !== 'title' && e.code === 'Escape') title();
      return;
    }
    if (e.code === 'KeyR') {
      e.preventDefault();
      void start();
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (phase === 'paused') void resume();
      else pause();
      return;
    }
    const act = inputs[e.code];
    if (phase === 'playing' && act) {
      e.preventDefault();
      if (e.code !== 'Space') alt = ['ArrowDown', 'ArrowUp', 'KeyZ', 'KeyX', 'KeyC'].includes(e.code);
      game.press(act, sound.time);
    }
  };
  document.onkeyup = (e) => {
    if (phase === 'playing' && inputs[e.code] === 'jump') game.releaseJump(sound.time);
  };
  document.querySelectorAll<HTMLElement>('[data-act]').forEach((btn) => {
    btn.onpointerup = btn.onpointercancel = () => {
      if (phase === 'playing' && btn.dataset.act === 'jump') game.releaseJump(sound.time);
    };
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId);
      e.preventDefault();
      if (phase !== 'playing') return;
      const action = btn.dataset.act!;
      if (action === 'pause') pause();
      else game.press(action as Action, sound.time);
    };
  });
  window.onblur = pause;
  document.onvisibilitychange = () => {
    if (document.hidden) pause();
  };
  window.onresize = resize;
  const ash = document.querySelector('.ash')!;
  for (let i = 0; i < 65; i++) {
    const spark = document.createElement('i');
    spark.style.cssText =
      'left:' +
      ((i * 17.53) % 100) +
      '%;animation-duration:' +
      (4 + (i % 9)) +
      's;animation-delay:-' +
      ((i * 0.77) % 11) +
      's';
    ash.append(spark);
  }
}
async function boot() {
  bind();
  const fetchJson = async (path: string) => {
    const r = await fetch(path);
    if (!r.ok) throw new Error('Could not load ' + path);
    return r.json();
  };
  [chart, data] = await Promise.all([
    fetchJson('./score.json'),
    fetchJson('./musical_analysis.json'),
    loadArt(),
    sound.load((f) => {
      el<HTMLProgressElement>('progress').value = 10 + 85 * f;
    }),
    document.fonts.load('600 20px "Barlow Condensed"'),
    document.fonts.load('900 46px "Cinzel Decorative"'),
    document.querySelector('h1 img') instanceof HTMLImageElement
      ? document.querySelector<HTMLImageElement>('h1 img')!.decode()
      : undefined,
  ]);
  await restoreSong();
  chart.chapters.forEach((chapter, i) => {
    const button = document.createElement('button');
    button.innerHTML =
      '<small>' +
      String(i + 1).padStart(2, '0') +
      '</small>' +
      chapter.name +
      '<time>' +
      clock(chapter.start) +
      '</time>';
    button.onclick = () => {
      chapterStart = i;
      modal.close();
      void start();
    };
    el('chapters').append(button);
  });
  el<HTMLProgressElement>('progress').value = 100;
  title();
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  el('load-info').textContent = e.message + ' · Reload to retry';
  console.error(e);
});
if (location.search.includes('verify'))
  Object.assign(window, {
    blade: {
      get game() {
        return game;
      },
      get phase() {
        return phase;
      },
      sound,
      get chart() {
        return chart;
      },
    },
  });
