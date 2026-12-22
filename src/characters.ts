import type { FftBands } from './audio';
import type { EventDef, RingDef } from './types';
import { GROUND_Y, H, HIT_X, SPEED, W } from './config';
import { clamp, easeOutCubic, hash, lerp, mixHex, rgba, smoothstep, type Palette } from './art';

/* ------------------------------------------------------------------ */
/*  Shared drawing helpers                                             */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, stroke?: string, lw = 2.5): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function strokeLimb(ctx: CanvasRenderingContext2D, pts: [number, number][], w: number, color: string, ink: string): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  };
  ctx.strokeStyle = ink;
  ctx.lineWidth = w + 4.5;
  path();
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  path();
  ctx.stroke();
}

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, fill: string, stroke: string, lw = 4, align: CanvasTextAlign = 'center'): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function shadow(ctx: CanvasRenderingContext2D, x: number, width: number, alpha = 0.4): void {
  ctx.save();
  ctx.fillStyle = `rgba(4,2,8,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 6, width, 9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Draw a curved silver sabre from the hand. angle in radians, length in px. */
function drawBlade(ctx: CanvasRenderingContext2D, hx: number, hy: number, angle: number, length: number, pal: Palette, opts: { width?: number; glow?: number; dark?: boolean } = {}): void {
  const w = opts.width ?? 5.5;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  const ink = opts.dark ? '#06050b' : pal.ink;
  // blade shape: slightly curved single-edged sabre
  ctx.beginPath();
  ctx.moveTo(4, -w * 0.7);
  ctx.quadraticCurveTo(length * 0.55, -w * 1.0 - 3, length, -5);
  ctx.quadraticCurveTo(length * 0.72, w * 0.55 - 1, 6, w * 0.75);
  ctx.closePath();
  ctx.fillStyle = opts.dark ? '#2b2737' : '#cfd8e4';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // bright edge highlight
  ctx.beginPath();
  ctx.moveTo(8, -w * 0.45);
  ctx.quadraticCurveTo(length * 0.55, -w * 0.8 - 2, length - 3, -4.5);
  ctx.strokeStyle = opts.dark ? '#7d6a82' : '#f7f4ea';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  if (opts.glow) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(pal.accent, opts.glow);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, -w * 0.45);
    ctx.quadraticCurveTo(length * 0.55, -w * 0.8 - 2, length - 3, -4.5);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
  // crossguard (gold)
  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-1, -w * 1.75, 6, w * 3.5, 2);
  ctx.fill();
  ctx.stroke();
  // grip
  ctx.fillStyle = '#3b2228';
  ctx.beginPath();
  ctx.roundRect(-15, -w * 0.55, 15, w * 1.1, 2);
  ctx.fill();
  ctx.stroke();
  // pommel
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(-16, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDagger(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, s: number, pal: Palette): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-10, -3);
  ctx.lineTo(12, -2.4);
  ctx.lineTo(20, 0);
  ctx.lineTo(12, 2.4);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.fillStyle = '#e4e9f0';
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-12, -6, 3.4, 12);
  ctx.strokeRect(-12, -6, 3.4, 12);
  ctx.fillStyle = '#4a1e24';
  ctx.fillRect(-21, -2, 9, 4);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Player                                                             */
/* ------------------------------------------------------------------ */

export interface PlayerView {
  jumpStart: number;
  slideStart: number;
  slashStart: number;
  throwStart: number;
  guardStart: number;
  hurtStart: number;
  invulnUntil: number;
  slashDir: number;
  jumpAir: number;
  jumpHeight: number;
  slideDur: number;
  dead: boolean;
  attract?: boolean;
}

const NEG = -1e9;

export function playerAirState(pv: PlayerView, now: number): { airborne: boolean; height: number; sliding: boolean } {
  if (pv.attract || pv.dead) return { airborne: false, height: 0, sliding: false };
  const jt = now - pv.jumpStart;
  if (pv.jumpStart > NEG / 2 && jt >= 0 && jt <= pv.jumpAir) {
    const p = jt / pv.jumpAir;
    return { airborne: true, height: 4 * pv.jumpHeight * p * (1 - p), sliding: false };
  }
  const st = now - pv.slideStart;
  if (pv.slideStart > NEG / 2 && st >= 0 && st <= pv.slideDur) return { airborne: false, height: 0, sliding: true };
  return { airborne: false, height: 0, sliding: false };
}

export function drawPlayer(ctx: CanvasRenderingContext2D, now: number, pv: PlayerView, pal: Palette, fft: FftBands, beatPulse: number): void {
  if (pv.dead) {
    // still renders the fallen pose briefly under the death overlay
  }
  const air = playerAirState(pv, now);
  const invuln = !pv.attract && now < pv.invulnUntil;
  const flicker = invuln && Math.floor(now * 22) % 2 === 0;
  const hurtAge = now - pv.hurtStart;
  const hurt = hurtAge >= 0 && hurtAge < 0.3;

  const ink = pal.ink;
  const cloak = '#1a1730';
  const cloakHi = '#2d2850';
  const vest = '#27223c';
  const skin = '#e3b28b';
  const skinShade = '#b07a5d';
  const crimson = '#b8282d';
  const crimsonHi = '#e0553a';
  const steel = '#b9c4d2';
  const steelHi = '#f1f5fa';

  shadow(ctx, HIT_X + 4, air.sliding ? 36 : 26, air.airborne ? clamp(0.34 - air.height / 600, 0.1, 0.34) : 0.4);

  ctx.save();
  ctx.translate(HIT_X, GROUND_Y);
  if (flicker) ctx.globalAlpha = 0.6;
  if (air.airborne) ctx.translate(0, -air.height);

  const phase = pv.attract ? now * 8.6 : now * 11.4;
  const slashAge = now - pv.slashStart;
  const slashing = slashAge >= 0 && slashAge < 0.24;
  const guardAge = now - pv.guardStart;
  const guarding = guardAge >= 0 && guardAge < 0.38;
  const throwAge = now - pv.throwStart;
  const throwing = throwAge >= 0 && throwAge < 0.26;

  if (hurt) ctx.rotate(-0.055);
  ctx.translate(0, hurt ? 3 : 0);

  // ------------------------------------------------------------------
  //  SLIDE POSE
  // ------------------------------------------------------------------
  if (air.sliding) {
    // speed streaks behind
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 4; i++) {
      const len = 46 + i * 18 + hash(i + 3) * 20;
      ctx.strokeStyle = rgba(pal.groundEdge, 0.35 - i * 0.06);
      ctx.lineWidth = 2.2 - i * 0.3;
      ctx.beginPath();
      ctx.moveTo(-34 - i * 10, -4 - i * 5);
      ctx.lineTo(-34 - i * 10 - len, -4 - i * 5);
      ctx.stroke();
    }
    ctx.restore();

    // billowing cloak streamed left
    const wave = Math.sin(now * 13) * 6;
    ctx.beginPath();
    ctx.moveTo(2, -40);
    ctx.bezierCurveTo(-26, -50, -58, -40 + wave, -96, -30 + wave);
    ctx.bezierCurveTo(-78, -20, -88, -10, -70, -6 + wave * 0.4);
    ctx.bezierCurveTo(-48, -12, -26, -4, -6, -8);
    ctx.closePath();
    ctx.fillStyle = cloak;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = rgba(pal.accent, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -41);
    ctx.bezierCurveTo(-26, -50, -58, -40 + wave, -94, -30 + wave);
    ctx.stroke();

    // back leg (folded)
    strokeLimb(ctx, [[-8, -20], [-26, -14], [-40, -5]], 10, '#141222', ink);
    // torso leaning back
    poly(ctx, [[-14, -40], [4, -56], [30, -48], [34, -30], [6, -24]], vest, ink, 3);
    // chest plate highlight
    poly(ctx, [[10, -52], [28, -46], [30, -36], [12, -38]], steel, ink, 2);
    // front leg extended
    strokeLimb(ctx, [[8, -22], [30, -20], [50, -7]], 12, '#2a2442', ink);
    // boot
    ctx.fillStyle = '#191528';
    ctx.beginPath();
    ctx.ellipse(54, -6, 12, 6.5, -0.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // scarf trailing
    ctx.beginPath();
    ctx.moveTo(22, -52);
    ctx.bezierCurveTo(2, -64, -26, -46 + wave, -52, -52 - wave);
    ctx.bezierCurveTo(-30, -38 + wave, -4, -44, -16, -40);
    ctx.closePath();
    ctx.fillStyle = crimson;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // head
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.arc(30, -50, 14, 0, TAU);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(33, -48, 9.5, -0.5, 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    // headband
    ctx.strokeStyle = crimson;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(30, -50, 13.4, -2.4, -0.35);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(38, -49, 1.8, 0, TAU);
    ctx.fill();

    // sword arm low
    if (slashing) {
      const p = clamp(slashAge / 0.2, 0, 1);
      const a = pv.slashDir > 0 ? lerp(-2.2, 0.55, easeOutCubic(p)) : lerp(0.75, -1.9, easeOutCubic(p));
      drawBlade(ctx, 16 + Math.cos(a) * 8, -34 + Math.sin(a) * 8, a, 84, pal, { glow: 0.5 });
    } else {
      strokeLimb(ctx, [[16, -42], [24, -30], [14, -22]], 8, vest, ink);
      drawBlade(ctx, 14, -22, 0.12, 86, pal, { glow: 0.35 + fft.mid * 0.2 });
    }
    // dust at heel
    ctx.fillStyle = rgba(pal.haze, 0.35);
    for (let i = 0; i < 3; i++) {
      const a = (now * 3.3 + i * 0.37) % 1;
      ctx.globalAlpha = flicker ? 0.4 : (1 - a) * 0.5;
      ctx.beginPath();
      ctx.arc(-40 - a * 46, -4 - a * 14, 4 + a * 8, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = flicker ? 0.6 : 1;
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------------
  //  AIR / GROUND POSES
  // ------------------------------------------------------------------
  const airborne = air.airborne;
  const jumpP = airborne ? clamp((now - pv.jumpStart) / pv.jumpAir, 0, 1) : 0;
  const bob = airborne ? 0 : -Math.abs(Math.sin(phase)) * 3.4;
  const lean = airborne ? lerp(0.11, -0.06, jumpP) : -0.045;
  ctx.translate(0, bob);

  // ---- cloak behind
  const waveA = Math.sin(phase * 0.5 + now * 3) * 7;
  ctx.beginPath();
  if (airborne) {
    // flared cloak
    const flare = Math.sin(jumpP * Math.PI);
    ctx.moveTo(-4, -92);
    ctx.bezierCurveTo(-30, -96, -52, -78 - flare * 10, -74, -56 + waveA * 0.4);
    ctx.bezierCurveTo(-58, -56, -52, -44, -40, -34);
    ctx.bezierCurveTo(-34, -46, -22, -50, -10, -52);
    ctx.closePath();
  } else {
    ctx.moveTo(-4, -92);
    ctx.bezierCurveTo(-22, -94, -40, -80 + waveA * 0.4, -58, -62 + waveA);
    ctx.bezierCurveTo(-48, -58, -46, -46, -36, -38);
    ctx.bezierCurveTo(-30, -48, -18, -50, -8, -54);
    ctx.closePath();
  }
  ctx.fillStyle = cloak;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = rgba(pal.accent, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -91);
  ctx.bezierCurveTo(airborne ? -30 : -22, airborne ? -96 : -94, airborne ? -52 : -40, airborne ? -78 : -80, airborne ? -72 : -57, airborne ? -58 : -62 + waveA);
  ctx.stroke();

  // ---- legs
  if (airborne) {
    const tuck = Math.sin(jumpP * Math.PI);
    const legA: [number, number][] = [[-2, -52], [16, -40 - tuck * 4], [22, -18 - tuck * 8]];
    const legB: [number, number][] = [[-3, -52], [-12, -36], [-22, -14 - tuck * 3]];
    strokeLimb(ctx, legB, 10.5, '#151326', ink);
    strokeLimb(ctx, legA, 11.5, '#2a2442', ink);
    // boots
    ctx.fillStyle = '#181427';
    ctx.beginPath();
    ctx.ellipse(25, -15 - tuck * 8, 11, 6, 0.25, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-25, -11 - tuck * 3, 11, 5.6, -0.45, 0, TAU);
    ctx.fill();
    ctx.stroke();
  } else {
    const s = Math.sin(phase);
    const liftA = Math.max(0, Math.cos(phase));
    const liftB = Math.max(0, -Math.cos(phase));
    const footA: [number, number] = [4 + 24 * s, -2 - liftA * 20];
    const footB: [number, number] = [-4 - 24 * s, -2 - liftB * 20];
    const kneeA: [number, number] = [8 + 14 * s + liftA * 8, -24 - liftA * 6];
    const kneeB: [number, number] = [-2 - 14 * s + liftB * 8, -24 - liftB * 6];
    // back leg
    strokeLimb(ctx, [[-3, -52], kneeB, footB], 10.5, '#141222', ink);
    // front leg
    strokeLimb(ctx, [[1, -52], kneeA, footA], 11.5, '#29233f', ink);
    // boot highlights
    ctx.fillStyle = '#1a162b';
    ctx.beginPath();
    ctx.ellipse(footA[0] + 4, footA[1] + 1, 11, 6, 0.05, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(footA[0] - 2, footA[1] - 3, 4, 3);
    ctx.beginPath();
    ctx.ellipse(footB[0] + 3, footB[1] + 1, 10, 5.5, -0.05, 0, TAU);
    ctx.fillStyle = '#161327';
    ctx.fill();
    ctx.stroke();
  }

  // ---- torso (leaning into the run)
  ctx.save();
  ctx.translate(0, -52);
  ctx.rotate(lean);
  ctx.translate(0, 52);
  // tunic
  poly(ctx, [[-11, -54], [-12, -86], [2, -95], [15, -88], [14, -66], [11, -52]], vest, ink, 3);
  // darker side shadow
  poly(ctx, [[-11, -54], [-12, -86], [-5, -91], [-3, -54]], '#1b1730');
  // steel chest plate
  poly(ctx, [[2, -88], [15, -84], [13, -66], [3, -68]], steel, ink, 2.2);
  poly(ctx, [[5, -85], [12, -82], [11, -74], [5, -76]], steelHi);
  // leather strap
  ctx.strokeStyle = '#4a2c28';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -84);
  ctx.lineTo(9, -60);
  ctx.stroke();
  // belt + buckle
  ctx.fillStyle = '#3b2320';
  ctx.fillRect(-11, -57, 25, 5.5);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(1, -58, 6, 7.5);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(1, -58, 6, 7.5);
  ctx.restore();

  // ---- scarf (streaming left from the neck)
  const sw = Math.sin(now * 9.5) * 8;
  const sw2 = Math.sin(now * 9.5 + 1.2) * 7;
  ctx.beginPath();
  ctx.moveTo(4, -94);
  ctx.bezierCurveTo(-10, -104, -32, -92 + sw * 0.4, -54, -100 + sw);
  ctx.bezierCurveTo(-42, -90 + sw * 0.6, -52, -82 + sw2, -66, -84 + sw2);
  ctx.bezierCurveTo(-42, -80 + sw * 0.4, -20, -86, -2, -84);
  ctx.closePath();
  ctx.fillStyle = crimson;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = rgba(crimsonHi, 0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -94);
  ctx.bezierCurveTo(-14, -102, -32, -92 + sw * 0.4, -52, -99 + sw);
  ctx.stroke();

  // ---- head
  ctx.save();
  ctx.translate(5, -103);
  // hair/cowl back
  ctx.fillStyle = '#15122a';
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.bezierCurveTo(-18, -12, -8, -19, 4, -17);
  ctx.bezierCurveTo(15, -16, 19, -6, 15, 3);
  ctx.bezierCurveTo(8, 0, 2, 3, -2, 8);
  ctx.lineTo(-7, 12);
  ctx.lineTo(-7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // face profile
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-1, -10);
  ctx.bezierCurveTo(8, -12, 14, -6, 14, 0);
  ctx.lineTo(15.5, 2.5);
  ctx.lineTo(12.5, 3.2);
  ctx.quadraticCurveTo(12, 8, 6, 9.5);
  ctx.quadraticCurveTo(0, 10, -3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // brow & eye
  ctx.strokeStyle = '#2a1a1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -3.5);
  ctx.lineTo(11, -2.6);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(8.5, 0.2, 1.7, 1.3, -0.1, 0, TAU);
  ctx.fill();
  // crimson headband
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 14.2, -2.45, -0.5);
  ctx.stroke();
  ctx.strokeStyle = rgba(crimsonHi, 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 14.6, -2.3, -0.9);
  ctx.stroke();
  // headband tails
  const hb = Math.sin(now * 9.5 + 0.8) * 4;
  ctx.beginPath();
  ctx.moveTo(-12, -4);
  ctx.quadraticCurveTo(-24, -8 + hb, -34, -2 + hb);
  ctx.quadraticCurveTo(-24, -2 + hb * 0.5, -13, 1);
  ctx.closePath();
  ctx.fillStyle = crimson;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // ---- off-hand throw arm
  if (throwing) {
    const p = clamp(throwAge / 0.22, 0, 1);
    const reach = easeOutCubic(Math.min(1, p * 1.6));
    const hx = lerp(10, 36, reach);
    const hy = lerp(-72, -86, reach);
    strokeLimb(ctx, [[8, -84], [20, -80 - reach * 2], [hx, hy]], 7.5, '#2d2745', ink);
    if (p < 0.4) drawDagger(ctx, hx + 4, hy - 2, -0.15, 0.9, pal);
  }

  // ---- sword arm + sword
  const shoulder: [number, number] = [6, -86];
  if (slashing) {
    const p = clamp(slashAge / 0.2, 0, 1);
    const e = easeOutCubic(p);
    const a = pv.slashDir > 0 ? lerp(-2.25, 0.72, e) : lerp(0.78, -2.0, e);
    const r = 20;
    const hx = shoulder[0] + Math.cos(a) * r - 6;
    const hy = shoulder[1] + Math.sin(a) * r * 0.85 + 2;
    const elbowX = shoulder[0] + Math.cos(a - 0.6) * (r + 6);
    const elbowY = shoulder[1] + Math.sin(a - 0.6) * (r + 4);
    strokeLimb(ctx, [shoulder, [elbowX, elbowY], [hx, hy]], 8, '#2d2745', ink);
    // pauldron
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(shoulder[0] - 2, shoulder[1] - 1, 10, 7.5, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    drawBlade(ctx, hx, hy, a, 88, pal, { glow: 0.75 });
  } else if (guarding) {
    const p = clamp(guardAge / 0.36, 0, 1);
    const snap = easeOutCubic(Math.min(1, p * 4.5));
    const a = lerp(-0.35, -1.18, snap) + (p > 0.6 ? (p - 0.6) * 1.5 : 0);
    const hx = lerp(16, 26, snap);
    const hy = lerp(-74, -80, snap);
    strokeLimb(ctx, [shoulder, [18, -74], [hx, hy]], 8, '#2d2745', ink);
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(shoulder[0] - 2, shoulder[1] - 1, 10, 7.5, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    drawBlade(ctx, hx, hy, a, 86, pal, { glow: 0.65 + fft.high * 0.3 });
    // glint star at guard point
    const gl = Math.sin(clamp((guardAge - 0.06) / 0.12, 0, 1) * Math.PI);
    if (gl > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#fff6dc', gl * 0.9);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hx + 30, hy - 44 - 14 * gl);
      ctx.lineTo(hx + 30, hy - 44 + 14 * gl);
      ctx.moveTo(hx + 16, hy - 44);
      ctx.lineTo(hx + 44, hy - 44);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // trailing sword arm (carried low behind)
    let handX = -16 + Math.sin(phase) * 4;
    let handY = -62 + Math.cos(phase) * 3;
    let ang = 2.48 + Math.sin(phase) * 0.08;
    if (airborne) {
      const k = Math.sin(jumpP * Math.PI);
      handX = -12 - k * 6;
      handY = -74;
      ang = 2.2 - k * 0.5;
    }
    strokeLimb(ctx, [[-4, -84], [handX + 4, handY - 10], [handX, handY]], 8, '#2d2745', ink);
    // pauldron
    ctx.fillStyle = steel;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(shoulder[0] - 2, shoulder[1] - 1, 10, 7.5, -0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = steelHi;
    ctx.beginPath();
    ctx.ellipse(shoulder[0] - 3, shoulder[1] - 3.5, 5, 3, -0.3, 0, TAU);
    ctx.fill();
    drawBlade(ctx, handX, handY, ang, 86, pal, { glow: 0.25 + beatPulse * 0.15 });
  }

  ctx.restore();

  // red hurt flare
  if (hurt) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(230,60,40,${(1 - hurtAge / 0.3) * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(HIT_X, GROUND_Y - 60 - air.height, 44, 70, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Rival                                                              */
/* ------------------------------------------------------------------ */

export interface RivalExView {
  t: number;
  action: string;
  label?: string;
  final?: boolean;
}

export interface RivalView {
  tStart: number;
  tEnd: number;
  exchanges: RivalExView[];
  exStatus: ('pending' | 'hit' | 'miss')[];
  exResult: ('perfect' | 'good' | 'miss' | null)[];
  exResolvedAt: number[];
  defeatedAt?: number;
  finalHit?: boolean;
}

const EX_KEYS: Record<string, string> = {
  parry: 'L / C',
  slash: 'J / Z',
  jump: 'W / ↑',
  slide: 'S / ↓',
};

export function rivalPosition(def: { tStart: number; tEnd: number }, now: number, variant: number): { x: number; visible: boolean; alpha: number } {
  const rx = HIT_X + 252;
  if (now < def.tStart - 1.1 || now > def.tEnd + 0.15) return { x: rx, visible: false, alpha: 0 };
  let x = rx;
  let alpha = 1;
  if (now < def.tStart) {
    const p = smoothstep(def.tStart - 1.1, def.tStart, now);
    x = lerp(rx + 540, rx, easeOutCubic(p));
    alpha = smoothstep(0, 0.25, p);
  } else if (now > def.tEnd - 0.55) {
    const p = smoothstep(def.tEnd - 0.55, def.tEnd, now);
    x = rx + easeOutCubic(p) * (variant === 2 ? 520 : 180);
    alpha = 1 - p;
  }
  return { x, visible: true, alpha };
}

export function drawRival(ctx: CanvasRenderingContext2D, now: number, variant: number, rv: RivalView, pal: Palette, fft: FftBands, beatPulse: number): void {
  const pos = rivalPosition(rv, now, variant);
  if (!pos.visible) return;
  const ink = '#08050c';
  const armor = '#1a1420';
  const armorHi = '#352a3c';
  const steel = '#8f96a8';
  const gold = pal.accent;
  const crimson = '#9c1c24';
  const crimsonHi = '#e0463a';

  // Find next unresolved exchange
  let nextIdx = -1;
  for (let i = 0; i < rv.exchanges.length; i++) {
    if (rv.exStatus[i] === 'pending') {
      nextIdx = i;
      break;
    }
  }
  const next = nextIdx >= 0 ? rv.exchanges[nextIdx] : null;
  const sinceNext = next ? next.t - now : 99;
  const resolvedAll = nextIdx < 0;
  const defeatAge = rv.defeatedAt !== undefined ? now - rv.defeatedAt : -1;

  // Determine current action pose (swing/execute when exchange is within ±0.16s)
  let activeIdx = -1;
  for (let i = 0; i < rv.exchanges.length; i++) {
    if (Math.abs(now - rv.exchanges[i].t) < 0.18) activeIdx = i;
  }
  const active = activeIdx >= 0 ? rv.exchanges[activeIdx] : null;

  ctx.save();
  ctx.globalAlpha = pos.alpha;
  // defeated dissolve
  let dissolve = 0;
  if (defeatAge >= 0) dissolve = clamp(defeatAge / 1.1, 0, 1);
  if (dissolve >= 1 && variant !== 2) {
    // stay hidden once fully dissolved unless still within tEnd exit
  }

  const scale = 1.24;
  const breathe = Math.sin(now * 2.1) * 2;
  shadow(ctx, pos.x, 42, 0.42);

  ctx.translate(pos.x, GROUND_Y);
  if (dissolve > 0) {
    ctx.globalAlpha = pos.alpha * (1 - dissolve * 0.96);
    ctx.translate(dissolve * 12, dissolve * 8);
  }

  // ---- great cloak billowing behind (to the right, facing left)
  const cw = Math.sin(now * 3.1) * 8;
  ctx.beginPath();
  ctx.moveTo(16, -128);
  ctx.bezierCurveTo(48, -132, 76, -104 + cw, 108, -70 + cw * 1.2);
  ctx.bezierCurveTo(86, -64, 92, -38, 66, -22 + cw * 0.3);
  ctx.bezierCurveTo(52, -44, 30, -48, 12, -52);
  ctx.closePath();
  const cg = ctx.createLinearGradient(10, -120, 100, -30);
  cg.addColorStop(0, '#7c161e');
  cg.addColorStop(0.55, '#3c0d16');
  cg.addColorStop(1, '#1c0810');
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = rgba(crimsonHi, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, -126);
  ctx.bezierCurveTo(48, -131, 74, -104 + cw, 104, -72 + cw * 1.2);
  ctx.stroke();

  ctx.scale(scale, scale);

  // ---- legs (planted wide, armored)
  const lowSweep = active?.action === 'jump';
  const kneeBend = lowSweep ? 14 : 0;
  strokeLimb(ctx, [[8, -60], [24, -32 + kneeBend * 0.4], [32, -3]], 13, '#120e18', ink);
  strokeLimb(ctx, [[-6, -60], [-20 - kneeBend * 0.4, -30 + kneeBend * 0.5], [-28, -3]], 14, '#1c1626', ink);
  // sabatons
  ctx.fillStyle = '#241c2c';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  for (const [fx, dir] of [[32, 1], [-28, -1]] as [number, number][]) {
    ctx.beginPath();
    ctx.ellipse(fx + dir * 5, -3, 14, 6.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  // ---- torso (broad, black cuirass with gold filigree)
  ctx.save();
  ctx.translate(0, breathe * 0.4);
  ctx.rotate(lowSweep ? 0.1 : -0.02);
  poly(ctx, [[-22, -62], [-26, -112], [-10, -132], [20, -128], [30, -104], [24, -62]], armor, ink, 3.4);
  // cuirass plates
  poly(ctx, [[-20, -108], [-6, -126], [16, -122], [22, -102], [6, -92], [-14, -94]], armorHi, ink, 2.2);
  // gold filigree lines
  ctx.strokeStyle = rgba(gold, 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-12, -110);
  ctx.quadraticCurveTo(2, -100, 16, -108);
  ctx.moveTo(-8, -84);
  ctx.quadraticCurveTo(6, -76, 18, -84);
  ctx.stroke();
  // chest gem
  ctx.fillStyle = crimsonHi;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(3, -100, 5.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // belt / tassets
  ctx.fillStyle = '#2a1c24';
  ctx.fillRect(-22, -64, 48, 9);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(2, -59.5, 5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.stroke();
  // tasset skirt plates
  poly(ctx, [[-22, -55], [-8, -55], [-4, -24], [-20, -20]], '#241a2c', ink, 2.4);
  poly(ctx, [[10, -55], [24, -55], [30, -22], [14, -18]], '#2c2034', ink, 2.4);
  poly(ctx, [[-6, -55], [8, -55], [12, -22], [-2, -22]], '#1e1626', ink, 2.4);

  // ---- horned helm + head
  ctx.save();
  ctx.translate(-2, -138 + breathe * 0.3);
  ctx.rotate(lowSweep ? 0.12 : 0.03);
  // horns
  ctx.fillStyle = '#2a2030';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 12, -6);
    ctx.bezierCurveTo(dir * 28, -18, dir * 30, -34, dir * 42, -40);
    ctx.bezierCurveTo(dir * 32, -24, dir * 30, -8, dir * 16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // helm
  ctx.beginPath();
  ctx.moveTo(-17, 2);
  ctx.bezierCurveTo(-19, -16, -8, -24, 4, -22);
  ctx.bezierCurveTo(16, -20, 20, -8, 16, 6);
  ctx.lineTo(10, 16);
  ctx.lineTo(2, 9);
  ctx.lineTo(-4, 18);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fillStyle = '#231a2c';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
  // crown circlet
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.quadraticCurveTo(0, -18, 16, -8);
  ctx.stroke();
  // ember eyes (facing left)
  ctx.fillStyle = rgba(pal.ember, 0.92 + fft.high * 0.08);
  ctx.beginPath();
  ctx.ellipse(-10, -2, 3.2, 1.9, 0.25, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1, -2, 3.2, 1.9, -0.1, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ---- sword arm & greatsword
  const shoulder: [number, number] = [-12, -116];
  let pose: 'idle' | 'parry' | 'parryStrike' | 'open' | 'low' | 'high' | 'final' = 'idle';
  let handX = -34, handY = -94, bladeAng = -2.2; // blade pointing up-left when guard-ready
  const label = next?.label ?? '';
  if (active) {
    const ex = active;
    const age = now - ex.t;
    if (ex.action === 'parry') {
      if (age < 0) {
        pose = 'parry';
        handX = -30; handY = -160; bladeAng = -2.5;
      } else {
        pose = 'parryStrike';
        const p = clamp(age / 0.16, 0, 1);
        handX = lerp(-30, -52, easeOutCubic(p));
        handY = lerp(-160, -84, easeOutCubic(p));
        bladeAng = lerp(-2.5, 0.55, easeOutCubic(p));
      }
    } else if (ex.action === 'slash') {
      pose = ex.final ? 'final' : 'open';
    } else if (ex.action === 'jump') {
      pose = 'low';
    } else if (ex.action === 'slide') {
      pose = 'high';
    }
  } else if (resolvedAll) {
    pose = 'idle';
    handX = -28; handY = -70; bladeAng = 1.25;
  } else if (next) {
    // telegraph stances based on upcoming exchange
    if (next.action === 'parry') {
      const raise = smoothstep(1.5, 0.2, sinceNext);
      pose = 'parry';
      handX = lerp(-36, -30, raise);
      handY = lerp(-100, -162, raise);
      bladeAng = lerp(-1.8, -2.5, raise);
    } else if (next.action === 'slash') {
      pose = 'open';
    } else if (next.action === 'jump') {
      pose = 'low';
    } else if (next.action === 'slide') {
      pose = 'high';
    }
  }

  // shadowy "open" glint when rival is vulnerable to a slash
  if (pose === 'open' || pose === 'final') {
    const pulse = 0.65 + 0.35 * Math.sin(now * 12);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, -100, 4, 0, -100, 66);
    g.addColorStop(0, rgba(pose === 'final' ? '#ffe9a8' : gold, 0.5 * pulse + fft.mid * 0.15));
    g.addColorStop(1, rgba(gold, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-70, -170, 140, 140);
    ctx.restore();
    // gold diamond on chest
    ctx.save();
    ctx.translate(0, -100);
    ctx.rotate(Math.PI / 4);
    const ds = 10 + pulse * 2.5;
    ctx.fillStyle = rgba('#fff0c2', 0.95);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.fillRect(-ds, -ds, ds * 2, ds * 2);
    ctx.strokeRect(-ds, -ds, ds * 2, ds * 2);
    ctx.restore();
  }

  // low sweep crimson crescent when LEAP exchange active
  if (pose === 'low') {
    const sweep = active ? smoothstep(-0.2, 0.05, now - active.t) : 0.35 + 0.25 * Math.sin(now * 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const alpha = active ? clamp(1 - Math.abs(now - active.t) / 0.25, 0.15, 0.95) : 0.35 + 0.15 * Math.sin(now * 6);
    ctx.strokeStyle = rgba(crimsonHi, alpha);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-40, -6, 82, Math.PI * 0.86, Math.PI * 1.5 * (0.55 + sweep * 0.45));
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffd9a0', alpha * 0.8);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
  if (pose === 'high') {
    // high horizontal sweep ribbon at head height
    const alpha = active ? clamp(1 - Math.abs(now - active.t) / 0.25, 0.15, 0.95) : 0.34 + 0.14 * Math.sin(now * 6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(crimsonHi, alpha);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-150, -84);
    ctx.quadraticCurveTo(-60, -104, 22, -88);
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffe0b0', alpha * 0.8);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-146, -84);
    ctx.quadraticCurveTo(-60, -103, 18, -88);
    ctx.stroke();
    ctx.restore();
  }

  // arm
  const elbowX = (shoulder[0] + handX) / 2 - 16;
  const elbowY = (shoulder[1] + handY) / 2 + 10;
  strokeLimb(ctx, [shoulder, [elbowX, elbowY], [handX, handY]], 11, '#241b2e', ink);
  // pauldron spikes
  ctx.fillStyle = '#2b2134';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-26, -124);
  ctx.lineTo(-10, -134);
  ctx.lineTo(2, -122);
  ctx.lineTo(-12, -112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  fillPolySpike(ctx, -22, -128, -34, -150, -10, -134, '#2b2134', ink);
  // greatsword
  const bladeLen = pose === 'final' ? 118 : 112;
  drawBlade(ctx, handX, handY, bladeAng, bladeLen, pal, { width: 8.5, dark: false, glow: pose === 'open' || pose === 'final' ? 0.7 : 0.3 + fft.mid * 0.25 });
  // hilt gem
  ctx.fillStyle = crimsonHi;
  ctx.beginPath();
  ctx.arc(handX, handY, 4, 0, TAU);
  ctx.fill();
  ctx.restore(); // torso
  ctx.restore(); // transform

  // ------------------------------------------------------------------
  //  Telegraph label, countdown ring & health segments (screen space)
  // ------------------------------------------------------------------
  if (next && !resolvedAll && next.t - now < 2.4) {
    const labelTxt = next.label ?? next.action.toUpperCase();
    const keyTxt = EX_KEYS[next.action] ?? '';
    const ex = next.t - now;
    const urgent = ex < 0.45;
    const col = next.action === 'slash' || next.final ? '#ffe3a0' : next.action === 'parry' ? '#f4efe4' : '#ffb878';
    ctx.save();
    ctx.globalAlpha = pos.alpha;
    const ly = GROUND_Y - 250 - Math.sin(now * 2) * 2;
    // countdown ring
    const total = 1.3;
    const remain = clamp(ex / total, 0, 1);
    const rr = 24;
    ctx.lineWidth = 5;
    ctx.strokeStyle = rgba('#08050c', 0.7);
    ctx.beginPath();
    ctx.arc(pos.x, GROUND_Y - 118, rr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.9);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(pos.x, GROUND_Y - 118, rr, -Math.PI / 2, -Math.PI / 2 + TAU * remain);
    ctx.stroke();
    // centre diamond
    ctx.fillStyle = rgba(col, urgent ? 0.95 : 0.7);
    ctx.save();
    ctx.translate(pos.x, GROUND_Y - 118);
    ctx.rotate(Math.PI / 4);
    const ds = 6 + (urgent ? Math.sin(now * 22) * 1.5 : 0);
    ctx.fillRect(-ds, -ds, ds * 2, ds * 2);
    ctx.restore();
    // label
    const pop = urgent ? 1.08 : 1;
    ctx.save();
    ctx.translate(pos.x, ly);
    ctx.scale(pop, pop);
    outlinedText(ctx, labelTxt, 0, 0, '700 25px "Barlow Condensed", "Arial Narrow", sans-serif', col, '#0a060e', 6);
    if (next.final) outlinedText(ctx, 'THE LAST STROKE', 0, -25, '600 14px "Barlow Condensed", sans-serif', rgba('#ffd9a0', 0.9), '#0a060e', 4);
    // key hint
    ctx.font = '600 16px "Barlow Condensed", sans-serif';
    const kw = ctx.measureText(keyTxt).width + 20;
    ctx.fillStyle = rgba('#0b0710', 0.82);
    ctx.strokeStyle = rgba(col, 0.85);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-kw / 2, 16, kw, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(keyTxt, 0, 28.5);
    ctx.restore();
    ctx.restore();
  }

  // health segments above rival
  if (pos.visible && rv.exStatus.length > 0) {
    const n = rv.exchanges.length;
    const gapX = 11;
    const totalW = (n - 1) * gapX;
    const sx = pos.x - totalW / 2 + 14;
    const sy = GROUND_Y - 266;
    ctx.save();
    ctx.globalAlpha = pos.alpha * (1 - dissolve) * 0.95;
    // backing ink line so the pips stay readable over bright skies
    ctx.strokeStyle = rgba('#08050c', 0.55);
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + totalW, sy);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const st = rv.exStatus[i];
      const cx = sx + i * gapX;
      ctx.save();
      ctx.translate(cx, sy);
      ctx.rotate(Math.PI / 4);
      const s = rv.exchanges[i].final ? 4.8 : 3.5;
      if (st === 'hit') {
        ctx.fillStyle = rgba(gold, 0.38);
        ctx.strokeStyle = rgba(gold, 0.6);
        ctx.lineWidth = 1.4;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
      } else if (st === 'miss') {
        ctx.fillStyle = rgba('#b3272d', 0.9);
        ctx.strokeStyle = rgba('#ff9a80', 0.75);
        ctx.lineWidth = 1.4;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
      } else {
        ctx.fillStyle = i === nextIdx ? '#fff0c2' : rgba('#f4e6cc', 0.42);
        ctx.strokeStyle = rgba('#08050c', 0.85);
        ctx.lineWidth = 1.8;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

function fillPolySpike(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, fill: string, stroke: string): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/*  Rival final cinematic burst                                        */
/* ------------------------------------------------------------------ */

export function drawFinalFlash(ctx: CanvasRenderingContext2D, now: number, at: number, pal: Palette): void {
  const age = now - at;
  if (age < 0 || age > 1.6) return;
  const x = HIT_X + 252;
  const y = GROUND_Y - 150;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const p = clamp(age / 0.5, 0, 1);
  // expanding gold-crimson rings
  for (let k = 0; k < 3; k++) {
    const pk = clamp((age - k * 0.08) / 0.7, 0, 1);
    if (pk <= 0 || pk >= 1) continue;
    const r = 20 + easeOutCubic(pk) * (260 + k * 90);
    ctx.strokeStyle = rgba(k === 0 ? '#fff2cf' : k === 1 ? pal.accent : pal.accent2, (1 - pk) * 0.85);
    ctx.lineWidth = 10 * (1 - pk) + 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  }
  // diagonal cross slash beams
  const beamA = clamp(1 - age / 0.55, 0, 1);
  if (beamA > 0) {
    for (const sgn of [-1, 1]) {
      const len = easeOutCubic(clamp(age / 0.16, 0, 1)) * 620;
      const g = ctx.createLinearGradient(x - len * 0.5, y - sgn * len * 0.45, x + len * 0.5, y + sgn * len * 0.45);
      g.addColorStop(0, rgba('#fff6dc', 0));
      g.addColorStop(0.5, rgba('#fff6dc', beamA));
      g.addColorStop(1, rgba(pal.accent, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 26 * beamA + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - len * 0.5, y - sgn * len * 0.45);
      ctx.lineTo(x + len * 0.5, y + sgn * len * 0.45);
      ctx.stroke();
    }
  }
  // shock flare
  if (p < 1) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 360 * p + 40);
    g.addColorStop(0, rgba('#fff6dc', (1 - p) * 0.95));
    g.addColorStop(0.4, rgba(pal.accent, (1 - p) * 0.55));
    g.addColorStop(1, rgba(pal.accent2, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Rings                                                              */
/* ------------------------------------------------------------------ */

export function drawRing(ctx: CanvasRenderingContext2D, def: RingDef, x: number, now: number, pal: Palette, fft: FftBands, beatPulse: number): void {
  const y = GROUND_Y - def.h;
  const appear = clamp((def.t - now) / 0.25, 0, 1);
  const pulse = 1 + beatPulse * 0.09 + fft.mid * 0.05;
  const r = 17 * (0.6 + 0.4 * easeOutCubic(appear)) * pulse;

  ctx.save();
  ctx.translate(x, y);
  // warm glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.6);
  g.addColorStop(0, rgba(pal.accent, 0.36 + fft.mid * 0.12));
  g.addColorStop(1, rgba(pal.accent, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r * 2.7, -r * 2.7, r * 5.4, r * 5.4);
  ctx.restore();
  // ink backing ring
  ctx.strokeStyle = rgba('#08050c', 0.8);
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  // gold ring
  const rg = ctx.createLinearGradient(-r, -r, r, r);
  rg.addColorStop(0, '#fff3c9');
  rg.addColorStop(0.5, pal.accent);
  rg.addColorStop(1, '#d2772e');
  ctx.strokeStyle = rg;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  // inner thin ring
  ctx.strokeStyle = rgba('#fff6da', 0.75);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 5, 0, TAU);
  ctx.stroke();
  // rotating diamond ember core
  ctx.save();
  ctx.rotate(now * 2.2);
  const ds = 5.2 + beatPulse * 1.2;
  ctx.fillStyle = '#fff0be';
  ctx.strokeStyle = '#b3371f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -ds);
  ctx.lineTo(ds, 0);
  ctx.lineTo(0, ds);
  ctx.lineTo(-ds, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // little orbiting spark
  const oa = now * 4.2 + def.t * 3.1;
  ctx.fillStyle = '#fff2c8';
  ctx.beginPath();
  ctx.arc(Math.cos(oa) * (r + 5), Math.sin(oa) * (r + 5), 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Obstacles                                                          */
/* ------------------------------------------------------------------ */

function chevrons(ctx: CanvasRenderingContext2D, x: number, y: number, dir: -1 | 1, now: number, pal: Palette, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  for (let k = 0; k < 2; k++) {
    const ph = (now * 3.2 + k * 0.5) % 1;
    const yy = dir * (-6 + k * 12 + ph * 5);
    const a = alpha * (0.45 + 0.55 * (1 - ph)) * (k === 0 ? 1 : 0.75);
    ctx.strokeStyle = rgba('#ffe3a8', a);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, yy - dir * 5);
    ctx.lineTo(0, yy + dir * 5);
    ctx.lineTo(11, yy - dir * 5);
    ctx.stroke();
    ctx.strokeStyle = rgba('#2a1408', a * 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export interface ObstacleView {
  status: string;
  result: string | null;
  resolvedAt: number;
}

export function drawObstacle(ctx: CanvasRenderingContext2D, def: EventDef, x: number, now: number, pal: Palette, fft: FftBands, beatPulse: number, rt: ObstacleView): void {
  const kind = def.kind ?? 'spikes';
  const t = def.t ?? 0;
  const dt = t - now;

  if (kind === 'flame') {
    shadow(ctx, x, 34, 0.35);
    // scorched base log pile
    ctx.save();
    ctx.translate(x, GROUND_Y + 2);
    ctx.fillStyle = pal.ink;
    for (let i = 0; i < 3; i++) {
      const a = -0.35 + i * 0.35;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.roundRect(-26, -8, 52, 11, 4);
      ctx.fill();
      ctx.restore();
    }
    // glow pool
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gl = 110 + fft.bass * 50 + beatPulse * 20;
    const g = ctx.createRadialGradient(0, -34, 4, 0, -34, gl);
    g.addColorStop(0, rgba(pal.ember, 0.55 + fft.bass * 0.15));
    g.addColorStop(0.5, rgba(pal.sunGlow, 0.22));
    g.addColorStop(1, rgba(pal.sunGlow, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-gl, -34 - gl, gl * 2, gl * 2);
    ctx.restore();
    // flames: layered tongues from deep crimson roots to pale tips
    const inten = 0.92 + fft.bass * 0.22 + beatPulse * 0.06;
    const drawTongue = (fx: number, hgt: number, w: number, lean: number, phase: number, outer: boolean) => {
      const g = ctx.createLinearGradient(0, 0, 0, -hgt);
      if (outer) {
        g.addColorStop(0, '#b3271f');
        g.addColorStop(0.35, pal.accent2);
        g.addColorStop(0.72, pal.ember);
        g.addColorStop(1, mixHex(pal.accent, '#ffe6b0', 0.45));
      } else {
        g.addColorStop(0, pal.accent);
        g.addColorStop(0.5, mixHex(pal.accent, '#fff0c8', 0.55));
        g.addColorStop(1, '#fff6de');
      }
      ctx.beginPath();
      ctx.moveTo(fx - w, 0);
      // left belly curving into an S-shaped licking tip
      ctx.bezierCurveTo(fx - w * 1.55, -hgt * 0.34, fx - w * 0.3 + lean * 0.3, -hgt * 0.58, fx + lean, -hgt);
      ctx.bezierCurveTo(fx + lean * 0.4 + w * 0.7, -hgt * 0.62, fx + w * 1.35, -hgt * 0.34, fx + w, 0);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      if (outer) {
        ctx.strokeStyle = rgba(pal.ink, 0.55);
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      void phase;
    };
    for (let k = 0; k < 5; k++) {
      const fx = (k - 2) * 11;
      const base = k === 2 ? 92 : k === 1 || k === 3 ? 70 : 46;
      const hgt = base * inten * (0.86 + 0.14 * Math.abs(Math.sin(now * 11 + k * 2.2)));
      const lean = Math.sin(now * 9 + k * 1.7) * (10 + k * 1.5);
      drawTongue(fx, hgt, 11, lean, k, true);
    }
    for (let k = 0; k < 3; k++) {
      const fx = (k - 1) * 9;
      const hgt = (k === 1 ? 62 : 40) * inten * (0.85 + 0.15 * Math.abs(Math.sin(now * 14 + k * 1.3)));
      const lean = Math.sin(now * 11 + k * 2.1) * 6;
      drawTongue(fx, hgt, 7.5, lean, k + 3, false);
    }
    ctx.restore();
    if (dt > 0.2 && dt < 1.7) chevrons(ctx, x, GROUND_Y - 132, -1, now, pal, clamp((1.7 - dt) / 0.4, 0, 1) * 0.85);
    return;
  }

  if (kind === 'spikes') {
    shadow(ctx, x, 42, 0.36);
    ctx.save();
    ctx.translate(x, GROUND_Y + 2);
    // base bar
    ctx.fillStyle = '#17121f';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-46, -12, 92, 12, 3);
    ctx.fill();
    ctx.stroke();
    // spikes
    for (let i = 0; i < 4; i++) {
      const sx = -33 + i * 22;
      const hgt = i % 2 === 0 ? 66 : 54;
      const lean = (i - 1.5) * 3;
      ctx.beginPath();
      ctx.moveTo(sx - 9, -8);
      ctx.lineTo(sx + lean, -hgt);
      ctx.lineTo(sx + 9, -8);
      ctx.closePath();
      const sg = ctx.createLinearGradient(sx - 8, -8, sx + 8, -hgt);
      sg.addColorStop(0, '#2a2638');
      sg.addColorStop(0.55, '#8b92a6');
      sg.addColorStop(1, '#e8edf4');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      // rim glint
      ctx.strokeStyle = rgba('#ffffff', 0.55 + fft.high * 0.25);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx + lean, -hgt + 4);
      ctx.lineTo(sx + 5, -14);
      ctx.stroke();
    }
    // crimson warning ribbon tied across the bar
    const wv = Math.sin(now * 6) * 4;
    ctx.fillStyle = '#a5222a';
    ctx.beginPath();
    ctx.moveTo(-44, -10);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-16, -30 + wv);
    ctx.lineTo(-46, -26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
    if (dt > 0.2 && dt < 1.7) chevrons(ctx, x, GROUND_Y - 124, -1, now, pal, clamp((1.7 - dt) / 0.4, 0, 1) * 0.85);
    return;
  }

  if (kind === 'beam') {
    // overhead girder hanging on chains; must slide beneath
    ctx.save();
    const yC = GROUND_Y - 76; // center y of girder (~520)
    const barW = 176;
    const barH = 52;
    // chains from top of stage
    ctx.strokeStyle = rgba('#0c0912', 0.9);
    ctx.lineWidth = 5;
    for (const off of [-62, 62]) {
      ctx.beginPath();
      ctx.moveTo(x + off, -10);
      ctx.lineTo(x + off, yC - barH / 2 - 4);
      ctx.stroke();
      ctx.strokeStyle = rgba(pal.groundEdge, 0.22);
      ctx.lineWidth = 1.6;
      for (let yy = 14; yy < yC - barH / 2 - 10; yy += 26) {
        ctx.beginPath();
        ctx.moveTo(x + off - 5, yy);
        ctx.lineTo(x + off + 5, yy + 10);
        ctx.stroke();
      }
      ctx.strokeStyle = rgba('#0c0912', 0.9);
      ctx.lineWidth = 5;
    }
    // girder body
    ctx.translate(x, yC);
    ctx.beginPath();
    ctx.roundRect(-barW / 2, -barH / 2, barW, barH, 6);
    const bg = ctx.createLinearGradient(0, -barH / 2, 0, barH / 2);
    bg.addColorStop(0, '#4a4358');
    bg.addColorStop(0.4, '#231d30');
    bg.addColorStop(1, '#100c18');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // rivets
    ctx.fillStyle = rgba('#d7deea', 0.55);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-barW / 2 + 18 + i * 28, -barH / 2 + 10, 2.6, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-barW / 2 + 18 + i * 28, barH / 2 - 10, 2.6, 0, TAU);
      ctx.fill();
    }
    // downward teeth (iron fangs) along the bottom
    for (let i = 0; i < 5; i++) {
      const tx = -barW / 2 + 26 + i * 31;
      poly(ctx, [[tx - 10, barH / 2 - 2], [tx, barH / 2 + 16], [tx + 10, barH / 2 - 2]], '#2c2638', pal.ink, 2.2);
    }
    // edge highlight
    ctx.strokeStyle = rgba(pal.groundEdge, 0.55 + fft.high * 0.25);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-barW / 2 + 8, -barH / 2 + 3);
    ctx.lineTo(barW / 2 - 8, -barH / 2 + 3);
    ctx.stroke();
    // crimson cloth streamers
    const wv = Math.sin(now * 7) * 7;
    ctx.fillStyle = '#a8232a';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    for (const sx of [-48, 40]) {
      ctx.beginPath();
      ctx.moveTo(sx, barH / 2 - 4);
      ctx.quadraticCurveTo(sx - 12, barH / 2 + 20, sx - 26 + wv, barH / 2 + 34);
      ctx.quadraticCurveTo(sx - 6, barH / 2 + 24, sx + 12, barH / 2 - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (dt > 0.2 && dt < 1.7) chevrons(ctx, x, GROUND_Y - 146 + 8, 1, now, pal, clamp((1.7 - dt) / 0.4, 0, 1) * 0.85);
    return;
  }

  if (kind === 'gap') {
    // warning chevrons + ember glow above the pit (pit itself is cut into the ground)
    if (dt > 0.15 && dt < 1.75) {
      chevrons(ctx, x, GROUND_Y - 122, -1, now, pal, clamp((1.75 - dt) / 0.4, 0, 1) * 0.9);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, GROUND_Y + 14, 4, x, GROUND_Y + 14, 96 + fft.bass * 26);
    g.addColorStop(0, rgba(pal.ember, 0.35 + fft.bass * 0.15));
    g.addColorStop(1, rgba(pal.ember, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 130, GROUND_Y - 100, 260, 230);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Enemies                                                            */
/* ------------------------------------------------------------------ */

export interface EnemyView {
  stage: number;
  status: 'pending' | 'resolved' | 'failed' | 'active' | 'done';
  result: 'perfect' | 'good' | 'miss' | null;
  resolvedAt: number;
  parriedAt?: number;
  brokenAt?: number;
  killedAt?: number;
  boltAt?: number;
  riposteHit?: boolean;
  struckAt?: number;
}

function groundedEnemyX(def: EventDef, now: number, xAtNow: number): number {
  return xAtNow;
}

export function drawEnemy(ctx: CanvasRenderingContext2D, def: EventDef, ev: EnemyView, x: number, now: number, pal: Palette, fft: FftBands, beatPulse: number): void {
  const t = def.t ?? 0;
  const dt = t - now;
  const killed = ev.status === 'resolved' && (ev.killedAt === undefined || now >= ev.killedAt);
  const isDuellistRetreat = def.type === 'duelist' && ev.status === 'resolved' && ev.riposteHit === false;
  const failed = ev.status === 'failed';

  // dissolve after death
  let alpha = 1;
  let scale = 1;
  let xOff = 0;
  let yOff = 0;
  if (killed && !isDuellistRetreat) {
    const age = now - (ev.killedAt ?? ev.resolvedAt);
    if (age > 0.62) return;
    const p = clamp(age / 0.62, 0, 1);
    alpha = 1 - p;
    scale = 1 + easeOutCubic(p) * 0.18;
    xOff = 26 + age * 130;
    yOff = -age * 40;
  } else if (isDuellistRetreat) {
    const age = now - ev.resolvedAt;
    if (age > 0.55) return;
    const p = clamp(age / 0.55, 0, 1);
    alpha = (1 - p) * 0.9;
    xOff = easeOutCubic(p) * 180;
    yOff = -easeOutCubic(p) * 30;
  }
  if (ev.status === 'failed' && now - ev.resolvedAt > 2.2) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x + xOff, GROUND_Y + yOff);

  if (def.type === 'melee') drawMelee(ctx, ev, x, now, dt, pal, fft, beatPulse, failed, killed, scale);
  else if (def.type === 'shield') drawShield(ctx, ev, x, now, dt, pal, fft, beatPulse, failed, killed, scale);
  else if (def.type === 'duelist') drawDuelist(ctx, ev, now, dt, pal, fft, beatPulse, failed, killed, scale);
  ctx.restore();
}

function drawMelee(
  ctx: CanvasRenderingContext2D, ev: EnemyView, worldX: number, now: number, dt: number, pal: Palette, fft: FftBands, beatPulse: number,
  failed: boolean, killed: boolean, scale: number,
): void {
  const ink = '#08050c';
  shadow(ctx, worldX, 24, 0.36);
  ctx.scale(scale, scale);
  const phase = now * 12.5 + worldX * 0.01;
  const raise = smoothstep(0.72, 0.12, dt); // raises blade as it closes in
  const strike = failed && now - ev.resolvedAt < 0.24;
  // tattered cloak trailing right
  const wave = Math.sin(now * 8 + worldX * 0.03) * 6;
  ctx.beginPath();
  ctx.moveTo(6, -82);
  ctx.bezierCurveTo(28, -86, 44, -66 + wave, 62, -48 + wave);
  ctx.bezierCurveTo(44, -48, 44, -34, 26, -30);
  ctx.bezierCurveTo(24, -46, 12, -50, 2, -52);
  ctx.closePath();
  ctx.fillStyle = '#1a1526';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  // legs
  const s = Math.sin(phase);
  strokeLimb(ctx, [[4, -48], [4 + 14 * s, -24], [6 + 22 * s, -2 + Math.max(0, -Math.cos(phase)) * 14]], 10, '#15111e', ink);
  strokeLimb(ctx, [[-2, -48], [-2 - 14 * s, -24], [-4 - 22 * s, -2 + Math.max(0, Math.cos(phase)) * 14]], 10.5, '#241c2e', ink);
  // torso hunched
  poly(ctx, [[-13, -48], [-16, -80], [-2, -90], [12, -80], [12, -48]], '#2a2032', ink, 3);
  // sash (crimson)
  ctx.strokeStyle = '#a3242c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, -78);
  ctx.lineTo(10, -56);
  ctx.stroke();
  // pauldron
  poly(ctx, [[-18, -84], [-6, -92], [4, -84], [-8, -76]], '#4e4a5e', ink, 2.2);
  // head: hood with pale mask
  ctx.save();
  ctx.translate(-4, -100);
  ctx.fillStyle = '#1d1829';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.bezierCurveTo(-18, -10, -6, -18, 6, -14);
  ctx.bezierCurveTo(16, -10, 16, 2, 10, 10);
  ctx.lineTo(2, 6);
  ctx.lineTo(-4, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // bone mask (facing left)
  ctx.fillStyle = '#e8dfcf';
  ctx.beginPath();
  ctx.ellipse(-7, 0, 8, 9.5, 0.1, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // eye slits
  ctx.fillStyle = rgba(pal.ember, 0.95 + fft.high * 0.05);
  ctx.beginPath();
  ctx.ellipse(-10.5, -1.5, 3.2, 1.7, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillRect(-13, 4, 9, 1.6);
  ctx.restore();
  // scimitar arm
  const sh: [number, number] = [-12, -82];
  let hx = -26, hy = -70, ang = 2.65;
  if (strike) {
    const p = clamp((now - ev.resolvedAt) / 0.2, 0, 1);
    hx = lerp(-20, -42, easeOutCubic(p));
    hy = lerp(-128, -64, easeOutCubic(p));
    ang = lerp(-2.6, 0.5, easeOutCubic(p));
  } else if (dt < 1.4) {
    hx = lerp(-24, -20, raise);
    hy = lerp(-86, -126, raise);
    ang = lerp(2.5, -2.55, raise);
  }
  strokeLimb(ctx, [sh, [(sh[0] + hx) / 2 - 8, (sh[1] + hy) / 2 + 4], [hx, hy]], 8, '#2a2032', ink);
  drawBlade(ctx, hx, hy, ang, 62, pal, { width: 4.8, glow: raise > 0.5 && !killed ? 0.45 + fft.high * 0.3 : 0.15 });
  // telegraph glint when blade is raised
  if (!failed && !killed && dt < 0.75 && dt > -0.2) {
    const gl = clamp(1 - Math.abs(dt - 0.25) / 0.5, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#fff3d0', gl * 0.9);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-30 - 10 * gl, -142);
    ctx.lineTo(-30 + 10 * gl, -142);
    ctx.moveTo(-30, -142 - 12 * gl);
    ctx.lineTo(-30, -142 + 12 * gl);
    ctx.stroke();
    ctx.restore();
  }
}

function drawShield(
  ctx: CanvasRenderingContext2D, ev: EnemyView, worldX: number, now: number, dt: number, pal: Palette, fft: FftBands, beatPulse: number,
  failed: boolean, killed: boolean, scale: number,
): void {
  const ink = '#08050c';
  shadow(ctx, worldX, 36, 0.4);
  ctx.scale(scale, scale);
  const phase = now * 9.2 + worldX * 0.01;
  const broken = ev.stage >= 1 || killed;
  const secondWind = ev.stage >= 1 && !killed && !failed;
  // legs (heavy stomp)
  const s = Math.sin(phase);
  strokeLimb(ctx, [[8, -52], [16 + 10 * s, -28], [14 + 14 * s, -2]], 13, '#15111e', ink);
  strokeLimb(ctx, [[-8, -52], [-14 - 10 * s, -28], [-16 - 14 * s, -2]], 13.5, '#221a2c', ink);
  // torso (broad)
  poly(ctx, [[-24, -56], [-30, -96], [-10, -114], [18, -108], [26, -84], [20, -54]], '#2a2134', ink, 3.2);
  // armor plates
  poly(ctx, [[-26, -94], [-10, -112], [14, -106], [20, -86], [2, -72], [-20, -78]], '#575168', ink, 2.4);
  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-4, -88, 6, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // plume / helmet
  ctx.save();
  ctx.translate(4, -124);
  // helm
  ctx.fillStyle = '#2d2638';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-16, 6);
  ctx.bezierCurveTo(-18, -12, -6, -20, 6, -18);
  ctx.bezierCurveTo(18, -14, 20, 0, 14, 10);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // visor slit
  ctx.fillStyle = ink;
  ctx.fillRect(-14, -3, 22, 4.4);
  ctx.fillStyle = rgba(pal.ember, 0.9 + fft.high * 0.1);
  ctx.fillRect(-11, -2.2, 4, 2.2);
  ctx.fillRect(-3, -2.2, 4, 2.2);
  // crimson plume flowing back
  const pw = Math.sin(now * 5 + 1) * 6;
  ctx.beginPath();
  ctx.moveTo(-2, -17);
  ctx.bezierCurveTo(12, -36, 34, -34 + pw, 50, -22 + pw);
  ctx.bezierCurveTo(32, -24, 18, -18, 6, -10);
  ctx.closePath();
  ctx.fillStyle = '#b3272d';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  if (!broken) {
    // tower shield facing left (front)
    const shx = -40;
    const shy = -62;
    const sway = Math.sin(now * 6) * 2;
    ctx.save();
    ctx.translate(shx + sway, shy);
    ctx.rotate(-0.04);
    // outline body
    ctx.beginPath();
    ctx.moveTo(-24, -48);
    ctx.quadraticCurveTo(0, -58, 24, -46);
    ctx.lineTo(22, 18);
    ctx.quadraticCurveTo(0, 46, -22, 18);
    ctx.closePath();
    const sg = ctx.createLinearGradient(-24, -50, 24, 40);
    sg.addColorStop(0, '#eef2f7');
    sg.addColorStop(0.35, '#a9b4c4');
    sg.addColorStop(0.75, '#5c6478');
    sg.addColorStop(1, '#343a4c');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.6;
    ctx.stroke();
    // crimson chevron
    ctx.fillStyle = '#a8232a';
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.lineTo(0, -26);
    ctx.lineTo(20, -6);
    ctx.lineTo(20, 8);
    ctx.lineTo(0, -12);
    ctx.lineTo(-20, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(ink, 0.7);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // gold boss & rivets
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 12, 9, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba('#fff3d0', 0.7);
    ctx.beginPath();
    ctx.arc(-2.5, 9.5, 3, 0, TAU);
    ctx.fill();
    for (const [rx, ry] of [[-15, -36], [15, -35], [-14, 26], [14, 26]]) {
      ctx.fillStyle = '#d7deea';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // rim glint (telegraph)
    if (dt < 0.85 && !failed && !killed) {
      const gl = clamp(1 - Math.abs(dt - 0.3) / 0.5, 0, 1);
      ctx.strokeStyle = rgba('#fff6dc', gl * 0.9);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, -46);
      ctx.quadraticCurveTo(0, -57, 22, -45);
      ctx.stroke();
    }
    ctx.restore();
    // arm holding shield (behind)
    strokeLimb(ctx, [[-18, -88], [-30, -74], [-38, -62]], 11, '#2a2134', ink);
  } else {
    // broken shield arm: jagged stub & exposed knight with raised sword for follow-up
    ctx.save();
    ctx.translate(-30, -70);
    // jagged remaining shield piece
    poly(ctx, [[-6, -26], [10, -30], [14, -8], [4, 2], [8, 24], [-4, 14], [-12, 22], [-10, -2]], '#5c6478', ink, 2.6);
    ctx.strokeStyle = rgba('#e8edf4', 0.7);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(10, -28);
    ctx.lineTo(4, -10);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.restore();
    // raised sword arm (second strike wind-up)
    const sh: [number, number] = [-18, -90];
    let hx = -20, hy = -150, ang = -1.75;
    if (secondWind) {
      const fdt = (ev.resolvedAt + 0.5 - now); // not used precisely; pulse
      const wig = Math.sin(now * 9) * 3;
      hx = -24 + wig; hy = -150; ang = -1.85 + Math.sin(now * 7) * 0.08;
      void fdt;
    }
    if (failed) {
      const p = clamp((now - ev.resolvedAt) / 0.2, 0, 1);
      hx = lerp(-20, -50, easeOutCubic(p));
      hy = lerp(-150, -66, easeOutCubic(p));
      ang = lerp(-1.9, 0.55, easeOutCubic(p));
    } else if (ev.stage === 1 && ev.struckAt !== undefined && now >= ev.struckAt) {
      hx = -48; hy = -64; ang = 0.5;
    }
    strokeLimb(ctx, [sh, [(sh[0] + hx) / 2 - 14, (sh[1] + hy) / 2], [hx, hy]], 10, '#2a2134', ink);
    drawBlade(ctx, hx, hy, ang, 76, pal, { width: 6, glow: secondWind ? 0.65 + beatPulse * 0.25 : 0.25 });
    if (secondWind) {
      // opening marker: gold diamond on chest with closing ring
      const pulse = 0.7 + 0.3 * Math.sin(now * 14);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(2, -86, 2, 2, -86, 48);
      g.addColorStop(0, rgba(pal.accent, 0.5 * pulse));
      g.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-50, -136, 104, 100);
      ctx.restore();
      ctx.save();
      ctx.translate(2, -86);
      ctx.rotate(Math.PI / 4);
      const ds = 8 + pulse * 2;
      ctx.fillStyle = '#fff0c2';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.fillRect(-ds, -ds, ds * 2, ds * 2);
      ctx.strokeRect(-ds, -ds, ds * 2, ds * 2);
      ctx.restore();
    }
  }

  // telegraph glint before first hit
  if (!broken && dt < 0.8 && dt > -0.2 && !failed && !killed) {
    const gl = clamp(1 - Math.abs(dt - 0.25) / 0.5, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#fff3d0', gl * 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-56, -118);
    ctx.lineTo(-40, -118);
    ctx.moveTo(-48, -126);
    ctx.lineTo(-48, -110);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDuelist(
  ctx: CanvasRenderingContext2D, ev: EnemyView, now: number, dt: number, pal: Palette, fft: FftBands, beatPulse: number,
  failed: boolean, killed: boolean, scale: number,
): void {
  const ink = '#08050c';
  shadow(ctx, 0, 26, 0.36);
  const stag = ev.stage >= 1 && !killed && !failed;
  const parriedPulse = stag && ev.parriedAt !== undefined ? clamp(1 - (now - ev.parriedAt) / 0.35, 0, 1) : 0;
  ctx.scale(scale * (1 - parriedPulse * 0.04), scale);

  const phase = now * 12;
  const gate = dt < 0.6;
  // long crimson coat tails streaming behind (right)
  const wave = Math.sin(now * 9) * 7;
  ctx.beginPath();
  ctx.moveTo(4, -82);
  ctx.bezierCurveTo(28, -78, 52, -62 + wave, 82, -42 + wave * 1.3);
  ctx.bezierCurveTo(62, -42, 66, -28, 44, -24 + wave * 0.3);
  ctx.bezierCurveTo(34, -44, 16, -48, 2, -50);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, -80, 80, -30);
  cg.addColorStop(0, '#b1272f');
  cg.addColorStop(1, '#4a1018');
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  // slim legs (gliding lunge)
  const s = Math.sin(phase);
  const lunge = gate && !stag ? smoothstep(0.6, 0.0, dt) : 0;
  strokeLimb(ctx, [[6, -50], [14 + 12 * s - lunge * 10, -26], [8 + 20 * s - lunge * 22, -2]], 8.5, '#181322', ink);
  strokeLimb(ctx, [[-4, -50], [-8 - 12 * s + lunge * 8, -26], [-10 - 20 * s + lunge * 16, -2]], 9, '#29203a', ink);
  // slim torso with crimson sash
  ctx.save();
  if (stag) ctx.rotate(-0.16);
  poly(ctx, [[-11, -50], [-13, -86], [0, -94], [12, -86], [12, -50]], '#2b2238', ink, 2.8);
  ctx.strokeStyle = '#b1272f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, -84);
  ctx.lineTo(10, -54);
  ctx.stroke();
  // silver breastplate glint
  poly(ctx, [[-8, -82], [6, -88], [9, -72], [-4, -68]], '#8f98aa', ink, 2);
  // head: wide-brimmed plumed hat + half mask
  ctx.save();
  ctx.translate(-2, -102);
  ctx.rotate(gate ? -0.12 : 0.03);
  // face/mask
  ctx.fillStyle = '#e3d9cc';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-5, 2, 7.5, 8.5, 0.1, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // mask eye slit
  ctx.fillStyle = ink;
  ctx.fillRect(-11, -1, 9, 2.6);
  // hat brim
  ctx.fillStyle = '#1b1526';
  ctx.beginPath();
  ctx.ellipse(0, -6, 26, 6.5, -0.06, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // crown
  ctx.beginPath();
  ctx.moveTo(-13, -8);
  ctx.quadraticCurveTo(-10, -24, 2, -24);
  ctx.quadraticCurveTo(12, -22, 14, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // hat band
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.quadraticCurveTo(0, -14, 13, -9);
  ctx.stroke();
  // crimson plume
  const pw = Math.sin(now * 6) * 5;
  ctx.beginPath();
  ctx.moveTo(8, -20);
  ctx.bezierCurveTo(22, -36, 44, -30 + pw, 56, -14 + pw);
  ctx.bezierCurveTo(38, -18, 22, -14, 10, -10);
  ctx.closePath();
  ctx.fillStyle = '#c22c33';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.restore(); // torso rotation

  // rapier arm
  const sh: [number, number] = [-10, -84];
  let hx = -24, hy = -78, ang = -1.5; // pointing left toward player
  if (failed && now - ev.resolvedAt < 0.28) {
    const p = clamp((now - ev.resolvedAt) / 0.2, 0, 1);
    hx = lerp(-26, -50, easeOutCubic(p));
    hy = -82;
    ang = Math.PI + 0.02;
  } else if (stag) {
    // knocked wide, open for riposte
    hx = 24; hy = -116; ang = -0.85;
  } else if (gate) {
    const r = smoothstep(0.6, 0.05, dt);
    hx = lerp(-26, -34, r) - lunge * 14;
    hy = lerp(-70, -84, r);
    ang = Math.PI + lerp(0.35, 0.02, r);
  }
  strokeLimb(ctx, [sh, [(sh[0] + hx) / 2 - 8, (sh[1] + hy) / 2 + 2], [hx, hy]], 7.5, '#2b2238', ink);
  // rapier: thin blade, cup hilt
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(5, -1.7);
  ctx.lineTo(84, -0.6);
  ctx.lineTo(92, 0);
  ctx.lineTo(84, 0.8);
  ctx.lineTo(5, 1.7);
  ctx.closePath();
  ctx.fillStyle = '#dfe5ee';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (!stag) {
    ctx.strokeStyle = rgba('#ffffff', 0.65 + fft.high * 0.3);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8, -0.4);
    ctx.lineTo(88, 0);
    ctx.stroke();
  }
  // cup hilt
  ctx.fillStyle = pal.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, -Math.PI * 0.55, Math.PI * 0.55);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // telegraph thrust gleam
  if (gate && !stag && !failed && !killed && dt > -0.2) {
    const gl = clamp(1 - Math.abs(dt - 0.2) / 0.42, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffe9c0', gl * 0.95);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-50 - 13 * gl, -84);
    ctx.lineTo(-50 + 13 * gl, -84);
    ctx.moveTo(-50, -84 - 13 * gl);
    ctx.lineTo(-50, -84 + 13 * gl);
    ctx.stroke();
    // thin crimson threat line
    ctx.strokeStyle = rgba('#ff7a5a', gl * 0.5);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-52, -84);
    ctx.lineTo(-96, -80);
    ctx.stroke();
    ctx.restore();
  }

  // staggered opening marker
  if (stag) {
    const pulse = 0.65 + 0.35 * Math.sin(now * 15);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(-4, -82, 2, -4, -82, 46);
    g.addColorStop(0, rgba(pal.accent, 0.5 * pulse + beatPulse * 0.1));
    g.addColorStop(1, rgba(pal.accent, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-54, -132, 100, 100);
    ctx.restore();
    ctx.save();
    ctx.translate(-4, -82);
    ctx.rotate(Math.PI / 4);
    const ds = 8.5 + pulse * 2;
    ctx.fillStyle = '#fff0c2';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-ds, -ds, ds * 2, ds * 2);
    ctx.strokeRect(-ds, -ds, ds * 2, ds * 2);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Ranged enemies (aerial wraith / ground archer)                     */
/* ------------------------------------------------------------------ */

export const RANGED_AERIAL_OFFSET = 260;
export const RANGED_GROUND_OFFSET = 208;

export function drawRanged(
  ctx: CanvasRenderingContext2D, def: EventDef, ev: EnemyView, now: number, pal: Palette, fft: FftBands, beatPulse: number,
): void {
  const t = def.t ?? 0;
  const dt = t - now;
  const x = HIT_X + (def.form === 'aerial' ? RANGED_AERIAL_OFFSET : RANGED_GROUND_OFFSET) + (t - now) * SPEED;
  const killed = ev.status === 'resolved' && (ev.killedAt === undefined || now >= ev.killedAt);
  const failed = ev.status === 'failed';
  let alpha = 1;
  let scale = 1;
  let fadeOut = 0;
  if (killed) {
    const age = now - (ev.killedAt ?? ev.resolvedAt);
    if (age > 0.55) return;
    const p = clamp(age / 0.55, 0, 1);
    alpha = 1 - p;
    scale = 1 + easeOutCubic(p) * 0.3;
  }
  if (failed) {
    const fireT = ev.boltAt ?? (ev.resolvedAt + 0.0);
    if (now > fireT + 0.45) {
      const p = clamp((now - fireT - 0.45) / 0.5, 0, 1);
      alpha = 1 - p;
      fadeOut = p;
      if (p >= 1) return;
      // drifts left with the world
    }
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(scale, scale);

  if (def.form === 'aerial') {
    const baseH = def.h ?? 210;
    const cy = GROUND_Y - baseH - 42 + Math.sin(now * 2.2 + t) * 7;
    const cx = x;
    // tether glow beneath wraith
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 78 + fft.mid * 16);
    g.addColorStop(0, rgba(pal.accent2, 0.32 + fft.mid * 0.1));
    g.addColorStop(1, rgba(pal.accent2, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-100, -100, 200, 200);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    const ink = '#07050c';
    const aim = smoothstep(0.75, 0.1, dt);
    // tattered spectral robe (no legs)
    const wave = Math.sin(now * 4 + t) * 6;
    ctx.beginPath();
    ctx.moveTo(-18, -26);
    ctx.bezierCurveTo(-34, 2, -26, 28, -34, 48 + wave);
    ctx.bezierCurveTo(-20, 40, -12, 52, -4, 40 - wave * 0.5);
    ctx.bezierCurveTo(4, 54, 16, 42, 22, 48 + wave);
    ctx.bezierCurveTo(20, 24, 32, 8, 22, -22);
    ctx.closePath();
    const rg = ctx.createLinearGradient(0, -26, 0, 52);
    rg.addColorStop(0, '#2c2548');
    rg.addColorStop(0.6, '#1a1630');
    rg.addColorStop(1, rgba('#151226', 0.25));
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // shoulders / arms: holding a crescent bow-glaive
    strokeLimb(ctx, [[-14, -18], [-28, -4], [-34, 6]], 8, '#2c2548', ink);
    strokeLimb(ctx, [[10, -20], [22, -8], [28, 2]], 8, '#2c2548', ink);
    // crescent bow
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(-36, 2, 24, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-36, 2, 24, Math.PI * 0.58, Math.PI * 1.42);
    ctx.stroke();
    // bow string
    ctx.strokeStyle = rgba('#f2e8ff', 0.6 + aim * 0.4);
    ctx.lineWidth = 1.5;
    const pull = aim * 10;
    ctx.beginPath();
    ctx.moveTo(-36, -22);
    ctx.lineTo(-36 + 16 + pull, 2);
    ctx.lineTo(-36, 26);
    ctx.stroke();
    // nocked bolt
    if (!failed || now < (ev.boltAt ?? 0)) {
      ctx.strokeStyle = rgba(pal.ember, 0.6 + aim * 0.4);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-34 + 16 + pull, 2);
      ctx.lineTo(-62, 2);
      ctx.stroke();
    }
    // hood + pale mask
    ctx.fillStyle = '#211b38';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.bezierCurveTo(-20, -48, -4, -60, 10, -52);
    ctx.bezierCurveTo(22, -44, 20, -24, 14, -18);
    ctx.bezierCurveTo(4, -22, -6, -22, -16, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // mask
    ctx.fillStyle = '#ece4d8';
    ctx.beginPath();
    ctx.ellipse(-7, -34, 9, 11, 0.12, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // glowing eyes
    ctx.fillStyle = rgba(pal.ember, 0.95 + fft.high * 0.05);
    ctx.beginPath();
    ctx.ellipse(-11, -36, 2.8, 1.7, 0.2, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-3, -36, 2.8, 1.7, -0.1, 0, TAU);
    ctx.fill();
    ctx.restore();

    // target reticle ring while alive & dangerous
    if (!killed && !failed && dt > -0.25 && dt < 2.2) {
      const close = clamp(1 - dt / 1.5, 0, 1);
      const pulse = 0.75 + 0.25 * Math.sin(now * 9);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = rgba(pal.accent, 0.28 + close * 0.4);
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = -now * 26;
      ctx.beginPath();
      ctx.arc(0, 0, 46 - close * 8, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // countdown closing ring
      if (dt < 1.2) {
        const remain = clamp(dt / 1.2, 0, 1);
        ctx.strokeStyle = rgba(pal.accent, 0.85 * pulse);
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 54, -Math.PI / 2, -Math.PI / 2 + TAU * remain);
        ctx.stroke();
      }
      ctx.restore();
    }
    void fadeOut;
    ctx.restore();
    return;
  }

  // ---- ground archer
  const gx = x;
  shadow(ctx, gx, 24, 0.36);
  ctx.save();
  ctx.translate(gx, GROUND_Y + 2);
  const ink = '#08050c';
  const aim = smoothstep(0.75, 0.1, dt);
  const recoil = failed && ev.boltAt !== undefined && now >= ev.boltAt && now < ev.boltAt + 0.2 ? 1 - (now - ev.boltAt) / 0.2 : 0;
  // kneeling legs
  strokeLimb(ctx, [[6, -22], [26, -12], [34, -2]], 11, '#1a1426', ink);
  strokeLimb(ctx, [[-2, -22], [10, -10], [4, -2]], 11, '#271f36', ink);
  // torso leaning back
  ctx.save();
  ctx.translate(0, recoil * 3);
  poly(ctx, [[-12, -22], [-16, -56], [0, -68], [16, -58], [16, -24]], '#2c2136', ink, 2.8);
  // crimson hooded cloak behind
  const wave = Math.sin(now * 6) * 5;
  ctx.beginPath();
  ctx.moveTo(8, -60);
  ctx.bezierCurveTo(28, -62, 44, -48 + wave, 60, -30 + wave);
  ctx.bezierCurveTo(42, -32, 38, -18, 22, -14);
  ctx.closePath();
  ctx.fillStyle = '#7a1a22';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // hood
  ctx.fillStyle = '#8c1d25';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, -58);
  ctx.bezierCurveTo(-20, -80, -2, -90, 10, -82);
  ctx.bezierCurveTo(20, -74, 18, -60, 10, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // grim face
  ctx.fillStyle = '#e0d2bf';
  ctx.beginPath();
  ctx.ellipse(-8, -66, 7, 8.5, 0.15, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillRect(-13, -69, 8, 2.2);
  // bow arm extended left
  strokeLimb(ctx, [[-12, -56], [-30, -58 - aim * 3], [-46, -62]], 8, '#2c2136', ink);
  // bow
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(-42, -62, 30, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-42, -62, 30, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  // string
  const pull = 8 + aim * 14 + recoil * 14;
  ctx.strokeStyle = rgba('#fff0d0', 0.7);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-42, -92);
  ctx.lineTo(-42 + pull, -62);
  ctx.lineTo(-42, -32);
  ctx.stroke();
  // ember arrow
  if (!failed || now < (ev.boltAt ?? 0)) {
    ctx.strokeStyle = rgba(pal.ember, 0.85);
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42 + pull, -62);
    ctx.lineTo(-78, -64);
    ctx.stroke();
    ctx.fillStyle = '#fff2cf';
    ctx.save();
    ctx.translate(-80, -64);
    ctx.rotate(0.04);
    poly(ctx, [[0, 0], [10, -4], [7, 0], [10, 4]], '#fff2cf', ink, 1.4);
    ctx.restore();
  }
  ctx.restore();

  // reticle / countdown
  if (!killed && !failed && dt > -0.25 && dt < 2.2) {
    const close = clamp(1 - dt / 1.5, 0, 1);
    ctx.save();
    ctx.translate(-6, -54);
    ctx.strokeStyle = rgba(pal.accent, 0.28 + close * 0.4);
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -now * 26;
    ctx.beginPath();
    ctx.arc(0, 0, 48 - close * 8, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (dt < 1.2) {
      const remain = clamp(dt / 1.2, 0, 1);
      ctx.strokeStyle = rgba(pal.accent, 0.8);
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 56, -Math.PI / 2, -Math.PI / 2 + TAU * remain);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Flights, bolts, effects                                            */
/* ------------------------------------------------------------------ */

export interface FlightView {
  at: number;
  arrive: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  kind: 'kill' | 'miss';
}

export function drawFlights(ctx: CanvasRenderingContext2D, flights: FlightView[], now: number, pal: Palette): void {
  for (const f of flights) {
    const age = now - f.at;
    if (age < 0 || now > f.arrive + 0.05) continue;
    const p = clamp((now - f.at) / Math.max(0.02, f.arrive - f.at), 0, 1);
    const cx = (f.fromX + f.toX) / 2;
    const cy = Math.min(f.fromY, f.toY) - 36;
    const x = (1 - p) * (1 - p) * f.fromX + 2 * (1 - p) * p * cx + p * p * f.toX;
    const y = (1 - p) * (1 - p) * f.fromY + 2 * (1 - p) * p * cy + p * p * f.toY;
    // trail
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 4; k++) {
      const pk = clamp(p - k * 0.07, 0, 1);
      const tx = (1 - pk) * (1 - pk) * f.fromX + 2 * (1 - pk) * pk * cx + pk * pk * f.toX;
      const ty = (1 - pk) * (1 - pk) * f.fromY + 2 * (1 - pk) * pk * cy + pk * pk * f.toY;
      ctx.strokeStyle = rgba('#fff2cf', 0.5 - k * 0.1);
      ctx.lineWidth = 4 - k * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
    const ang = Math.atan2(f.toY - cy, f.toX - cx);
    drawDagger(ctx, x, y, ang + (now - f.at) * 18, 0.95, pal);
  }
}

export function drawBolt(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, now: number, boltAt: number, dur: number, pal: Palette): void {
  const p = (now - boltAt) / dur;
  if (p < 0 || p > 1.05) return;
  const pc = clamp(p, 0, 1);
  const toX = HIT_X + 4;
  const toY = GROUND_Y - 64;
  const cx = (fromX + toX) / 2;
  const cy = Math.min(fromY, toY) - 22;
  const x = (1 - pc) * (1 - pc) * fromX + 2 * (1 - pc) * pc * cx + pc * pc * toX;
  const y = (1 - pc) * (1 - pc) * fromY + 2 * (1 - pc) * pc * cy + pc * pc * toY;
  const ang = Math.atan2(toY - cy, toX - cx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, 26);
  g.addColorStop(0, rgba('#fff0c8', 0.9));
  g.addColorStop(0.4, rgba(pal.ember, 0.6));
  g.addColorStop(1, rgba(pal.accent2, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 28, y - 28, 56, 56);
  ctx.strokeStyle = rgba(pal.ember, 0.75);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - Math.cos(ang) * 46, y - Math.sin(ang) * 46);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  poly(ctx, [[14, 0], [2, -5], [-8, 0], [2, 5]], '#fff2cf', pal.ink, 1.6);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Effects                                                            */
/* ------------------------------------------------------------------ */

export interface FxItem {
  type: 'slash' | 'spark' | 'shards' | 'ink' | 'ringBurst' | 'shock' | 'popup' | 'dust' | 'finalMarker' | 'parryStar';
  at: number;
  x: number;
  y: number;
  seed?: number;
  color?: string;
  dir?: number;
  variant?: number;
  text?: string;
  r0?: number;
  r1?: number;
  count?: number;
  size?: number;
  heavy?: boolean;
}

export function drawEffects(ctx: CanvasRenderingContext2D, fx: FxItem[], now: number, pal: Palette, fft: FftBands): void {
  for (const e of fx) {
    const age = now - e.at;
    if (age < 0) continue;
    const seed = e.seed ?? 1;
    if (e.type === 'slash') {
      const life = e.heavy ? 0.36 : 0.27;
      if (age > life) continue;
      const p = clamp(age / (life * 0.8), 0, 1);
      const dir = e.dir ?? 1;
      const variant = e.variant ?? 0;
      const R = (e.heavy ? 108 : 92) + (e.size ?? 0);
      const a0 = dir > 0 ? -2.25 : 0.78;
      const a1 = dir > 0 ? 0.72 : -2.0;
      const head = lerp(a0, a1, easeOutCubic(p));
      const tail = lerp(a0, a1, easeOutCubic(Math.max(0, p - 0.42)));
      const fade = 1 - p * 0.75;
      ctx.save();
      ctx.translate(e.x, e.y);
      if (variant === 1) ctx.scale(0.94, 0.88);
      if (variant === 2) ctx.rotate(-0.18);
      // outer crimson smear
      ctx.globalCompositeOperation = 'lighter';
      const drawArc = (r: number, w: number, color: string, alpha: number) => {
        ctx.strokeStyle = rgba(color, alpha);
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r, Math.min(tail, head), Math.max(tail, head) + (Math.abs(head - tail) < 0.01 ? 0.01 : 0), dir < 0);
        ctx.stroke();
      };
      drawArc(R, 22 + (e.heavy ? 12 : 0), pal.accent2, 0.32 * fade);
      drawArc(R, 13, pal.ember, 0.55 * fade);
      drawArc(R, 7, '#ffe8b8', 0.85 * fade);
      // inner speed lines
      for (let k = 0; k < 3; k++) {
        const rr = R - 14 - k * 13;
        const s0 = lerp(a0, a1, easeOutCubic(Math.max(0, p - 0.5 - k * 0.06)));
        const s1 = lerp(a0, a1, easeOutCubic(Math.max(0, p - 0.2 - k * 0.06)));
        drawArc(rr, 2.4, '#fff6dc', 0.55 * fade);
        void s0;
        void s1;
      }
      // bright head spark
      const hx = Math.cos(head) * R;
      const hy = Math.sin(head) * R;
      ctx.fillStyle = rgba('#fff8e6', 0.9 * fade);
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5 * fade + 1, 0, TAU);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (e.type === 'parryStar') {
      if (age > 0.3) continue;
      const p = clamp(age / 0.3, 0, 1);
      const s = easeOutCubic(Math.min(1, p * 2.4));
      const fade = 1 - p;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 70 * s + 10);
      g.addColorStop(0, rgba('#fffdf4', 0.95 * fade));
      g.addColorStop(0.35, rgba('#ffe2a0', 0.6 * fade));
      g.addColorStop(1, rgba(pal.ember, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-90, -90, 180, 180);
      // four-point star flare
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2) + 0.4;
        const len = (k % 2 === 0 ? 64 : 44) * s;
        ctx.strokeStyle = rgba('#fffbe9', 0.9 * fade);
        ctx.lineWidth = 4 * fade + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    if (e.type === 'spark') {
      if (age > 0.55) continue;
      const n = e.count ?? 14;
      const speed = (e.size ?? 1) * 230;
      const fade = 1 - age / 0.55;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = hash(seed * 3.1 + i * 1.7) * TAU;
        const sp = speed * (0.45 + hash(seed + i * 2.3) * 0.85);
        const vx = Math.cos(a) * sp;
        const vy = Math.sin(a) * sp - 40;
        const x = e.x + vx * age;
        const y = e.y + vy * age + 300 * age * age;
        const tail = 0.045;
        ctx.strokeStyle = rgba(i % 3 === 0 ? '#fff6dc' : (e.color ?? pal.ember), clamp(fade * (0.6 + hash(i + seed) * 0.4), 0, 1));
        ctx.lineWidth = 2.6 * fade + 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - vx * tail, y - (vy + 600 * age) * tail);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    if (e.type === 'shards') {
      if (age > 0.8) continue;
      const n = e.count ?? 12;
      const fade = 1 - age / 0.8;
      ctx.save();
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * 0.95 + hash(seed * 2.7 + i) * Math.PI * 1.1;
        const sp = 160 + hash(seed + i * 4.1) * 260;
        const x = e.x + Math.cos(a) * sp * age;
        const y = e.y + Math.sin(a) * sp * age + 520 * age * age;
        const rot = hash(i + seed) * 6 + age * (4 + hash(i) * 9);
        const s = (e.size ?? 1) * (5 + hash(seed * 1.3 + i) * 8);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.globalAlpha = clamp(fade * 1.3, 0, 1);
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.6);
        ctx.lineTo(s * 0.8, -s * 0.3);
        ctx.lineTo(s * 0.3, s * 0.8);
        ctx.lineTo(-s * 0.6, s * 0.4);
        ctx.closePath();
        ctx.fillStyle = i % 3 === 0 ? (e.color ?? pal.accent) : i % 3 === 1 ? '#c9d3e0' : '#6c7488';
        ctx.fill();
        ctx.strokeStyle = '#0a0710';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      continue;
    }
    if (e.type === 'ink') {
      const life = e.size ?? 0.5;
      if (age > life) continue;
      const p = age / life;
      const fade = 1 - p * p;
      const rad = (e.count ?? 1) * (14 + easeOutCubic(clamp(p * 2.4, 0, 1)) * 46);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      for (let k = 0; k < 7; k++) {
        const a = hash(seed * 4.3 + k * 1.9) * TAU;
        const d = rad * (0.3 + hash(seed + k * 3.7) * 0.7);
        const rr = (e.r0 ?? 8) * (0.5 + hash(k + seed) * 0.9) * (1 - p * 0.3);
        ctx.fillStyle = rgba(e.color ?? '#120c18', fade * 0.55);
        ctx.beginPath();
        ctx.ellipse(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.8, rr * 1.5, rr, a, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    if (e.type === 'ringBurst') {
      if (age > 0.42) continue;
      const p = clamp(age / 0.42, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(e.color ?? pal.accent, fade * 0.9);
      ctx.lineWidth = 4 * fade + 1;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + easeOutCubic(p) * 46, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = hash(seed * 2.1 + i) * TAU;
        const d = 10 + easeOutCubic(p) * (34 + hash(seed + i) * 30);
        ctx.fillStyle = rgba(i % 2 === 0 ? '#fff3cf' : pal.accent, fade);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 3 * fade + 0.8, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    if (e.type === 'shock') {
      const life = e.size ?? 0.36;
      if (age > life) continue;
      const p = clamp(age / life, 0, 1);
      const r = lerp(e.r0 ?? 16, e.r1 ?? 96, easeOutCubic(p));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(e.color ?? '#fff0c8', (1 - p) * 0.85);
      ctx.lineWidth = 8 * (1 - p) + 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, TAU);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    if (e.type === 'popup') {
      const life = e.size ?? 0.75;
      if (age > life) continue;
      const p = clamp(age / life, 0, 1);
      const fade = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      const pop = 1 + (1 - easeOutCubic(Math.min(1, age / 0.14))) * 0.4;
      ctx.save();
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.translate(e.x, e.y - easeOutCubic(p) * 44);
      ctx.scale(pop, pop);
      outlinedText(ctx, e.text ?? '', 0, 0, `700 ${e.count ?? 22}px "Barlow Condensed", sans-serif`, e.color ?? pal.accent, '#0a060e', 5);
      ctx.restore();
      continue;
    }
    if (e.type === 'dust') {
      if (age > 0.42) continue;
      const p = age / 0.42;
      const dir = e.dir ?? -1;
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const d = (10 + i * 9) * easeOutCubic(p) + hash(seed + i) * 8;
        const yy = e.y - 4 - p * (10 + hash(seed * 2 + i) * 18);
        ctx.fillStyle = rgba(e.color ?? pal.haze, (1 - p) * 0.4);
        ctx.beginPath();
        ctx.arc(e.x + dir * d, yy, 5 + p * 9 + i * 1.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
  }
  void fft;
}
