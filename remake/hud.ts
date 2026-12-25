import { clock, clamp, X, color, Run, LEAD, SPEED } from './game';
import { controls } from './types';

type C = CanvasRenderingContext2D;
const paper = '#fff4dd',
  gold = '#ffd78d',
  ink = '#110d13';
const names: Record<string, string> = {
  raider: 'Slash',
  shield: 'Break',
  finish: 'Finish',
  riposte: 'Counter',
  air: 'Air cut',
  vault: 'Vault',
  final: 'Final cut',
  strike: 'Strike',
  guard: 'Parry',
};
const lessons: Record<string, string> = {
  spikes: 'Tap for Steel   /   Hold for Sky',
  raider: 'Slash the raider',
  gate: 'Slide under the gate',
  duelist: 'Parry, then slash for a bonus',
  shield: 'Slash twice to break the guard',
  wraith: 'Throw a dagger at the wraith',
  vault: 'Jump, then slash in midair',
  guard: 'Parry the king’s blade',
  step: 'Jump to the next ledge',
};
function label(
  c: C,
  value: string,
  x: number,
  y: number,
  s: number,
  col = paper,
  align: CanvasTextAlign = 'center',
  tracking = 0,
) {
  c.font = '600 ' + s + 'px "Barlow Condensed"';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.letterSpacing = tracking + 'px';
  c.fillStyle = col;
  c.fillText(value, x, y);
  c.letterSpacing = '0px';
}
function diamond(c: C, x: number, y: number, size: number, fill: string, line: string, lw = 1) {
  c.beginPath();
  c.moveTo(x, y - size);
  c.lineTo(x + size, y);
  c.lineTo(x, y + size);
  c.lineTo(x - size, y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = lw;
  c.strokeStyle = line;
  c.stroke();
}
export function hud(c: C, r: Run, pulse: number, alt: boolean, touch: boolean) {
  c.save();
  const t = r.now;
  const key = (act: 'jump' | 'parry') => (touch ? act.toUpperCase() : controls[act][+alt]);
  const wash = c.createLinearGradient(0, 0, 0, 142);
  wash.addColorStop(0, '#08070afd');
  wash.addColorStop(0.5, '#08070ab7');
  wash.addColorStop(1, '#08070a00');
  c.fillStyle = wash;
  c.fillRect(0, 0, 1280, 142);
  if (r.rehearsing) label(c, 'REHEARSAL', 33, 40, 21, paper, 'left', 2.5);
  for (let i = 0; !r.rehearsing && i < 4; i++) {
    const live = i < r.hp,
      x = 49 + 39 * i;
    diamond(c, x, 41, 17, ink, live ? gold : '#735558', 1.6);
    diamond(c, x, 41, 12, live ? '#df3d24' : '#30232c', live ? '#ff9061' : '#3d2831');
    if (live) diamond(c, x, 39, 5, '#ffe7b4', '#ffd19c');
  }
  label(c, 'SCORE', 33, 81, 16, gold, 'left', 2);
  label(c, r.score.toLocaleString('en-US'), 98, 80, 29, paper, 'left');
  const progress = t / r.chart.duration,
    width = 526,
    start = 375;
  c.fillStyle = '#ffffff40';
  c.fillRect(start, 39, width, 3);
  c.fillStyle = '#ef6a3a';
  c.fillRect(start, 39, Math.max(0, progress * width), 3);
  for (const ch of r.chart.chapters) {
    const x = start + (width * ch.start) / r.chart.duration;
    diamond(c, x, 40, 3.8, t >= ch.start ? gold : '#aea199', ink);
  }
  diamond(c, start + Math.max(0, progress) * width, 40, 7 + 2 * pulse, paper, '#ab461d');
  label(c, clock(t), start - 16, 40, 19, paper, 'right');
  label(c, clock(r.chart.duration), start + width + 16, 40, 19, paper, 'left');
  label(
    c,
    (r.chapter + 1).toString().padStart(2, '0') + '    /    ' + r.section.name.toUpperCase(),
    640,
    72,
    20,
    paper,
    'center',
    2.7,
  );
  label(c, 'COMBO', 1245, 38, 17, gold, 'right', 2);
  label(c, String(r.combo).padStart(2, '0'), 1168, 44, 46, paper, 'right');
  label(
    c,
    '×' + ((1 + Math.min(r.combo, 50) / 50) * (r.rushUntil > t ? 2 : 1)).toFixed(2),
    1245,
    65,
    20,
    paper,
    'right',
  );
  if (r.from > 0 && t < r.from) {
    label(c, 'READY   ' + Math.ceil(r.from - t), 640, 255, 42, gold);
  }
  if (t < 1.95 && r.from === 0) {
    c.globalAlpha = clamp((1.95 - t) * 3);
    label(c, 'MATCH EACH KEY TO THE DIAMOND', 640, 117, 19, paper, 'center', 2);
    c.globalAlpha = 1;
  }
  const cue = r.chart.events.find(
    (n) =>
      n.t - t < (n.b === 6 ? 1.45 : 2.25) &&
      n.t > t - 0.18 &&
      lessons[n.kind] &&
      r.chart.events.find((x) => x.kind === n.kind) === n,
  );
  if (cue && !r.outcome[cue.id]) {
    const hint =
      (touch ? '' : controls[cue.action].slice(0, 2).join(' / ') + '     ') + lessons[cue.kind];
    c.font = '600 23px "Barlow Condensed"';
    const length = c.measureText(hint).width + 60;
    c.fillStyle = '#120d14e8';
    c.fillRect(640 - length / 2, 104, length, 44);
    diamond(c, 640 - length / 2, 126, 6, gold, ink);
    diamond(c, 640 + length / 2, 126, 6, gold, ink);
    label(c, hint, 640, 125, 23, paper);
  }
  if (r.charge || r.rushUntil > t) {
    const rush = t < r.rushUntil;
    c.save();
    c.shadowColor = '#10070b';
    c.shadowBlur = 6;
    label(
      c,
      rush
        ? 'BLADE RUSH   ×2    ' + (r.rushUntil - t).toFixed(1)
        : 'PERFECT PARRY   ' + r.charge + ' / 3',
      35,
      117,
      18,
      gold,
      'left',
      1.8,
    );
    c.restore();
  }
  if (r.sky || r.steel) {
    c.save();
    c.shadowColor = '#110b0c';
    c.shadowBlur = 6;
    label(
      c,
      'SKY   ' + r.sky + '      STEEL   ' + r.steel,
      1245,
      touch ? 148 : 106,
      18,
      paper,
      'right',
      1.5,
    );
    c.restore();
  }
  const branch = r.route,
    power = r.power;
  if (!cue) {
    const fork = r.chart.ledges.find(
      (l) => l.id === r.chart.events.find((n) => n.t >= t && n.t - t < 1.5)?.id,
    );
    const choice = r.chart.events.find((n) => n.choice && n.t >= t && n.t - t < LEAD);
    let message = '';
    if (power && t - power.t < 0.85) message = power.name;
    else if (choice && (r.sky || r.steel))
      message =
        (r.sky ? key('jump') + '  Skyfall   ' : '') +
        (r.steel ? '  ' + key('parry') + '  Reversal' : '');
    else if (fork && r.chapter < 11) message = 'Tap for Steel   /   Hold for Sky';
    else if (branch && t - branch.time < 1.5 && r.chapter < 11)
      message = branch.high ? 'Sky path   ·   Watch the air' : 'Steel path   ·   Hold the road';
    if (message) {
      c.save();
      c.font = '600 21px "Barlow Condensed"';
      const w = c.measureText(message.toUpperCase()).width + 42;
      c.fillStyle = '#100b12df';
      c.fillRect(640 - w / 2, 102, w, 36);
      label(c, message.toUpperCase(), 640, 120, 21, gold);
      c.restore();
    }
  }
  const fb = r.report;
  if (fb && t - fb.t < 0.57) {
    const p = clamp((t - fb.t) / 0.57);
    c.save();
    c.globalAlpha = clamp((1 - p) * 2.25);
    c.shadowColor = '#120d0f';
    c.shadowBlur = 5;
    c.shadowOffsetY = 2;
    const y = 217 - 19 * p;
    label(
      c,
      fb.kind === 'riposte' ? 'RIPOSTE' : fb.grade.toUpperCase(),
      X,
      y,
      35 + 5 * (1 - p),
      fb.grade === 'Miss' ? '#ff8063' : fb.grade === 'Good' ? paper : '#ffdf8e',
      'center',
      1.4,
    );
    if (fb.grade !== 'Miss') label(c, (fb.ms > 0 ? '+' : '') + fb.ms + ' ms', X, y + 30, 19, paper);
    c.restore();
  }
  const y = touch ? 574 : 620;
  const bg = c.createLinearGradient(0, 538, 0, 710);
  bg.addColorStop(0, '#0a080d00');
  bg.addColorStop(0.36, '#0c0a0ff0');
  bg.addColorStop(0.9, '#0c090fff');
  c.fillStyle = bg;
  c.fillRect(0, 538, 1280, 182);
  const track = c.createLinearGradient(62, 0, 1200, 0);
  track.addColorStop(0, '#e1bf7900');
  track.addColorStop(0.21, '#ffdc96aa');
  track.addColorStop(0.89, '#cfb59480');
  track.addColorStop(1, '#cfb59400');
  c.fillStyle = track;
  c.fillRect(62, y - 1, 1140, 2);
  if (!touch) {
    label(c, 'RINGS', 35, y - 17, 17, gold, 'left', 2);
    label(c, r.collected + ' / ' + r.ringCount, 35, y + 12, 24, paper, 'left');
    label(c, 'P   PAUSE       R   RESTART', 1244, 694, 15, '#bfae9b', 'right', 1.6);
  }
  diamond(c, X, y, 38 + pulse * 4, '#261b1c', gold, 2);
  diamond(c, X, y, 26, '#0c0a0d', '#a37950');
  diamond(c, X, y, 6, gold, gold);
  for (const e of r.chart.events) {
    const dt = e.t - t;
    if (dt > LEAD) break;
    if (dt < -0.18 || r.outcome[e.id]) continue;
    const x = X + dt * SPEED,
      col = color[e.action],
      ready = Math.abs(dt) < 0.096;
    if (e.parent !== undefined && r.outcome[e.parent] && !r.success(e.parent)) continue;
    c.save();
    c.globalAlpha = clamp((LEAD - dt) * 10);
    if (e.kind === 'riposte') c.setLineDash([4, 3]);
    if (r.route?.fork.trial === e.id && r.chapter < 11)
      label(c, 'SEAL', x, y - 44, 16, gold, 'center', 1.4);
    diamond(c, x, y, ready ? 34 : 29, ready ? col : ink, col, 2.3);
    c.setLineDash([]);
    label(
      c,
      touch ? e.action.toUpperCase() : controls[e.action][alt ? 1 : 0],
      x,
      y - 1,
      touch ? 15 : 26,
      ready ? ink : paper,
    );
    label(c, (names[e.kind] || e.action).toUpperCase(), x, y + 47, 18, col, 'center', 1.6);
    if (e.choice && (r.steel || r.sky)) {
      const options = [];
      if (r.sky) options.push(key('jump'));
      if (r.steel) options.push(key('parry'));
      label(c, 'OR  ' + options.join(' / '), x, y - 43, 17, gold);
    }
    c.restore();
  }
  c.restore();
}
