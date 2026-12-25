import { clamp, color, Run, X, Y, SPEED, LEAD } from './game';
import { hud } from './hud';
import type { Note } from './types';
import type { Sound } from './sound';
type FFT = ReturnType<Sound['tick']>;
type Context = CanvasRenderingContext2D;
const names = ['run', 'action', 'foe', 'props', 'valley', 'keep', 'ruin', 'ridge'];
const img: HTMLImageElement[] = [];
export async function loadArt() {
  await Promise.all(
    names.map(async (name, i) => {
      const im = new Image();
      im.src = './art/' + name + '.webp';
      await im.decode();
      img[i] = im;
    }),
  );
}
const tau = 2 * Math.PI;
const rand = (i: number) => Math.abs(Math.sin(i * 9281.17) * 8147.33) % 1;
// Hand registered atlas boxes and torso anchors keep feet and blades aligned.
type Frame = [number, number, number, number, number];
const sprites: Frame[][] = [
  [
    [7, 40, 470, 351, 253],
    [481, 46, 364, 364, 225],
    [904, 40, 373, 370, 220],
    [1359, 42, 381, 375, 208],
    [15, 474, 450, 358, 241],
    [463, 483, 380, 366, 235],
    [904, 479, 384, 374, 223],
    [1352, 484, 392, 372, 218],
  ],
  [
    [14, 0, 372, 440, 219],
    [449, 0, 436, 439, 188],
    [891, 120, 438, 320, 179],
    [1337, 123, 435, 316, 176],
    [10, 459, 373, 343, 185],
    [407, 601, 477, 259, 187],
    [893, 449, 357, 420, 180],
    [1304, 496, 468, 372, 181],
  ],
  [
    [0, 76, 417, 345, 213],
    [450, 0, 422, 429, 211],
    [884, 0, 445, 438, 233],
    [1340, 0, 434, 424, 211],
    [0, 533, 441, 328, 252],
    [467, 441, 346, 419, 183],
    [817, 507, 517, 356, 319],
    [1335, 433, 439, 431, 175],
  ],
  [
    [96, 0, 206, 465, 102],
    [337, 0, 396, 464, 319],
    [753, 207, 430, 252, 210],
    [1221, 0, 540, 440, 270],
  ],
];
function sprite(c: Context, s: number, f: number, x: number, y: number, scale: number) {
  const [l, top, w, h, anchor] = sprites[s][f];
  c.drawImage(
    img[s],
    l,
    top,
    w,
    h,
    Math.round(x - anchor * scale),
    Math.round(y - h * scale),
    w * scale,
    h * scale,
  );
}
function glow(c: Context, x: number, y: number, r: number, col: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col + '00');
  c.save();
  c.globalAlpha *= clamp(a);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
