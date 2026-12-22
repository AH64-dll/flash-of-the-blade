import type { PromptDef, SectionDef, RankLetter } from './types';
import { clamp, easeOutCubic, mixHex, rgba, smoothstep, type Palette } from './art';
import { W } from './config';

export interface FeedbackItem {
  text: string;
  sub: string;
  kind: 'perfect' | 'good' | 'miss' | 'riposte' | 'final' | 'info';
  at: number;
  id: number;
}

export interface HudOpts {
  now: number;
  duration: number;
  sections: SectionDef[];
  prompts: PromptDef[];
  hp: number;
  maxHp: number;
  score: number;
  displayScore: number;
  combo: number;
  mult: number;
  comboAt: number;
  sectionIdx: number;
  bannerStart: number;
  feedbacks: FeedbackItem[];
  pal: Palette;
  fftHigh: number;
  beatPulse: number;
  finalBlowT: number;
  finalDone: boolean;
  showHints: boolean;
}

const F_DECO = '"Cinzel Decorative", "Cinzel", Georgia, serif';
const F_BARLOW = '"Barlow Condensed", "Arial Narrow", sans-serif';
const F_CORM = '"Cormorant Garamond", Georgia, serif';

function setSpacing(ctx: CanvasRenderingContext2D, px: string): void {
  (ctx as unknown as { letterSpacing?: string }).letterSpacing = px;
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left', baseline: CanvasTextBaseline = 'alphabetic'): void {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

function wrapLines(ctx: CanvasRenderingContext2D, str: string, maxWidth: number, maxLines = 2): string[] {
  const words = str.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    } else {
      cur = test;
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines) {
    // check overflow of the last line
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let l = last;
      while (l.length > 4 && ctx.measureText(l + '…').width > maxWidth) l = l.slice(0, -1);
      lines[maxLines - 1] = l.trimEnd() + '…';
    }
  }
  return lines;
}

function keyCap(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, h: number, pal: Palette, accent = false): number {
  ctx.font = `700 ${Math.round(h * 0.58)}px ${F_BARLOW}`;
  const tw = ctx.measureText(label).width;
  const w = Math.max(h, tw + h * 0.62);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (accent) {
    g.addColorStop(0, '#ffe6b0');
    g.addColorStop(1, '#e0a24a');
  } else {
    g.addColorStop(0, '#f3ead8');
    g.addColorStop(1, '#cfc2a6');
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#0b0710';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // inner highlight
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 3);
  ctx.lineTo(x + w - 4, y + 3);
  ctx.stroke();
  ctx.fillStyle = '#1a1220';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1.5);
  ctx.restore();
  return w;
}

/* ------------------------------------------------------------------ */
/*  HP pips                                                            */
/* ------------------------------------------------------------------ */