function shadow(c: Context, x: number, y: number, w: number) {
  c.fillStyle = '#0c080ac9';
  c.beginPath();
  c.ellipse(x, y, w, 7, 0, 0, tau);
  c.fill();
}
function sky(c: Context, r: Run, i: number, fft: FFT) {
  const ch = r.chart.chapters[i],
    s = ch.scene;
  const p = clamp((r.now - ch.start) / (ch.end - ch.start));
  c.save();
  if (i === 13 || i === 5 || i === 9) {
    c.translate(1280, 0);
    c.scale(-1, 1);
  }
  const w = 1696;
  const left = -(w - 1280) * p;
  c.drawImage(img[4 + Math.floor(s / 3)], 0, (s % 3) * 418 + 4, 1254, 410, left, 0, w, 580);
  const sunlight = [
    [0.403, 0.4],
    [0.4, 0.44],
    [0.35, 0.22],
    [0.51, 0.42],
    [0.29, 0.32],
    [0.6, 0.5],
    [0.46, 0.25],
    [0.62, 0.4],
    [0.632, 0.22],
  ][s];
  glow(
    c,
    left + w * sunlight[0],
    580 * sunlight[1],
    187,
    '#ffbb62',
    0.09 + fft.bass * 0.2 + fft.pulse * 0.12,
  );
  c.restore();
}
function environment(c: Context, r: Run, fft: FFT) {
  const t = r.now,
    i = r.chapter,
    age = t - r.section.start;
  if (i && age < 1.6 && r.from !== r.section.start) sky(c, r, i - 1, fft);
  c.save();
  c.globalAlpha = i && r.from !== r.section.start ? clamp(age / 1.6) : 1;
  sky(c, r, i, fft);
  c.restore();
  const branch = r.route;
  if (branch && i < 11 && t < branch.fork.end + 7) {
    const alpha = clamp(t - branch.time) * clamp(branch.fork.end + 7 - t);
    const haze = c.createLinearGradient(0, 0, 0, Y);
    haze.addColorStop(0, branch.high ? '#4e589a' : '#b43216');
    haze.addColorStop(1, branch.high ? '#eff0ff' : '#ffd18e');
    c.save();
    c.globalAlpha = alpha * 0.15;
    c.fillStyle = haze;
    c.fillRect(0, 0, 1280, Y);
    c.restore();
  }
  const cold = [7, 8, 9, 10].includes(i);
  const mist = c.createLinearGradient(0, 0, 0, Y);
  mist.addColorStop(0, '#090713b5');
  mist.addColorStop(0.39, '#1b10201c');
  mist.addColorStop(0.72, cold ? '#bebbe431' : '#ffd7a634');
  mist.addColorStop(1, '#100c1ac0');
  c.fillStyle = mist;
  c.fillRect(0, 0, 1280, Y + 35);
  // Independently scrolling battlements and banners
  const rural = i === 0 || i === 2 || i === 10 || i === 13;
  const high = branch?.high && i < 11 && t < branch.fork.end + 7;
  c.save();
  c.globalAlpha = rural ? 0.48 : 0.37;
  if (![4, 5, 7].includes(i)) {
    for (let x = -((t * 80) % 1440); x < 1280; x += 1440)
      c.drawImage(img[7], 0, rural ? 0 : 311, 1774, 303, x, Y - 184 + (high ? 54 : 0), 1441, 208);
  }
  if ([1, 3, 4, 5, 6, 7, 11, 12].includes(i)) {
    c.globalAlpha = 0.62;
    for (let x = -((t * 151) % 960); x < 1280; x += 960)
      c.drawImage(img[7], 56, 628, 1664, 259, x, Y - 99, 961, 120);
  }
  c.restore();
  c.save();
  c.globalAlpha = 0.58;
  for (let j = 0; j < 4; j++) {
    const x = ((j * 555 + 3600 - ((t * 161) % 2220)) % 2220) - 370;
    if ([0, 7, 8, 9, 10, 13].includes(i)) continue;
    const fire = j % 2 === 1 || [2, 4, 5, 11, 12].includes(i);
    const y = Y + 33;
    sprite(c, 3, fire ? 0 : 1, x, y, fire ? 0.44 : 0.73);
    if (fire) glow(c, x, y - 171, 70, '#ff7c21', 0.38 + fft.mid * 0.4 + 0.1 * Math.cos(20 * t));
  }
  c.restore();
  c.save();
  c.globalAlpha = 0.48;
  for (let k = 1; k <= 96; k++) {
    const speed = 16 + rand(k) * 60;
    const x = (1600 + rand(k + 352) * 1600 - ((t * (75 + speed)) % 1600)) % 1600;
    if (x > 1280) continue;
    const y = 570 - ((rand(k + 221) * 700 + t * speed) % 700);
    if (i === 8 || i === 9) {
      c.strokeStyle = '#d9e9ff96';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, 555 - y);
      c.lineTo(x + 7, 536 - y);
      c.stroke();
    } else {
      c.fillStyle = cold ? '#eef8ff' : rural ? '#b6482b' : '#ffcf68';
      const l = (1.5 + rand(k + 171) * 2) * (1 + fft.high * 0.6);
      c.beginPath();
      c.ellipse(x, y, l * 1.45, l * 0.45, t * 2 + rand(k) * 7, 0, tau);
      c.fill();
    }
  }
  c.restore();
}

function terrain(c: Context, r: Run) {
  const t = r.now;
  const grass = [0, 2, 10, 13].includes(r.chapter);
  const gaps = r.chart.events.filter((n) => ['step', 'gap'].includes(n.kind) && Math.abs(n.t - t) < 3);
  let left = 0;
  const camera = r.cameraHeight(t);
  function span(right: number) {
    if (right <= left) return;
    const offset = r.height(t + ((right + left) * 0.5 - X) / SPEED);
    const y = Y + camera - offset;
    c.save();
    c.beginPath();
    c.rect(left, y - 35, right - left, 720 - y + 36);
    c.clip();
    c.fillStyle = '#100d14';
    c.fillRect(left, y + 5, right - left, 211);
    for (let x = -(((t + 4) * SPEED) % 1030); x < 1280; x += 1030) {
      if (grass) c.drawImage(img[3], 15, 696, 1740, 178, x, y - 35, 1032, 107);
      else c.drawImage(img[3], 6, 490, 1762, 190, x, y - 5, 1032, 113);
    }
    c.restore();
  }
  for (const n of gaps) {
    const x = X + (n.t + n.span / 2 - t) * SPEED;
    if (x + 60 < 0 || x - 60 > 1280) continue;
    span(x - 60);
    glow(c, x, Y + 44, 85, '#ff532c', 0.46);
    left = x + 60;
  }
  span(1280);
  for (const l of r.chart.ledges) {
    const x = X + (l.start - t) * SPEED,
      w = (l.end - l.start) * SPEED,
      y = Y - l.lift;
    if (x > 1280 || x + w < 0) continue;
    c.save();
    c.beginPath();
    c.rect(x, y - 3, w, 55);
    c.clip();
    for (let u = 0; u < w; u += 867) c.drawImage(img[3], 20, 495, 1720, 93, x + u, y - 1, 870, 47);
    c.fillStyle = '#ffd781';
    c.fillRect(x, y, w, 3);
    c.restore();
    if (l.start > t + 0.25 && l.start - t < 2.1) {
      c.save();
      c.fillStyle = '#1a1013ed';
      c.fillRect(x + 6, y + 10, 128, 27);
      c.font = '600 17px "Barlow Condensed"';
      c.fillStyle = '#ffdd95';
      c.textAlign = 'center';
      c.fillText('HOLD JUMP', x + 70, y + 30);
      c.restore();
    }
  }
}