function drawHpPip(ctx: CanvasRenderingContext2D, x: number, y: number, alive: boolean, s: number, pal: Palette, fftHigh: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  const r = 10.5 * s;
  // ink backing
  ctx.fillStyle = rgba('#07050c', 0.82);
  ctx.strokeStyle = alive ? pal.accent : rgba('#7a6a72', 0.55);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-r, -r, r * 2, r * 2, 3);
  ctx.fill();
  ctx.stroke();
  if (alive) {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#fff0c0');
    g.addColorStop(0.45, '#ff9a3c');
    g.addColorStop(1, '#b3262c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-r + 3.5, -r + 3.5, r * 2 - 7, r * 2 - 7, 2);
    ctx.fill();
    ctx.fillStyle = rgba('#fff6dc', 0.75 + fftHigh * 0.25);
    ctx.beginPath();
    ctx.roundRect(-r + 5.5, -r + 5.5, r * 0.7, r * 0.7, 1.5);
    ctx.fill();
  } else {
    // cracked hollow
    ctx.strokeStyle = rgba('#b08a7a', 0.4);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, -r * 0.2);
    ctx.lineTo(0, r * 0.1);
    ctx.lineTo(r * 0.2, -r * 0.45);
    ctx.lineTo(r * 0.55, r * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Main HUD                                                           */
/* ------------------------------------------------------------------ */

export function drawHud(ctx: CanvasRenderingContext2D, h: HudOpts): void {
  const { pal, now, duration } = h;
  ctx.save();

  // ------------------------------------------------------------------
  //  Left: vitality + score
  // ------------------------------------------------------------------
  for (let i = 0; i < h.maxHp; i++) {
    drawHpPip(ctx, 44 + i * 33, 42, i < h.hp, 1, pal, h.fftHigh);
  }
  setSpacing(ctx, '3px');
  text(ctx, 'SCORE', 34, 83, `600 14px ${F_BARLOW}`, rgba('#e9dcc4', 0.62), 'left');
  setSpacing(ctx, '0px');
  const scoreStr = Math.round(h.displayScore).toLocaleString('en-US');
  text(ctx, scoreStr, 34, 116, `700 38px ${F_BARLOW}`, '#f6ead2', 'left');
  // small ember glint under score
  ctx.fillStyle = rgba(pal.accent, 0.7);
  ctx.fillRect(34, 124, 46, 2.5);
  ctx.fillStyle = rgba(pal.accent2, 0.75);
  ctx.fillRect(82, 124, 14, 2.5);

  // ------------------------------------------------------------------
  //  Center: song progress with section markers
  // ------------------------------------------------------------------
  const barX = 420;
  const barW = 440;
  const barY = 37;
  const prog = clamp(now / duration, 0, 1);
  // backing
  ctx.strokeStyle = rgba('#07050c', 0.8);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(barX, barY);
  ctx.lineTo(barX + barW, barY);
  ctx.stroke();
  ctx.strokeStyle = rgba('#f1e4c8', 0.24);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(barX, barY);
  ctx.lineTo(barX + barW, barY);
  ctx.stroke();
  // filled progress
  const px = barX + barW * prog;
  if (prog > 0.002) {
    const fg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    fg.addColorStop(0, '#b3272d');
    fg.addColorStop(0.55, pal.ember);
    fg.addColorStop(1, '#ffe2a2');
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(barX, barY);
    ctx.lineTo(px, barY);
    ctx.stroke();
  }
  // section ticks
  for (let i = 0; i < h.sections.length; i++) {
    const s = h.sections[i];
    const f = clamp(s.start / duration, 0, 1);
    const tx = barX + barW * f;
    const passed = now >= s.start;
    const cur = i === h.sectionIdx;
    if (i === 0) continue;
    ctx.strokeStyle = cur ? rgba('#fff2cf', 0.95) : passed ? rgba(pal.accent, 0.85) : rgba('#e9dcc4', 0.4);
    ctx.lineWidth = cur ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, barY - (cur ? 9 : 6));
    ctx.lineTo(tx, barY + (cur ? 9 : 6));
    ctx.stroke();
    if (i === h.sections.length - 1 || i === 11 || i === 3) {
      // highlight key chapters (chorus 1, final stand, coda)
      ctx.fillStyle = passed ? pal.accent : rgba('#e9dcc4', 0.45);
      ctx.beginPath();
      ctx.arc(tx, barY - 12, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // glowing current marker
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const mg = ctx.createRadialGradient(px, barY, 1, px, barY, 22 + h.beatPulse * 8);
  mg.addColorStop(0, rgba('#fff2cf', 0.85));
  mg.addColorStop(0.35, rgba(pal.ember, 0.5));
  mg.addColorStop(1, rgba(pal.ember, 0));
  ctx.fillStyle = mg;
  ctx.fillRect(px - 34, barY - 34, 68, 68);
  ctx.restore();
  ctx.save();
  ctx.translate(px, barY);
  ctx.rotate(Math.PI / 4);
  const ms = 4.6 + h.beatPulse * 1.3;
  ctx.fillStyle = '#fff6df';
  ctx.strokeStyle = '#2a0d10';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-ms, -ms, ms * 2, ms * 2);
  ctx.strokeRect(-ms, -ms, ms * 2, ms * 2);
  ctx.restore();
  // time labels
  const fmt = (t: number): string => {
    const s = Math.max(0, Math.floor(t));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  text(ctx, fmt(now), barX - 12, barY + 1, `600 15px ${F_BARLOW}`, rgba('#eadfc9', 0.62), 'right', 'middle');
  text(ctx, '-' + fmt(Math.max(0, duration - now)), barX + barW + 12, barY + 1, `600 15px ${F_BARLOW}`, rgba('#eadfc9', 0.62), 'left', 'middle');

  // chapter label
  const sec = h.sections[clamp(h.sectionIdx, 0, h.sections.length - 1)];
  setSpacing(ctx, '1.6px');
  text(ctx, sec.title, 640, 63, `600 14.5px ${F_DECO}`, rgba('#f6ead2', 0.92), 'center', 'middle');
  setSpacing(ctx, '0px');
  const chNo = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'][h.sectionIdx] ?? '';
  text(ctx, `${chNo} / XIV`, barX + barW + 68, 37, `600 12px ${F_BARLOW}`, rgba('#eadfc9', 0.48), 'center', 'middle');

  // ------------------------------------------------------------------
  //  Right: combo
  // ------------------------------------------------------------------
  if (h.combo >= 2) {
    const pop = 1 + clamp(1 - (now - h.comboAt) / 0.16, 0, 1) * 0.22;
    ctx.save();
    ctx.translate(1244, 46);
    ctx.scale(pop, pop);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const cg = ctx.createLinearGradient(0, -26, 0, 14);
    cg.addColorStop(0, '#fff3d0');
    cg.addColorStop(1, pal.accent);
    ctx.font = `700 48px ${F_BARLOW}`;
    ctx.fillStyle = cg;
    ctx.shadowColor = 'rgba(8,5,12,0.85)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillText(String(h.combo), 0, 0);
    ctx.restore();
    setSpacing(ctx, '3px');
    text(ctx, 'COMBO', 1244, 80, `600 13px ${F_BARLOW}`, rgba('#e9dcc4', 0.62), 'right');
    setSpacing(ctx, '0px');
    text(ctx, `×${h.mult.toFixed(2)}`, 1244, 100, `700 18px ${F_BARLOW}`, rgba(pal.accent, 0.9), 'right');
  }

  // ------------------------------------------------------------------
  //  Section banner (title card)
  // ------------------------------------------------------------------
  const bAge = now - h.bannerStart;
  if (bAge >= 0 && bAge < 3.4) {
    drawSectionBanner(ctx, sec, bAge, pal, chNo);
  }

  // ------------------------------------------------------------------
  //  Tutorial prompts
  // ------------------------------------------------------------------
  for (const p of h.prompts) {
    if (now >= p.t && now <= p.t + p.dur) {
      drawPrompt(ctx, p, now, pal);
    }
  }

  // ------------------------------------------------------------------
  //  Timing feedback
  // ------------------------------------------------------------------
  const fb = h.feedbacks[h.feedbacks.length - 1];
  if (fb && now >= fb.at && now - fb.at < 0.8) {
    drawFeedback(ctx, fb, now, pal);
  }

  // ------------------------------------------------------------------
  //  Pause hint
  // ------------------------------------------------------------------
  if (h.showHints) {
    ctx.globalAlpha = 0.55;
    text(ctx, 'P / Esc — Pause', 1250, 704, `600 14px ${F_BARLOW}`, '#eadfc9', 'right');
    setSpacing(ctx, '2px');
    text(ctx, 'R — Restart', 1250, 686, `600 13px ${F_BARLOW}`, rgba('#eadfc9', 0.8), 'right');
    setSpacing(ctx, '0px');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawSectionBanner(ctx: CanvasRenderingContext2D, sec: SectionDef, age: number, pal: Palette, chNo: string): void {
  const aIn = smoothstep(0.0, 0.45, age);
  const aOut = 1 - smoothstep(2.7, 3.4, age);
  const alpha = aIn * aOut;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const x = 40;
  const y = 158 - (1 - aIn) * 10;
  // ink wash backing
  const bg = ctx.createLinearGradient(x - 10, 0, x + 440, 0);
  bg.addColorStop(0, rgba('#08050e', 0.72));
  bg.addColorStop(0.72, rgba('#08050e', 0.46));
  bg.addColorStop(1, rgba('#08050e', 0));
  ctx.fillStyle = bg;
  ctx.fillRect(x - 14, y - 28, 470, 108);
  // chapter kicker
  setSpacing(ctx, '4px');
  text(ctx, `CHAPTER ${chNo}`, x + 8, y - 6, `600 15px ${F_BARLOW}`, pal.accent, 'left');
  setSpacing(ctx, '0px');
  // title, wrap at the em-dash if needed
  ctx.font = `700 27px ${F_DECO}`;
  const parts = sec.title.split(' — ');
  const titleLine = parts[0];
  const subLine = parts.slice(1).join(' — ');
  text(ctx, titleLine, x + 8, y + 28, `700 27px ${F_DECO}`, '#f7ecd6', 'left');
  let ny = y + 30;
  if (subLine) {
    ny += 24;
    text(ctx, subLine, x + 8, ny, `700 20px ${F_DECO}`, '#f0c98a', 'left');
  }
  // brush stroke under title
  ctx.strokeStyle = rgba(pal.ember, 0.85);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 8, ny + 14);
  ctx.quadraticCurveTo(x + 90, ny + 10, x + 180 - (1 - aIn) * 80, ny + 15);
  ctx.stroke();
  // narrative line
  ctx.font = `italic 500 17px ${F_CORM}`;
  const lines = wrapLines(ctx, sec.narrative, 420, 2);
  lines.forEach((l, i) => {
    text(ctx, l, x + 8, ny + 38 + i * 21, `italic 500 17px ${F_CORM}`, rgba('#f1e4cc', 0.86), 'left');
  });
  ctx.restore();
}

function drawPrompt(ctx: CanvasRenderingContext2D, p: PromptDef, now: number, pal: Palette): void {
  const age = now - p.t;
  const remain = p.t + p.dur - now;
  const a = smoothstep(0, 0.25, age) * smoothstep(0, 0.3, remain);
  if (a <= 0.01) return;
  const climax = p.style === 'climax';
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `700 27px ${F_BARLOW}`;
  (ctx as unknown as { letterSpacing?: string }).letterSpacing = '1.6px';
  const titleW = ctx.measureText(p.title).width + (climax ? 2 : 0);
  (ctx as unknown as { letterSpacing?: string }).letterSpacing = '0px';
  ctx.font = `italic 500 17px ${F_CORM}`;
  const subW = ctx.measureText(p.sub).width;
  // measure keys
  ctx.font = `700 19px ${F_BARLOW}`;
  let keysW = 0;
  const kh = 34;
  const kw: number[] = [];
  for (const k of p.keys) {
    const w = Math.max(kh, ctx.measureText(k).width + kh * 0.62);
    kw.push(w);
    keysW += w;
  }
  keysW += (p.keys.length - 1) * 6;
  const textW = Math.max(titleW, subW);
  const totalW = 26 + keysW + 22 + textW + 28;
  const cx = 742;
  const top = 112 + (1 - a) * 8;
  const h = 68;
  const left = cx - totalW / 2;
  // ribbon ink wash
  ctx.beginPath();
  ctx.roundRect(left, top, totalW, h, 8);
  const bg = ctx.createLinearGradient(left, top, left + totalW, top + h);
  if (climax) {
    bg.addColorStop(0, 'rgba(44,10,12,0.93)');
    bg.addColorStop(0.5, 'rgba(20,8,16,0.93)');
    bg.addColorStop(1, 'rgba(42,16,8,0.93)');
  } else {
    bg.addColorStop(0, 'rgba(12,8,20,0.9)');
    bg.addColorStop(0.55, 'rgba(13,9,20,0.86)');
    bg.addColorStop(1, 'rgba(16,10,18,0.9)');
  }
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = climax ? rgba('#ffd680', 0.95) : rgba(pal.accent, 0.55);
  ctx.lineWidth = climax ? 2.4 : 1.6;
  ctx.stroke();
  // corner accents
  ctx.fillStyle = climax ? '#ffe2a2' : pal.accent;
  for (const [dx, dy] of [[left, top], [left + totalW, top], [left, top + h], [left + totalW, top + h]] as [number, number][]) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  // keys
  let kx = left + 26;
  for (let i = 0; i < p.keys.length; i++) {
    const k = p.keys[i];
    // combine slash keys like "J / Z"? keys are individual tokens; draw separators for pairs
    const w = keyCap(ctx, k, kx, top + (h - kh) / 2 - 2, kh, pal, climax);
    kx += w + 6;
  }
  // title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  setSpacing(ctx, '1.6px');
  text(ctx, p.title, left + 26 + keysW + 22, top + 32, `700 27px ${F_BARLOW}`, climax ? '#ffe6ad' : '#f7ecd6', 'left');
  setSpacing(ctx, '0px');
  text(ctx, p.sub, left + 26 + keysW + 22, top + 52, `italic 500 17px ${F_CORM}`, rgba('#f1e4cc', 0.85), 'left');
  // remaining-time hairline
  const frac = clamp(remain / p.dur, 0, 1);
  ctx.fillStyle = rgba(climax ? '#ffd680' : pal.accent, 0.75);
  ctx.fillRect(left + 10, top + h - 3.5, (totalW - 20) * frac, 2);
  // side flourish
  ctx.strokeStyle = rgba(climax ? '#ffd680' : pal.accent, 0.4);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(left - 34, top + h / 2);
  ctx.lineTo(left - 10, top + h / 2);
  ctx.moveTo(left + totalW + 10, top + h / 2);
  ctx.lineTo(left + totalW + 34, top + h / 2);
  ctx.stroke();
  ctx.restore();
}

const FB_STYLES: Record<FeedbackItem['kind'], { fill: string; sub: string }> = {
  perfect: { fill: '#ffe3a0', sub: 'rgba(255,236,196,0.85)' },
  good: { fill: '#dfe8f4', sub: 'rgba(223,232,244,0.8)' },
  miss: { fill: '#ff6a5e', sub: 'rgba(255,170,160,0.8)' },
  riposte: { fill: '#ffb45e', sub: 'rgba(255,214,160,0.85)' },
  final: { fill: '#fff2c6', sub: 'rgba(255,236,196,0.9)' },
  info: { fill: '#f1e4cc', sub: 'rgba(241,228,204,0.8)' },
};

function drawFeedback(ctx: CanvasRenderingContext2D, fb: FeedbackItem, now: number, pal: Palette): void {
  const age = now - fb.at;
  const life = fb.kind === 'final' ? 1.2 : 0.8;
  if (age > life) return;
  const p = clamp(age / life, 0, 1);
  const fade = p < 0.62 ? 1 : 1 - (p - 0.62) / 0.38;
  const pop = 1 + (1 - easeOutCubic(Math.min(1, age / 0.11))) * 0.3;
  const st = FB_STYLES[fb.kind];
  const big = fb.kind === 'final';
  const size = big ? 48 : fb.kind === 'riposte' ? 40 : fb.kind === 'miss' ? 40 : 42;
  ctx.save();
  ctx.globalAlpha = clamp(fade, 0, 1);
  ctx.translate(640, big ? 216 : 208);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px ${F_DECO}`;
  setSpacing(ctx, '2px');
  const w = ctx.measureText(fb.text).width;
  // ink halo behind text
  ctx.save();
  const hg = ctx.createLinearGradient(-w / 2 - 60, 0, w / 2 + 60, 0);
  hg.addColorStop(0, 'rgba(8,5,12,0)');
  hg.addColorStop(0.25, 'rgba(8,5,12,0.5)');
  hg.addColorStop(0.75, 'rgba(8,5,12,0.5)');
  hg.addColorStop(1, 'rgba(8,5,12,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(-w / 2 - 70, -30, w + 140, 56);
  ctx.restore();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(8,5,12,0.92)';
  ctx.lineWidth = 8;
  ctx.strokeText(fb.text, 0, 0);
  const tg = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
  if (fb.kind === 'perfect') {
    tg.addColorStop(0, '#fff6dc');
    tg.addColorStop(1, '#f4b25a');
  } else if (fb.kind === 'miss') {
    tg.addColorStop(0, '#ff9c8e');
    tg.addColorStop(1, '#c22c2c');
  } else if (fb.kind === 'good') {
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(1, '#9fb6d4');
  } else {
    tg.addColorStop(0, '#fff6dc');
    tg.addColorStop(1, '#ff9e48');
  }
  ctx.fillStyle = tg;
  ctx.fillText(fb.text, 0, 0);
  setSpacing(ctx, '0px');
  // flanking strokes
  ctx.strokeStyle = rgba(fb.kind === 'miss' ? '#ff6a5e' : pal.accent, 0.7 * fade);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const half = w / 2 + 20;
  const ext = 26 + 18 * easeOutCubic(Math.min(1, age / 0.2));
  ctx.beginPath();
  ctx.moveTo(-half - ext, 2);
  ctx.lineTo(-half, 2);
  ctx.moveTo(half, 2);
  ctx.lineTo(half + ext, 2);
  ctx.stroke();
  // sub text
  if (fb.sub) {
    ctx.font = `600 18px ${F_BARLOW}`;
    ctx.fillStyle = st.sub;
    setSpacing(ctx, '1px');
    ctx.fillText(fb.sub, 0, size * 0.56 + 16);
    setSpacing(ctx, '0px');
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Mini HUD for DOM results (HP pips markup helper)                   */
/* ------------------------------------------------------------------ */

export function hpPipsHtml(hp: number, maxHp: number): string {
  let out = '';
  for (let i = 0; i < maxHp; i++) {
    out += `<span class="hp-pip ${i < hp ? 'is-alive' : 'is-lost'}"></span>`;
  }
  return out;
}

export function rankColor(rank: RankLetter): { main: string; glow: string } {
  switch (rank) {
    case 'S':
      return { main: '#ffe6a8', glow: '#ff9a3c' };
    case 'A':
      return { main: '#ffd0a0', glow: '#d9642c' };
    case 'B':
      return { main: '#d9e2f0', glow: '#7c8fb0' };
    default:
      return { main: '#e0b4a8', glow: '#8a4a44' };
  }
}

export { mixHex, W };