function halo(c: Context, x: number, y: number, rad: number, col: string, a: number) {
  c.save();
  c.strokeStyle = col;
  c.lineWidth = 2;
  c.globalAlpha *= a;
  c.beginPath();
  c.arc(x, y, rad, 0, tau);
  c.stroke();
  c.restore();
}
function glint(c: Context, x: number, y: number, k: number, col: string) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -32);
  c.lineTo(3, -3);
  c.lineTo(25, 0);
  c.lineTo(3, 3);
  c.lineTo(0, 32);
  c.lineTo(-3, 3);
  c.lineTo(-25, 0);
  c.lineTo(-3, -3);
  c.closePath();
  c.fill();
  c.restore();
}
function markers(c: Context, r: Run, fft: FFT) {
  const t = r.now;
  for (let i = r.ringIndex; i < r.chart.rings.length; i++) {
    const ring = r.chart.rings[i],
      dt = ring.t - t;
    if (dt > 2.1) break;
    const x = X + dt * SPEED,
      y = Y - ring.h + r.cameraHeight(t) - r.height(ring.t);
    glow(c, x, y, 30, '#ff990e', 0.4 + fft.pulse * 0.2);
    c.save();
    c.translate(x, y);
    c.scale(0.72 + 0.25 * Math.cos(t * 7 + ring.b * 0.34), 1);
    c.lineWidth = 7;
    c.strokeStyle = '#71300a';
    c.beginPath();
    c.arc(0, 0, 13, 0, tau);
    c.stroke();
    c.lineWidth = 4.8;
    c.strokeStyle = '#ffb727';
    c.stroke();
    c.lineWidth = 2.4;
    c.strokeStyle = '#fff9bf';
    c.beginPath();
    c.arc(0, 0, 14, -3, -0.25);
    c.stroke();
    c.restore();
    glint(c, x + 7, y - 9, 0.18 + 0.09 * fft.pulse, '#fffce7');
  }
}
const follow = ['finish', 'riposte', 'air'];
const boss = ['guard', 'strike', 'final'];
function foe(c: Context, r: Run, n: Note) {
  if (n.t < r.from || follow.includes(n.kind) || boss.includes(n.kind)) return;
  const t = r.now,
    dt = n.t - t;
  if (dt > LEAD || dt < -1.3) return;
  const ground = Y + r.cameraHeight(t) - r.height(n.t);
  if (n.action === 'jump' || n.action === 'slide') {
    const x = X + (dt + n.span / 2) * SPEED;
    if (n.kind === 'gate') {
      sprite(c, 3, 3, x, ground - 90, 0.34);
      for (const cx of [x - 53, x + 52]) {
        c.drawImage(img[3], 1318, 0, 44, 185, cx - 7, 0, 14, ground - 227);
      }
    } else if (n.kind === 'fire') {
      glow(c, x, ground - 56, 92, '#ff6514', 0.4);
      for (let i = -1; i <= 1; i++)
        c.drawImage(
          img[3],
          103,
          0,
          185,
          169,
          x - 35 + i * 33,
          ground - 81 + 7 * Math.sin(t * 17 + i * 3),
          70,
          86,
        );
    } else if (!['step', 'gap'].includes(n.kind)) sprite(c, 3, 2, x, ground + 2, 0.31);
    if (n.kind !== 'vault') return;
  }
  const result = r.outcome[n.id],
    hit = r.success(n.id);
  const pair = n.kind === 'vault' || n.kind === 'shield' || n.kind === 'duelist';
  const next = pair ? r.chart.events[n.id + 1] : null;
  const after = !!next && hit;
  const active = after ? next! : n;
  const done = after ? r.outcome[active.id] : result;
  const cut = r.success(active.id);
  const flying = n.kind === 'wraith';
  const age = done ? r.visualTime - done.t - (flying ? 0.13 : 0) : -1;
  if (age > 0.31) return;
  const dist = Math.max(0, active.t - r.visualTime);
  const d = after ? Math.max(0, dt) : dt;
  let x = X + 106 + Math.max(0, d) * SPEED;
  if (flying) x = X + 393 + Math.max(0, d) * 286;
  if (n.kind === 'duelist' && !after) x += Math.min(95, dist * 365);
  const fade = clamp((LEAD - dt) * 9);
  c.save();
  c.globalAlpha = fade;
  if (age >= 0) {
    c.globalAlpha *= clamp(1 - age / 0.31);
    x += age * (cut ? 348 : -910);
  }
  const leap = clamp(1 - Math.pow((dt + n.span / 2) / 0.9, 2));
  const lift = n.kind === 'vault' ? n.height! * leap : flying ? 215 + 9 * Math.sin(t * 5) : 0;
  const y = ground - lift - 2;
  if (!lift) shadow(c, x, ground, 67);
  const attack = dist < 0.19 || (done && !cut);
  if (!cut) glow(c, x, y - 78, 110, color[active.action], 0.15 + 0.16 * clamp(1 - dist * 2));
  const f = flying
    ? 3
    : n.kind === 'duelist'
      ? attack || after
        ? 6
        : 2
      : n.kind === 'shield'
        ? after
          ? 5
          : 1
        : attack
          ? 4
          : 0;
  const scale = [0.41, 0.43, 0.43, 0.36, 0.43, 0.4, 0.44, 0.53][f];
  if (age > 0 && cut) {
    c.translate(x, y - 62);
    c.rotate(age * 1.65);
    c.translate(-x, 62 - y);
  }
  sprite(c, 2, f, x, y + 5 + 3 * Math.sin(t * 9 + n.id), scale);
  if (!done && flying) {
    halo(c, x, y - 76, 67 + dist * 33, '#f2ccff', 0.82);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + t * 1.5;
      glint(c, x + Math.cos(a) * 68, y - 76 + Math.sin(a) * 68, 0.28, '#faeaff');
    }
  }
  if (!done && n.kind === 'shield' && !after)
    glow(c, x - 56, y - 77, 65, '#ffac31', 0.42 + 0.25 * Math.sin(t * 12));
  if (!done && n.kind === 'duelist' && !after && dist < 0.85) {
    glow(c, x - 65, y - 140, 60, '#ffc430', 0.5);
    glint(c, x - 65, y - 140, 1 + 0.3 * Math.sin(19 * t), '#fff8cd');
  }
  if (flying && hit && result) {
    const p = clamp((t - result.t) / 0.13);
    if (p < 1) {
      const xx = X + 87 + p * 278,
        yy = ground - 112 - p * 171;
      c.strokeStyle = '#fceaff';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(xx - 84, yy + 50);
      c.lineTo(xx, yy);
      c.stroke();
      glint(c, xx, yy, 0.54, '#ffffff');
    }
  }
  c.restore();
}
function rival(c: Context, r: Run) {
  const t = r.visualTime;
  if (r.chapter < 11) return;
  const list = r.chart.events.filter((n) => boss.includes(n.kind));
  const n = list.find((n) => n.t > t - 0.22),
    end = list[list.length - 1];
  if (t > end.t + 0.52) return;
  const dt = (n?.t ?? end.t) - t;
  const intensity = clamp(1 - Math.max(0, Math.abs(dt) - 0.09) * 3.35);
  const x = X + 450 - 302 * intensity + Math.max(0, 1.1 - t + r.chart.chapters[11].start) * 460;
  c.save();
  c.globalAlpha = clamp((end.t + 0.52 - t) / 0.52);
  shadow(c, x, Y, 108);
  glow(c, x, Y - 142, 165, '#f63911', 0.28 + intensity * 0.21);
  const hit = n && r.success(n.id);
  c.translate(x, Y);
  c.rotate(hit ? 0.17 : -0.1 * intensity);
  sprite(c, 2, 7, 0, Math.sin(t * 6) * 3, 0.57);
  if (n && !hit && dt < 0.8) {
    const col = n.action === 'parry' ? '#ffe4aa' : '#ff8557';
    glow(c, -37, -214, 98, col, 0.6);
    glint(c, -37, -214, 1 + intensity, col);
    if (dt < 0.18 && n.action === 'parry') arc(c, 0, -124, 1 - intensity * 0.8, true);
  }
  c.restore();
}
function arc(c: Context, x: number, y: number, p: number, reverse = false) {
  c.save();
  c.translate(x, y);
  if (reverse) c.scale(-1, 1);
  c.rotate(-1 + p * 1.85);
  c.globalAlpha *= 1 - p * 0.7;
  for (let j = 0; j < 3; j++) {
    c.fillStyle = ['#ff6e2f88', '#ffc05a', '#fffde3'][j];
    c.beginPath();
    c.moveTo(-68, -131);
    c.bezierCurveTo(125, -146, 225, -39, 115, 86);
    c.bezierCurveTo(178 - j * 3, 8, 121 + j * 22, -104 - j * 12, -68, -131);
    c.fill();
  }
  c.restore();
}
function player(c: Context, r: Run) {
  const t = r.visualTime,
    m = r.motionAt(t);
  const a = r.attack;
  // Linger on blade contact. An empty swing keeps its full wind-up.
  const connected = a?.action === 'slash' && a.t === r.flash;
  const age = a ? t - a.t + (connected ? 0.085 : 0) : 10;
  const x = X + 12 * Math.sin(Math.PI * clamp(age / 0.3)),
    y = Y - m.jump;
  shadow(c, X, m.ledge ? y : Y, m.jump ? 48 : 72);
  c.save();
  if (t < r.invincible && Math.floor(t * 12) % 2) c.globalAlpha = 0.76;
  let frame = -1;
  if (m.jump > 0 && !m.ledge) frame = 4;
  if (r.power && t - r.power.t < 0.43 && ['Skyfall', 'Reversal'].includes(r.power.name)) {
    const p = clamp((t - r.power.t) / 0.43);
    halo(c, X + 100, Y - 100, 230 * p, '#fff0bf', 1 - p);
    glow(c, X + 112, Y - 126, 150, '#ffd567', 0.3 * (1 - p));
    arc(c, X + 95, Y - 85, p);
  }
  if (t < r.rushUntil) {
    glow(c, x - 30, y - 90, 127, '#ff8900', 0.4);
    for (let j = 0; j < 12; j++) {
      const u = (t * 2.8 + rand(j)) % 1;
      glint(c, x - 200 * u, y - 40 - rand(j + 31) * 95, 0.28 * (1 - u), '#ffce5c');
    }
  }
  if (m.slide) frame = 5;
  if (a && age >= 0 && age < 0.27) {
    if (a.action === 'slash') frame = age < 0.037 ? 0 : age < 0.085 ? 1 : age < 0.16 ? 2 : 3;
    if (a.action === 'throw') frame = 7;
    if (a.action === 'parry') frame = 6;
  }
  if (t - r.hurt < 0.16 && t >= r.hurt) frame = 6;
  if (frame >= 0) sprite(c, 1, frame, x, y + 3, [0.47, 0.46, 0.49, 0.5, 0.48, 0.36, 0.453, 0.48][frame]);
  else {
    const phase = (((t + 1) * 2.12) % 1) * 8;
    const f = Math.floor(phase);
    sprite(c, 0, f, X, y + 4 - 9 * Math.max(0, Math.cos((phase * Math.PI) / 2)), 0.455);
  }
  if (a?.action === 'slash' && age >= 0 && age < 0.22) {
    arc(c, x, y - 76, age / 0.22);
    if (t < r.rushUntil) arc(c, x + 80 + age * 395, y - 96, age / 0.22);
  }
  if (a?.action === 'parry' && age >= 0 && age < 0.28) {
    halo(c, x + 55, y - 86, 58 + age * 120, '#ffe7b4', 1 - age / 0.28);
    glint(c, x + 62, y - 142, 1 - age / 0.28, 'white');
  }
  c.restore();
}
function bursts(c: Context, r: Run) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const p of r.effects) {
    const t = r.visualTime - p.t;
    if (t < 0 || t > 0.54) continue;
    const ring = p.type === 'ring';
    c.globalAlpha = clamp(1 - t * 2);
    if (!ring) glow(c, p.x, p.y, 86, p.color, 0.43);
    for (let j = 0; j < p.count; j++) {
      const a = rand(j + 41) * tau,
        v = (ring ? 115 : 445) * (0.3 + rand(j + 112));
      const dx = Math.cos(a) * v,
        dy = Math.sin(a) * v;
      const x = p.x + dx * t,
        y = p.y + dy * t + (ring ? 12 : 420) * t * t;
      c.strokeStyle = j % 3 ? p.color : '#ffffdc';
      c.lineWidth = p.type === 'break' && j % 2 ? 6 : 1.9;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - dx * 0.054, y - (dy + t * 600) * 0.054);
      c.stroke();
    }
  }
  c.restore();
}
export function paint(c: Context, r: Run, fft: FFT, alt: boolean, touch: boolean) {
  const t = r.now;
  c.fillStyle = '#0a080e';
  c.fillRect(0, 0, 1280, 720);
  c.save();
  const punch = clamp(1 - (t - r.flash) / 0.14) * 4;
  c.translate(Math.sin(t * 92) * punch, Math.cos(t * 85) * punch * 0.56);
  environment(c, r, fft);
  terrain(c, r);
  markers(c, r, fft);
  for (const n of r.chart.events) foe(c, r, n);
  rival(c, r);
  player(c, r);
  bursts(c, r);
  c.restore();
  if (t - r.hurt < 0.34) {
    const g = c.createRadialGradient(640, 300, 180, 640, 300, 689);
    g.addColorStop(0, '#e3130200');
    g.addColorStop(1, '#ec1303aa');
    c.globalAlpha = clamp(1 - (t - r.hurt) / 0.34);
    c.fillStyle = g;
    c.fillRect(0, 0, 1280, 720);
    c.globalAlpha = 1;
  }
  hud(c, r, fft.pulse, alt, touch);
}
