import type { FftBands } from './audio';
import { GROUND_Y, H, HIT_X, SPEED, W } from './config';

/* ------------------------------------------------------------------ */
/*  Colour helpers                                                     */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function mixHex(a: string, b: string, f: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, f: number): number {
  return a + (b - a) * f;
}

export function easeOutCubic(p: number): number {
  const q = 1 - clamp(p, 0, 1);
  return 1 - q * q * q;
}

export function smoothstep(a: number, b: number, v: number): number {
  const p = clamp((v - a) / (b - a), 0, 1);
  return p * p * (3 - 2 * p);
}

/** Deterministic pseudo-random from an integer seed. */
export function hash(seed: number): number {
  let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function hash2(a: number, b: number): number {
  return hash(a * 12.9898 + b * 78.233);
}

/* ------------------------------------------------------------------ */
/*  Palettes                                                           */
/* ------------------------------------------------------------------ */

export interface Palette {
  id: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sun: string;
  sunGlow: string;
  cloudDark: string;
  cloudMid: string;
  cloudLight: string;
  far: string;
  mid: string;
  near: string;
  groundTop: string;
  groundBot: string;
  groundEdge: string;
  groundDetail: string;
  accent: string;
  accent2: string;
  ember: string;
  haze: string;
  ink: string;
  motif: string;
  weather: string;
}

const P = (
  id: string,
  motif: string,
  weather: string,
  c: Omit<Palette, 'id' | 'motif' | 'weather'>,
): Palette => ({ id, motif, weather, ...c });

export const PALETTES: Record<string, Palette> = {
  dawn: P('dawn', 'meadow', 'motes', {
    skyTop: '#12122a', skyMid: '#3a2c55', skyHorizon: '#d6764a', sun: '#ffd28a', sunGlow: '#ff9a4d',
    cloudDark: '#1d1a33', cloudMid: '#4b3559', cloudLight: '#e08a5a', far: '#4a3a63', mid: '#2a2445',
    near: '#141327', groundTop: '#241c33', groundBot: '#0d0b16', groundEdge: '#ffb066', groundDetail: '#3a2c4a',
    accent: '#f2b35c', accent2: '#b8443a', ember: '#ffb057', haze: '#e58a5c', ink: '#0b0912',
  }),
  dawnstorm: P('dawnstorm', 'banners', 'embers', {
    skyTop: '#101226', skyMid: '#2c2a4d', skyHorizon: '#a8524a', sun: '#ffc07a', sunGlow: '#ff7e4a',
    cloudDark: '#15152c', cloudMid: '#3c3558', cloudLight: '#b85c50', far: '#3b3358', mid: '#221f3f',
    near: '#100f22', groundTop: '#1f1a30', groundBot: '#0b0914', groundEdge: '#ff9a5e', groundDetail: '#332845',
    accent: '#f0a552', accent2: '#a83a36', ember: '#ff8a48', haze: '#c96a58', ink: '#0a0811',
  }),
  burning: P('burning', 'ruins', 'embers', {
    skyTop: '#170d1e', skyMid: '#43172b', skyHorizon: '#e0562a', sun: '#ffb35a', sunGlow: '#ff6a2a',
    cloudDark: '#1a0f1c', cloudMid: '#4c1d2a', cloudLight: '#d4522c', far: '#3e1928', mid: '#26101e',
    near: '#120914', groundTop: '#2a131c', groundBot: '#0e070d', groundEdge: '#ff8a3c', groundDetail: '#44202a',
    accent: '#ff9b45', accent2: '#c22f2c', ember: '#ff7428', haze: '#e2582c', ink: '#0a050b',
  }),
  crimson: P('crimson', 'keep', 'embers', {
    skyTop: '#170b1c', skyMid: '#4a1326', skyHorizon: '#d2482e', sun: '#ffcf8a', sunGlow: '#ff6a3a',
    cloudDark: '#1c0c18', cloudMid: '#56182a', cloudLight: '#d85033', far: '#4b1828', mid: '#2c0f1f',
    near: '#140813', groundTop: '#291019', groundBot: '#0d060b', groundEdge: '#ff9a58', groundDetail: '#4a1f2a',
    accent: '#f5c16a', accent2: '#c22a2e', ember: '#ff7a35', haze: '#d24c2f', ink: '#0b050a',
  }),
  amber: P('amber', 'dojo', 'motes', {
    skyTop: '#161226', skyMid: '#3d2638', skyHorizon: '#c97a3c', sun: '#ffd28a', sunGlow: '#ff9c4a',
    cloudDark: '#1d1526', cloudMid: '#4d3038', cloudLight: '#d08a4e', far: '#4b3340', mid: '#2e2030',
    near: '#150f1c', groundTop: '#2b1d26', groundBot: '#100a10', groundEdge: '#ffb469', groundDetail: '#4a3034',
    accent: '#ffc06a', accent2: '#b64a2e', ember: '#ffac55', haze: '#d99155', ink: '#0c070b',
  }),
  bloodmoon: P('bloodmoon', 'ramparts', 'embers', {
    skyTop: '#100a1c', skyMid: '#2f1026', skyHorizon: '#7e1a26', sun: '#ff6a4a', sunGlow: '#d92b2b',
    cloudDark: '#120b1a', cloudMid: '#3a1528', cloudLight: '#8a2630', far: '#381527', mid: '#210d1e',
    near: '#0f0713', groundTop: '#1e0d18', groundBot: '#09050c', groundEdge: '#ff7a58', groundDetail: '#3c1a28',
    accent: '#ffb86a', accent2: '#c2202c', ember: '#ff5a3a', haze: '#8c2633', ink: '#08040a',
  }),
  violetstorm: P('violetstorm', 'mirrors', 'rain', {
    skyTop: '#0f0d24', skyMid: '#251a44', skyHorizon: '#5c3a74', sun: '#d8c8ff', sunGlow: '#8a6ad8',
    cloudDark: '#12102a', cloudMid: '#2e2352', cloudLight: '#7a5a9c', far: '#322a5a', mid: '#1f183e',
    near: '#0f0b22', groundTop: '#1c1634', groundBot: '#090713', groundEdge: '#b8a0f0', groundDetail: '#332a56',
    accent: '#e6d4ff', accent2: '#c24a5a', ember: '#c8a8ff', haze: '#6a4a9a', ink: '#070611',
  }),
  storm: P('storm', 'crags', 'rain', {
    skyTop: '#0c1122', skyMid: '#1c2a48', skyHorizon: '#3e5878', sun: '#dfe8f5', sunGlow: '#9ab8e0',
    cloudDark: '#0d1326', cloudMid: '#223252', cloudLight: '#5a7096', far: '#27364f', mid: '#172238',
    near: '#0c1120', groundTop: '#141b2c', groundBot: '#070a12', groundEdge: '#bcd0e8', groundDetail: '#2a3852',
    accent: '#f2b35c', accent2: '#c8402e', ember: '#ffd58a', haze: '#4a6488', ink: '#06080f',
  }),
  stormfire: P('stormfire', 'spires', 'storm', {
    skyTop: '#120c22', skyMid: '#331a3c', skyHorizon: '#c4542e', sun: '#ffd28a', sunGlow: '#ff7e3a',
    cloudDark: '#150d22', cloudMid: '#401f3c', cloudLight: '#c85c3a', far: '#3f2444', mid: '#25152f',
    near: '#100a1a', groundTop: '#211526', groundBot: '#0a0610', groundEdge: '#ffae66', groundDetail: '#3f2a40',
    accent: '#ffc670', accent2: '#d23c2c', ember: '#ff8a40', haze: '#c45a3c', ink: '#08050d',
  }),
  ashenmoon: P('ashenmoon', 'garden', 'ash', {
    skyTop: '#0e1220', skyMid: '#1d2740', skyHorizon: '#5a6a84', sun: '#eef2f8', sunGlow: '#a8b8d0',
    cloudDark: '#101524', cloudMid: '#28344e', cloudLight: '#6c7c96', far: '#2e3a52', mid: '#1c2438',
    near: '#0d1120', groundTop: '#1a2030', groundBot: '#080a12', groundEdge: '#c8d2e0', groundDetail: '#2e3a50',
    accent: '#e8c890', accent2: '#a8443a', ember: '#e8eef8', haze: '#5c6c88', ink: '#06080e',
  }),
  inferno: P('inferno', 'citadel', 'embers', {
    skyTop: '#130810', skyMid: '#3c0f18', skyHorizon: '#e05a26', sun: '#ffd070', sunGlow: '#ff5a22',
    cloudDark: '#16080e', cloudMid: '#48121c', cloudLight: '#e05a2a', far: '#421422', mid: '#260b16',
    near: '#11060c', groundTop: '#28101a', groundBot: '#0c0509', groundEdge: '#ffa04a', groundDetail: '#4a1c26',
    accent: '#ffd27a', accent2: '#e02a26', ember: '#ff6a2a', haze: '#e85a2a', ink: '#090407',
  }),
  goldendawn: P('goldendawn', 'legend', 'petals', {
    skyTop: '#181430', skyMid: '#4a2c52', skyHorizon: '#f0a04a', sun: '#fff0c0', sunGlow: '#ffb45a',
    cloudDark: '#201634', cloudMid: '#5a3658', cloudLight: '#f0a45a', far: '#5a3c60', mid: '#35244a',
    near: '#1a1228', groundTop: '#2e2034', groundBot: '#100a14', groundEdge: '#ffd08a', groundDetail: '#553a4e',
    accent: '#ffe0a0', accent2: '#c2503a', ember: '#ffc070', haze: '#f0a45a', ink: '#0c0810',
  }),
};

const PALETTE_KEYS: (keyof Palette)[] = [
  'skyTop', 'skyMid', 'skyHorizon', 'sun', 'sunGlow', 'cloudDark', 'cloudMid', 'cloudLight', 'far', 'mid', 'near',
  'groundTop', 'groundBot', 'groundEdge', 'groundDetail', 'accent', 'accent2', 'ember', 'haze', 'ink',
];

export function lerpPalette(a: Palette, b: Palette, f: number): Palette {
  if (f <= 0) return a;
  if (f >= 1) return b;
  const out = { ...b } as Palette;
  for (const k of PALETTE_KEYS) {
    (out as unknown as Record<string, string>)[k as string] = mixHex(a[k] as string, b[k] as string, f);
  }
  return out;
}

export function paletteForSection(paletteId: string): Palette {
  return PALETTES[paletteId] ?? PALETTES.dawn;
}

/* ------------------------------------------------------------------ */
/*  Scene environment                                                  */
/* ------------------------------------------------------------------ */

export interface SceneEnv {
  ctx: CanvasRenderingContext2D;
  t: number; // song time / attract clock
  pal: Palette;
  fft: FftBands;
  beatPulse: number;
  speed: number;
  stormFlash: number; // 0..1 lightning overlay
  sectionTitle?: string;
  paletteId?: string;
}

interface CelestialSpec {
  x: number;
  y: number;
  r: number;
  style: 'sun' | 'moon' | 'blood' | 'veiled' | 'rift';
}

const CELESTIAL: Record<string, CelestialSpec> = {
  dawn: { x: 880, y: 462, r: 106, style: 'sun' },
  dawnstorm: { x: 950, y: 292, r: 86, style: 'veiled' },
  burning: { x: 900, y: 424, r: 92, style: 'sun' },
  crimson: { x: 1002, y: 244, r: 84, style: 'moon' },
  amber: { x: 1004, y: 236, r: 74, style: 'moon' },
  bloodmoon: { x: 902, y: 252, r: 148, style: 'blood' },
  violetstorm: { x: 648, y: 226, r: 110, style: 'moon' },
  storm: { x: 884, y: 264, r: 82, style: 'veiled' },
  stormfire: { x: 900, y: 330, r: 96, style: 'sun' },
  ashenmoon: { x: 930, y: 220, r: 118, style: 'moon' },
  inferno: { x: 904, y: 336, r: 120, style: 'rift' },
  goldendawn: { x: 880, y: 470, r: 148, style: 'sun' },
};

function wrapX(x: number, span: number): number {
  return ((x % span) + span) % span;
}

/* ------------------------------------------------------------------ */
/*  Sky: stars, celestial body, clouds                                 */
/* ------------------------------------------------------------------ */

function drawStars(env: SceneEnv): void {
  const { ctx, pal, t, fft } = env;
  ctx.save();
  for (let i = 0; i < 84; i++) {
    const x = hash(i * 3.1) * W;
    const y = hash(i * 7.7 + 2) * 420 + 8;
    const hf = 1 - y / 520;
    const tw = 0.55 + 0.45 * Math.sin(t * (0.8 + hash(i) * 1.9) + i * 2.1);
    const a = (0.16 + 0.42 * tw) * hf + fft.high * 0.28 * hf;
    const r = 0.8 + hash(i * 5.3) * 1.5;
    ctx.globalAlpha = clamp(a, 0, 0.9);
    ctx.fillStyle = i % 5 === 0 ? pal.accent : '#f6ead6';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (i % 11 === 0) {
      // tiny four-point glint
      ctx.globalAlpha = clamp(a * 0.8, 0, 0.7);
      ctx.fillRect(x - 4, y - 0.5, 8, 1);
      ctx.fillRect(x - 0.5, y - 4, 1, 8);
    }
  }
  ctx.restore();
}

function drawCelestial(env: SceneEnv): void {
  const { ctx, pal, t, fft, beatPulse, pal: _p } = env;
  const spec = CELESTIAL[env.pal.id] ?? CELESTIAL.dawn;
  const { x, y, r, style } = spec;
  const pulse = 1 + fft.bass * 0.08 + beatPulse * 0.035;

  ctx.save();
  // outer atmospheric halo
  const haloR = r * (2.25 + fft.bass * 0.55 + beatPulse * 0.22);
  const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, haloR);
  halo.addColorStop(0, rgba(pal.sunGlow, 0.42 + fft.bass * 0.16));
  halo.addColorStop(0.45, rgba(pal.sunGlow, 0.16 + fft.mid * 0.06));
  halo.addColorStop(1, rgba(pal.sunGlow, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2);

  if (style === 'rift') {
    // the sky tearing open: a vertical burning lens with a white-hot core
    const rh = r * 1.62;
    const rw = r * 0.52 + fft.high * 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, r * 2.25);
    glow.addColorStop(0, rgba('#ffd98a', 0.8 + fft.bass * 0.12));
    glow.addColorStop(0.35, rgba(pal.sunGlow, 0.42));
    glow.addColorStop(1, rgba(pal.sunGlow, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-r * 2.3, -r * 2.3, r * 4.6, r * 4.6);
    ctx.globalCompositeOperation = 'source-over';
    const lens = (hw: number, hh: number, phase: number) => {
      ctx.beginPath();
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const yv = -hh + u * hh * 2;
        const shape = Math.pow(Math.max(0, 1 - Math.pow((yv / hh), 2)), 0.72);
        const wig = 1 + 0.16 * Math.sin(u * 9 + t * 2.6 + phase) + 0.09 * Math.sin(u * 17 - t * 3.1 + phase);
        ctx.lineTo(hw * shape * wig, yv);
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const yv = -hh + u * hh * 2;
        const shape = Math.pow(Math.max(0, 1 - Math.pow((yv / hh), 2)), 0.72);
        const wig = 1 + 0.16 * Math.sin(u * 10 + 2.1 + t * 2.9 + phase) + 0.09 * Math.sin(u * 15 + 1.2 - t * 3.4);
        ctx.lineTo(-hw * shape * wig, yv);
      }
      ctx.closePath();
    };
    // charred outer tear
    lens(rw * 1.18, rh * 1.03, 0.4);
    ctx.fillStyle = rgba('#24090b', 0.9);
    ctx.fill();
    ctx.strokeStyle = rgba('#120507', 0.85);
    ctx.lineWidth = 5;
    ctx.stroke();
    // burning body
    lens(rw, rh, 0);
    const rg = ctx.createLinearGradient(0, -rh, 0, rh);
    rg.addColorStop(0, '#ffe2a4');
    rg.addColorStop(0.3, pal.sunGlow);
    rg.addColorStop(0.55, '#ffb347');
    rg.addColorStop(0.85, '#e0472a');
    rg.addColorStop(1, '#ffd27a');
    ctx.fillStyle = rg;
    ctx.fill();
    // white-hot core
    lens(rw * 0.48, rh * 0.82, 1.1);
    const cg = ctx.createLinearGradient(0, -rh, 0, rh);
    cg.addColorStop(0, '#fffaf0');
    cg.addColorStop(0.5, '#fff0c4');
    cg.addColorStop(1, '#ffd88a');
    ctx.fillStyle = cg;
    ctx.fill();
    // flares radiating from the tear
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const fy = -rh * 0.55 + i * rh * 0.36;
      const fl = rw * (1.5 + 0.4 * Math.sin(t * 3 + i * 1.7)) + fft.mid * 18;
      const fg = ctx.createLinearGradient(-fl, 0, fl, 0);
      fg.addColorStop(0, rgba(pal.sunGlow, 0));
      fg.addColorStop(0.5, rgba('#ffe6ae', 0.55));
      fg.addColorStop(1, rgba(pal.sunGlow, 0));
      ctx.fillStyle = fg;
      ctx.fillRect(-fl, fy - 3, fl * 2, 6);
    }
    ctx.restore();
    // dark sun disc behind the tear
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = rgba(mixHex(pal.sun, pal.accent2, 0.45), 0.9);
    ctx.beginPath();
    ctx.arc(x, y + 26, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(pal.ink, 0.4);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (style === 'blood') {
    // halo ring / eclipse ring
    ctx.strokeStyle = rgba(pal.accent, 0.22 + fft.high * 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * (1.2 + beatPulse * 0.03), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (style === 'sun') {
    // long rays
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    const rayA = (0.1 + fft.mid * 0.12) * (0.7 + beatPulse * 0.3);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * 0.98 + (i / 11) * Math.PI * 0.96 + Math.sin(t * 0.2 + i) * 0.015;
      const len = r * (2.4 + (i % 3) * 0.6 + fft.bass * 0.5);
      const wdt = 0.035 + (i % 2) * 0.02;
      const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      g.addColorStop(0, rgba(pal.sun, rayA * 1.4));
      g.addColorStop(1, rgba(pal.sun, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - wdt) * r * 0.9, Math.sin(a - wdt) * r * 0.9);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + wdt) * r * 0.9, Math.sin(a + wdt) * r * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // disc
  const R = r * pulse;
  const disc = ctx.createRadialGradient(x - R * 0.28, y - R * 0.3, R * 0.1, x, y, R);
  if (style === 'blood') {
    disc.addColorStop(0, mixHex(pal.sun, '#ffd0a0', 0.25));
    disc.addColorStop(0.62, pal.sun);
    disc.addColorStop(1, mixHex(pal.sun, pal.accent2, 0.55));
  } else if (style === 'moon' || style === 'veiled') {
    disc.addColorStop(0, '#fffaf0');
    disc.addColorStop(0.6, pal.sun);
    disc.addColorStop(1, mixHex(pal.sun, pal.sunGlow, 0.6));
  } else {
    disc.addColorStop(0, mixHex(pal.sun, '#fff6dc', 0.65));
    disc.addColorStop(0.6, pal.sun);
    disc.addColorStop(1, mixHex(pal.sun, pal.sunGlow, 0.65));
  }
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fill();

  // ink outline & interior texture
  ctx.strokeStyle = rgba(pal.ink, 0.35);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (style === 'moon' || style === 'blood' || style === 'veiled') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.clip();
    // soft crater washes with thin rim strokes (subtle, like ink on parchment)
    const n = style === 'blood' ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const cx = x + (hash(i * 4.3 + 1) - 0.5) * R * 1.2;
      const cy = y + (hash(i * 9.1 + 3) - 0.5) * R * 1.2;
      const cr = R * (0.1 + hash(i * 2.7) * 0.2);
      const rot = (hash(i * 1.9) - 0.5) * 1.2;
      ctx.fillStyle = rgba(style === 'blood' ? '#5e1114' : pal.accent2, 0.13 + hash(i) * 0.08);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cr, cr * 0.7, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(style === 'blood' ? '#ffb08a' : '#ffffff', 0.2);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cr, cr * 0.7, rot, Math.PI * 0.95, Math.PI * 1.85);
      ctx.stroke();
    }
    // diagonal ink wash shadow
    const sh = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
    sh.addColorStop(0, rgba(pal.ink, 0));
    sh.addColorStop(0.64, rgba(pal.ink, 0.04));
    sh.addColorStop(1, rgba(pal.ink, 0.24));
    ctx.fillStyle = sh;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
    // inner limb glow (reacts to FFT bass)
    const limb = ctx.createRadialGradient(x, y, R * 0.4, x, y, R * 1.02);
    limb.addColorStop(0, rgba(pal.sunGlow, 0));
    limb.addColorStop(0.8, rgba(pal.sunGlow, 0.12 + fft.bass * 0.12));
    limb.addColorStop(1, rgba(pal.sunGlow, 0.42 + fft.bass * 0.18));
    ctx.fillStyle = limb;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // veil clouds for sun / veiled
  if (style === 'sun') {
    ctx.fillStyle = rgba(pal.cloudDark, 0.78);
    ctx.beginPath();
    ctx.ellipse(x - R * 0.35, y + R * 0.42, R * 1.15, R * 0.11, -0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + R * 0.5, y + R * 0.2, R * 0.72, R * 0.075, 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  if (style === 'blood') {
    // dark wisps across the blood moon
    const off = ((t * 8) % (R * 4 + 300)) - R * 2 - 150;
    for (let k = 0; k < 3; k++) {
      const cw = R * (1.3 + k * 0.2);
      const cx = x - R * 1.6 + wrapX(off + k * 140, R * 3.4 + 320);
      ctx.fillStyle = rgba(pal.cloudDark, 0.6 - k * 0.1);
      ctx.beginPath();
      ctx.ellipse(cx, y + R * (0.2 - k * 0.32), cw, R * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (style === 'veiled') {
    ctx.fillStyle = rgba(pal.cloudMid, 0.85);
    ctx.beginPath();
    ctx.ellipse(x - R * 0.2, y + R * 0.12, R * 1.05, R * 0.28, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + R * 0.35, y - R * 0.25, R * 0.72, R * 0.2, 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

interface CloudSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
  speed: number;
  seed: number;
}

const CLOUDS: CloudSpec[] = [
  { x: 120, y: 182, w: 330, h: 58, layer: 0, speed: 5, seed: 1 },
  { x: 520, y: 132, w: 280, h: 46, layer: 0, speed: 3.2, seed: 2 },
  { x: 900, y: 196, w: 380, h: 64, layer: 0, speed: 6, seed: 3 },
  { x: 1190, y: 118, w: 250, h: 42, layer: 0, speed: 4, seed: 4 },
  { x: 260, y: 330, w: 420, h: 74, layer: 1, speed: 12, seed: 5 },
  { x: 690, y: 392, w: 360, h: 58, layer: 1, speed: 10, seed: 6 },
  { x: 1100, y: 344, w: 440, h: 70, layer: 1, speed: 15, seed: 7 },
  { x: 20, y: 430, w: 300, h: 44, layer: 1, speed: 8, seed: 8 },
];

function cloudBank(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  const bumps = 4;
  for (let i = 0; i < bumps; i++) {
    const u0 = -0.5 + i / bumps;
    const u1 = -0.5 + (i + 1) / bumps;
    const bumpH = h * (0.55 + hash(seed * 3.3 + i) * 0.75) * (1 - Math.abs(u0 + 0.5 + 0.5 / bumps) * 0.6);
    ctx.bezierCurveTo(
      x + w * (u0 + 0.03), y - bumpH * 1.15,
      x + w * (u0 + 0.12), y - bumpH * 1.2,
      x + w * (u0 + 0.16), y - bumpH * 0.66,
    );
    ctx.bezierCurveTo(
      x + w * (u0 + 0.19), y - bumpH * 1.1,
      x + w * (u1 - 0.04), y - bumpH * 1.05,
      x + w * u1, y,
    );
  }
  ctx.closePath();
}

function drawClouds(env: SceneEnv, layer: number): void {
  const { ctx, pal, t, fft } = env;
  const span = W + 520;
  ctx.save();
  for (const c of CLOUDS) {
    if (c.layer !== layer) continue;
    const x = wrapX(c.x - t * c.speed * 6, span) - 260;
    const y = c.y;
    const dark = layer === 0 ? pal.cloudDark : pal.cloudMid;
    const light = layer === 0 ? pal.cloudMid : pal.cloudLight;
    // under-shadow body
    cloudBank(ctx, x, y + 6, c.w, c.h, c.seed);
    ctx.fillStyle = rgba(pal.cloudDark, layer === 0 ? 0.85 : 0.92);
    ctx.fill();
    // lit main body
    cloudBank(ctx, x - 10, y, c.w * 0.94, c.h * 0.86, c.seed + 1);
    const g = ctx.createLinearGradient(x, y - c.h, x, y);
    g.addColorStop(0, rgba(light, 0.94));
    g.addColorStop(0.42, rgba(dark, 0.96));
    g.addColorStop(1, rgba(pal.cloudDark, 0.98));
    ctx.fillStyle = g;
    ctx.fill();
    // rim light
    ctx.strokeStyle = rgba(mixHex(pal.cloudLight, pal.sun, 0.35), 0.28 + fft.high * 0.22 + fft.mid * 0.12);
    ctx.lineWidth = 2;
    ctx.stroke();
    // ink hatching under the belly
    ctx.strokeStyle = rgba(pal.ink, 0.35);
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) {
      const yy = y - 2 + k * 4;
      ctx.beginPath();
      ctx.moveTo(x - c.w * (0.3 - k * 0.05), yy);
      ctx.quadraticCurveTo(x, yy + 5, x + c.w * (0.26 + k * 0.04), yy - 1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Silhouette helpers                                                 */
/* ------------------------------------------------------------------ */

function fillPoly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A rolling ridge line across the screen. */
function ridge(ctx: CanvasRenderingContext2D, baseY: number, amp: number, freq: number, phase: number, offset: number, fill: string, bottom = GROUND_Y + 20): void {
  ctx.beginPath();
  ctx.moveTo(-40, bottom);
  for (let x = -40; x <= W + 40; x += 24) {
    const u = (x + offset) * freq * 0.01;
    const y = baseY - Math.sin(u + phase) * amp - Math.sin(u * 2.3 + phase * 1.7) * amp * 0.35 - Math.sin(u * 4.1 + 1.3) * amp * 0.14;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 40, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A jagged rock/ridge line built from seeded peaks. */
function jaggedRidge(ctx: CanvasRenderingContext2D, baseY: number, amp: number, seed: number, offset: number, fill: string, step = 34, bottom = GROUND_Y + 20): void {
  ctx.beginPath();
  ctx.moveTo(-60, bottom);
  let x = -60;
  let i = 0;
  while (x <= W + 60) {
    const w = (x + offset) * 0.01;
    const peak = Math.pow(Math.abs(Math.sin(w * 1.9 + seed) * Math.sin(w * 0.7 + seed * 2.3)), 0.75);
    const jitter = hash2(i, seed) * 0.28;
    const y = baseY - amp * (0.32 + peak * 0.68 + jitter * 0.2);
    ctx.lineTo(x, y);
    x += step * (0.75 + hash2(i, seed + 7) * 0.55);
    i++;
  }
  ctx.lineTo(W + 60, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function tower(ctx: CanvasRenderingContext2D, x: number, baseY: number, w: number, h: number, roof: number, fill: string, flag?: string, t = 0, glow?: string): void {
  ctx.fillStyle = fill;
  // body
  ctx.fillRect(x - w / 2, baseY - h, w, h + 10);
  // crenellations or conical roof
  if (roof > 0) {
    fillPoly(ctx, [[x - w / 2 - 5, baseY - h], [x, baseY - h - roof], [x + w / 2 + 5, baseY - h]], fill);
    // flag
    if (flag) {
      const topY = baseY - h - roof;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, topY - 26);
      ctx.stroke();
      const wv = Math.sin(t * 5 + x) * 4;
      fillPoly(ctx, [[x, topY - 26], [x + 22, topY - 20 + wv], [x, topY - 12]], flag);
    }
    if (glow) {
      // lit window
      ctx.fillStyle = rgba(glow, 0.85);
      ctx.fillRect(x - w * 0.14, baseY - h * 0.62, w * 0.28, h * 0.1);
      ctx.fillRect(x - w * 0.1, baseY - h * 0.36, w * 0.2, h * 0.07);
    }
  } else {
    // crenellated top
    const n = Math.max(3, Math.round(w / 12));
    const cw = w / (n * 2 - 1);
    for (let i = 0; i < n; i++) {
      ctx.fillRect(x - w / 2 + i * cw * 2, baseY - h - 8, cw, 9);
    }
  }
}

function wall(ctx: CanvasRenderingContext2D, x0: number, x1: number, baseY: number, h: number, fill: string, crenel = 12): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x0, baseY - h, x1 - x0, h + 12);
  for (let x = x0; x < x1 - 4; x += crenel * 2) {
    ctx.fillRect(x, baseY - h - 8, crenel, 9);
  }
}

function bannerPole(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, fill: string, flag: string, t: number, seed = 0): void {
  ctx.strokeStyle = fill;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();
  // spear tip
  fillPoly(ctx, [[x, baseY - h - 12], [x + 4, baseY - h], [x - 4, baseY - h]], fill);
  // streaming pennant
  const wv = Math.sin(t * 4.2 + seed) * 7;
  ctx.beginPath();
  ctx.moveTo(x + 1, baseY - h + 4);
  ctx.quadraticCurveTo(x + 26, baseY - h + wv, x + 54, baseY - h + 14 + wv * 1.3);
  ctx.quadraticCurveTo(x + 30, baseY - h + 20 + wv * 0.5, x + 1, baseY - h + 26);
  ctx.closePath();
  ctx.fillStyle = flag;
  ctx.fill();
  ctx.strokeStyle = rgba('#1a0a0e', 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function treeBare(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number, fill: string, t: number, rim?: string): void {
  ctx.save();
  ctx.strokeStyle = fill;
  ctx.lineCap = 'round';
  // trunk
  ctx.lineWidth = 16 * s;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x - 6 * s, baseY - 60 * s, x + 10 * s, baseY - 100 * s, x - 2 * s, baseY - 150 * s);
  ctx.stroke();
  // main branches
  const branches: [number, number, number, number, number, number][] = [
    [x - 2 * s, baseY - 140 * s, x - 60 * s, baseY - 190 * s, x - 96 * s, baseY - 250 * s],
    [x, baseY - 148 * s, x + 52 * s, baseY - 196 * s, x + 102 * s, baseY - 236 * s],
    [x - 40 * s, baseY - 178 * s, x - 34 * s, baseY - 232 * s, x - 14 * s, baseY - 286 * s],
    [x + 44 * s, baseY - 188 * s, x + 36 * s, baseY - 242 * s, x + 60 * s, baseY - 292 * s],
  ];
  ctx.lineWidth = 7 * s;
  for (const [x0, y0, cx, cy, x1, y1] of branches) {
    const sway = Math.sin(t * 0.7 + x0) * 2 * s;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1 + sway, y1);
    ctx.stroke();
  }
  // twigs
  ctx.lineWidth = 2.6 * s;
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * 0.95 + (i / 15) * Math.PI * 0.9;
    const bx = x + Math.cos(a) * (62 + hash(i * 3.1) * 40) * s;
    const by = baseY - 205 * s + Math.sin(a) * (70 + hash(i * 5.7) * 32) * s;
    const sway = Math.sin(t * 0.9 + i * 1.7) * 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(a) * 16 * s, by + Math.sin(a) * 22 * s - 6 * s, bx + Math.cos(a) * 30 * s + sway, by + Math.sin(a) * 20 * s - 18 * s);
    ctx.stroke();
  }
  if (rim) {
    ctx.strokeStyle = rgba(rim, 0.32);
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 4 * s, baseY - 40 * s);
    ctx.bezierCurveTo(x - 8 * s, baseY - 80 * s, x + 4 * s, baseY - 110 * s, x - 2 * s, baseY - 150 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function treeLeafy(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number, fill: string, rim: string, t: number): void {
  ctx.save();
  // trunk
  ctx.strokeStyle = fill;
  ctx.lineCap = 'round';
  ctx.lineWidth = 15 * s;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x + 8 * s, baseY - 50 * s, x - 12 * s, baseY - 84 * s, x + 4 * s, baseY - 130 * s);
  ctx.stroke();
  // canopy puffs
  const blobs = [
    [-58, -150, 52, 40], [4, -168, 64, 46], [58, -146, 50, 38], [-24, -196, 46, 34], [34, -204, 44, 30], [-76, -190, 34, 26],
  ];
  const sway = Math.sin(t * 0.8) * 3;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < blobs.length; i++) {
      const [dx, dy, rx, ry] = blobs[i];
      const cx = x + dx * s + sway * 0.4;
      const cy = baseY + dy * s;
      if (pass === 0) {
        ctx.fillStyle = i % 3 === 0 ? mixHex(fill, '#2a2444', 0.35) : fill;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * s, ry * s, 0, 0, Math.PI * 2);
        ctx.fill();
        // ink outline for a hand-drawn silhouette edge
        ctx.strokeStyle = 'rgba(6,4,10,0.55)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        // thin warm rim-light stroke along the sun-facing upper edge
        ctx.strokeStyle = rgba(rim, 0.34 + i * 0.025);
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * s * 0.86, ry * s * 0.82, 0, Math.PI * 1.08, Math.PI * 1.72);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function pine(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, fill: string): void {
  fillPoly(ctx, [[x, baseY], [x - h * 0.03, baseY], [x - h * 0.03, baseY - h * 0.3], [x, baseY - h * 0.3]], fill);
  for (let k = 0; k < 4; k++) {
    const w = h * (0.3 - k * 0.055);
    const y0 = baseY - h * (0.22 + k * 0.2);
    fillPoly(ctx, [[x - w, y0], [x, y0 - h * 0.34], [x + w, y0]], fill);
  }
}

function brazier(ctx: CanvasRenderingContext2D, x: number, baseY: number, s: number, pal: Palette, t: number, fft: FftBands, beatPulse: number, seed = 1): void {
  ctx.save();
  // stand
  ctx.strokeStyle = pal.near;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, baseY);
  ctx.lineTo(x, baseY - 44 * s);
  ctx.lineTo(x + 10 * s, baseY);
  ctx.stroke();
  // bowl
  ctx.fillStyle = pal.near;
  ctx.beginPath();
  ctx.moveTo(x - 20 * s, baseY - 58 * s);
  ctx.quadraticCurveTo(x, baseY - 38 * s, x + 20 * s, baseY - 58 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 22 * s, baseY - 62 * s, 44 * s, 6 * s);
  // glow
  const fl = (0.8 + fft.bass * 0.35 + beatPulse * 0.12);
  const gr = 70 * s * fl;
  const g = ctx.createRadialGradient(x, baseY - 78 * s, 2, x, baseY - 78 * s, gr);
  g.addColorStop(0, rgba(pal.sunGlow, 0.5));
  g.addColorStop(0.5, rgba(pal.ember, 0.22));
  g.addColorStop(1, rgba(pal.ember, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - gr, baseY - 78 * s - gr, gr * 2, gr * 2);
  // flames (three lapping tongues)
  for (let k = 0; k < 3; k++) {
    const fx = x + (k - 1) * 9 * s;
    const hgt = (26 + k % 2 * 10) * s * fl * (0.8 + 0.2 * Math.sin(t * 11 + k * 2.1 + seed));
    const lean = Math.sin(t * 8 + k * 1.9 + seed) * 5 * s;
    ctx.beginPath();
    ctx.moveTo(fx - 8 * s, baseY - 58 * s);
    ctx.bezierCurveTo(fx - 12 * s, baseY - 58 * s - hgt * 0.5, fx + lean * 0.5, baseY - 58 * s - hgt * 0.8, fx + lean, baseY - 58 * s - hgt);
    ctx.bezierCurveTo(fx + lean * 0.2 + 5 * s, baseY - 58 * s - hgt * 0.6, fx + 10 * s, baseY - 58 * s - hgt * 0.3, fx + 8 * s, baseY - 58 * s);
    ctx.closePath();
    ctx.fillStyle = k === 1 ? mixHex(pal.accent, '#fff2c8', 0.35) : k === 0 ? pal.ember : pal.sunGlow;
    ctx.fill();
  }
  ctx.restore();
}

function smokeColumn(ctx: CanvasRenderingContext2D, x: number, baseY: number, t: number, pal: Palette, h = 220): void {
  ctx.save();
  for (let k = 0; k < 9; k++) {
    const p = k / 8;
    const yy = baseY - 30 - p * h;
    const sway = Math.sin(t * 0.5 + k * 0.9 + x) * (10 + p * 28);
    const rr = 22 + p * 46;
    ctx.fillStyle = rgba(mixHex(pal.cloudDark, pal.cloudMid, p), 0.34 * (1 - p * 0.75));
    ctx.beginPath();
    ctx.ellipse(x + sway + 20 * p, yy, rr, rr * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function bird(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, seed: number, fill: string): void {
  const flap = Math.sin(t * 7 + seed * 2.1) * 0.5;
  ctx.strokeStyle = fill;
  ctx.lineWidth = 2.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y - (4 + flap * 6) * s);
  ctx.quadraticCurveTo(x - 4 * s, y - 2 * s, x, y);
  ctx.quadraticCurveTo(x + 4 * s, y - 2 * s, x + 10 * s, y - (4 + flap * 6) * s);
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/*  Motifs                                                             */
/* ------------------------------------------------------------------ */

interface MotifDraw {
  (env: SceneEnv, layer: 'far' | 'mid' | 'near'): void;
}

const motifs: Record<string, MotifDraw> = {
  meadow(env, layer) {
    const { ctx, pal, t, fft, speed } = env;
    const farOff = wrapX(t * speed * 0.05, 4000);
    const midOff = wrapX(t * speed * 0.12, 4000);
    if (layer === 'far') {
      ridge(ctx, 520, 46, 0.9, 1.2, farOff, pal.far);
      ridge(ctx, 548, 34, 1.3, 2.8, midOff, mixHex(pal.far, pal.mid, 0.55));
      // distant village + windmill on the far ridge
      ctx.save();
      const vx = 250;
      tower(ctx, vx, 536, 22, 30, 16, pal.mid);
      tower(ctx, vx + 42, 540, 20, 24, 14, pal.mid);
      tower(ctx, vx + 86, 538, 26, 36, 20, pal.mid, undefined, t, pal.accent);
      // windmill
      const mx = 380, my = 526;
      tower(ctx, mx, my + 14, 20, 44, 12, pal.mid);
      ctx.strokeStyle = pal.mid;
      ctx.lineWidth = 3;
      const a = t * 0.65;
      for (let i = 0; i < 4; i++) {
        const an = a + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(mx, my - 36);
        ctx.lineTo(mx + Math.cos(an) * 36, my - 36 + Math.sin(an) * 36);
        ctx.stroke();
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(an) * 20, my - 36 + Math.sin(an) * 20);
        ctx.lineTo(mx + Math.cos(an) * 38, my - 36 + Math.sin(an) * 38);
        ctx.stroke();
        ctx.lineWidth = 3;
      }
      ctx.restore();
      // birds
      for (let i = 0; i < 5; i++) {
        const bx = wrapX(300 + i * 150 + t * 14, W + 200) - 100;
        const by = 200 + hash(i * 2.3) * 130 + Math.sin(t * 0.6 + i) * 14;
        bird(ctx, bx, by, 0.9, t, i, rgba(pal.near, 0.8));
      }
    } else if (layer === 'mid') {
      ridge(ctx, 576, 24, 1.7, 0.6, midOff, pal.mid);
      // lone oak
      treeLeafy(ctx, 1040, 600, 1.18, pal.near, pal.accent, t);
      // fence posts
      ctx.strokeStyle = pal.near;
      ctx.lineWidth = 4;
      for (let i = 0; i < 7; i++) {
        const fx = 520 + i * 44;
        ctx.beginPath();
        ctx.moveTo(fx, 598);
        ctx.lineTo(fx + 1, 578);
        ctx.stroke();
      }
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(512, 584);
      ctx.lineTo(800, 580);
      ctx.stroke();
    } else {
      // tall grass tufts in the near ground layer (drawn in foreground pass)
    }
  },

  banners(env, layer) {
    const { ctx, pal, t, fft } = env;
    const farOff = wrapX(t * 22, 4000);
    const midOff = wrapX(t * 48, 4000);
    if (layer === 'far') {
      ridge(ctx, 528, 40, 1.0, 2.1, farOff, pal.far);
      ridge(ctx, 556, 28, 1.5, 0.4, midOff, mixHex(pal.far, pal.mid, 0.5));
      // distant fortress
      wall(ctx, 420, 760, 536, 24, pal.mid, 8);
      tower(ctx, 450, 536, 26, 44, 22, pal.mid, pal.accent2, t);
      tower(ctx, 730, 536, 30, 58, 26, pal.mid, pal.accent2, t + 1);
      tower(ctx, 590, 536, 34, 76, 30, pal.mid, pal.accent2, t + 2, pal.accent);
      // gathering lines of spears & banners on the ridge
      for (let i = 0; i < 26; i++) {
        const x = 60 + i * 46 + (i % 3) * 10;
        if (x > 400 && x < 780) continue;
        bannerPole(ctx, x, 566 - (i % 2) * 5, 40 + (i % 4) * 9, pal.near, i % 3 === 0 ? pal.accent2 : pal.accent, t, i);
      }
    } else if (layer === 'mid') {
      ridge(ctx, 584, 20, 1.9, 1.2, midOff, pal.mid);
      // massed ranks: helmeted silhouettes with shields & spears
      for (let i = 0; i < 46; i++) {
        const x = 30 + i * 28;
        if (x > 900 && x < 1100) continue;
        const hh = 20 + hash(i * 3.3) * 8;
        const yy = 594;
        // body
        ctx.fillStyle = pal.near;
        ctx.beginPath();
        ctx.ellipse(x, yy - 14, 9, 16, 0, Math.PI, 0);
        ctx.fill();
        // helm
        ctx.fillStyle = pal.near;
        ctx.beginPath();
        ctx.arc(x, yy - 32, 7, Math.PI, 0);
        ctx.lineTo(x + 7, yy - 27);
        ctx.lineTo(x - 7, yy - 27);
        ctx.closePath();
        ctx.fill();
        // crimson shoulder sash for a hint of colour
        if (i % 3 === 0) {
          ctx.fillStyle = rgba(pal.accent2, 0.8);
          ctx.fillRect(x - 8, yy - 24, 16, 4);
        }
        // spear
        ctx.strokeStyle = pal.near;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 11, yy);
        ctx.lineTo(x + 11 + Math.sin(t * 0.5 + i) * 2, yy - 34 - hh);
        ctx.stroke();
        if (i % 9 === 0) {
          fillPoly(ctx, [[x + 11 - 5, yy - 34 - hh], [x + 11, yy - 44 - hh], [x + 11 + 5, yy - 34 - hh]], pal.accent);
        }
      }
      // great war banner
      bannerPole(ctx, 1010, 600, 170, pal.near, pal.accent2, t, 5);
      bannerPole(ctx, 1060, 600, 132, pal.near, pal.accent, t, 9);
    } else {
      // drifting sparks handled by weather
    }
  },

  ruins(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 18, 4000);
    const midOff = wrapX(t * 40, 4000);
    if (layer === 'far') {
      ridge(ctx, 540, 30, 1.1, 0.2, farOff, pal.far);
      ridge(ctx, 560, 24, 1.6, 2.4, midOff, mixHex(pal.far, pal.mid, 0.55));
      // burning village skyline: broken gabled frames
      const ruins = [
        { x: 130, w: 120, h: 84, burnt: 0.5 },
        { x: 330, w: 150, h: 112, burnt: 0.75 },
        { x: 560, w: 100, h: 70, burnt: 0.45 },
        { x: 760, w: 140, h: 96, burnt: 0.7 },
        { x: 1090, w: 130, h: 90, burnt: 0.55 },
      ];
      for (let r = 0; r < ruins.length; r++) {
        const R = ruins[r];
        const bx = R.x, by = 585;
        smokeColumn(ctx, bx + R.w * 0.4, by - R.h * 0.5, t, pal, 250);
        ctx.save();
        ctx.strokeStyle = pal.mid;
        ctx.lineWidth = 7;
        // posts
        ctx.beginPath();
        ctx.moveTo(bx, by); ctx.lineTo(bx, by - R.h);
        ctx.moveTo(bx + R.w, by); ctx.lineTo(bx + R.w, by - R.h * 0.7);
        ctx.stroke();
        // collapsed roof beams
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by - R.h);
        ctx.lineTo(bx + R.w * 0.45, by - R.h * (1.4 - R.burnt * 0.5));
        ctx.lineTo(bx + R.w * (0.62), by - R.h * 0.78);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + R.w * 0.55, by - R.h * (1.1 - R.burnt * 0.3));
        ctx.lineTo(bx + R.w + 10, by - R.h * 0.52);
        ctx.stroke();
        // rafters
        ctx.lineWidth = 4;
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(bx + k * R.w * 0.22, by - R.h * (1.16 - k * 0.08));
          ctx.lineTo(bx + k * R.w * 0.22 + 8, by - R.h * 0.74);
          ctx.stroke();
        }
        // ember-lit broken wall
        fillPoly(ctx, [[bx, by], [bx, by - R.h * 0.62], [bx + R.w * 0.3, by - R.h * 0.48], [bx + R.w * 0.34, by - R.h * 0.2], [bx + R.w * 0.52, by - R.h * 0.15], [bx + R.w * 0.56, by]], pal.mid);
        // glowing embers on beams
        ctx.fillStyle = rgba(pal.ember, 0.55 + 0.3 * Math.sin(t * 5 + r) + beatPulse * 0.15);
        for (let k = 0; k < 5; k++) {
          const ex = bx + hash(r * 3.1 + k) * R.w;
          const ey = by - R.h * (0.6 + hash(r * 7.7 + k) * 0.55);
          ctx.beginPath();
          ctx.arc(ex, ey, 2 + hash(k + r) * 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // heavy smoke drifting across the horizon
      for (let k = 0; k < 5; k++) {
        const sx = wrapX(200 + k * 280 - t * 14, W + 500) - 120;
        const g = ctx.createRadialGradient(sx, 470, 10, sx, 470, 190);
        g.addColorStop(0, rgba(pal.cloudMid, 0.34));
        g.addColorStop(1, rgba(pal.cloudMid, 0));
        ctx.fillStyle = g;
        ctx.fillRect(sx - 200, 270, 400, 360);
      }
    } else if (layer === 'mid') {
      // charred fence + broken cart
      ridge(ctx, 588, 14, 2.1, 0.9, midOff, pal.mid);
      ctx.save();
      ctx.strokeStyle = pal.near;
      ctx.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        const fx = 760 + i * 46;
        const lean = (hash(i * 2.2) - 0.5) * 16;
        ctx.beginPath();
        ctx.moveTo(fx, 596);
        ctx.lineTo(fx + lean, 566 - hash(i * 4.1) * 16);
        ctx.stroke();
      }
      // broken beams
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(100, 596);
      ctx.lineTo(240, 540);
      ctx.moveTo(180, 596);
      ctx.lineTo(130, 556);
      ctx.stroke();
      ctx.restore();
    }
  },

  keep(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 16, 4000);
    const midOff = wrapX(t * 36, 4000);
    if (layer === 'far') {
      jaggedRidge(ctx, 548, 58, 1.3, farOff, pal.far, 46);
      // distant mountains highlight
      ctx.strokeStyle = rgba(pal.accent, 0.12 + fft.high * 0.08);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(700, 520);
      ctx.lineTo(770, 486);
      ctx.lineTo(820, 504);
      ctx.moveTo(890, 512);
      ctx.lineTo(962, 470);
      ctx.stroke();
    } else if (layer === 'mid') {
      jaggedRidge(ctx, 584, 30, 2.4, midOff, pal.mid, 40);
      // fortress keep
      wall(ctx, 80, 640, 588, 46, pal.mid, 14);
      wall(ctx, 700, 1280, 588, 40, pal.mid, 14);
      tower(ctx, 150, 588, 54, 150, 46, pal.mid, pal.accent2, t, pal.accent);
      tower(ctx, 430, 588, 66, 190, 58, pal.mid, pal.accent2, t + 1, pal.accent);
      tower(ctx, 300, 588, 42, 96, 0, pal.mid);
      ctx.fillStyle = pal.mid;
      for (let i = 0; i < 5; i++) ctx.fillRect(262 + i * 16, 588 - 96 - 8, 9, 9);
      tower(ctx, 560, 588, 46, 112, 36, pal.mid, pal.accent2, t + 2, pal.accent);
      tower(ctx, 760, 588, 50, 86, 0, pal.mid);
      tower(ctx, 980, 588, 46, 120, 40, pal.mid, pal.accent2, t + 3, pal.accent);
      // hanging banners on keep wall
      for (let i = 0; i < 3; i++) {
        const bx = 330 + i * 72;
        const wv = Math.sin(t * 3 + i * 1.3) * 5;
        ctx.beginPath();
        ctx.moveTo(bx, 556);
        ctx.lineTo(bx + 34, 556);
        ctx.lineTo(bx + 34 + wv * 0.3, 598);
        ctx.lineTo(bx + 17 + wv, 590);
        ctx.lineTo(bx + wv * 0.3, 598);
        ctx.closePath();
        const bg = ctx.createLinearGradient(bx, 556, bx, 598);
        bg.addColorStop(0, pal.accent2);
        bg.addColorStop(1, mixHex(pal.accent2, pal.ink, 0.5));
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.fillStyle = rgba(pal.accent, 0.75);
        ctx.beginPath();
        ctx.arc(bx + 17, 570, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // braziers on the parapet edge
      brazier(ctx, 102, 604, 1.05, pal, t, fft, beatPulse, 1);
      brazier(ctx, 1168, 604, 1.05, pal, t, fft, beatPulse, 4);
    }
  },

  dojo(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 14, 4000);
    if (layer === 'far') {
      ridge(ctx, 536, 34, 1.0, 0.8, farOff, pal.far);
      ridge(ctx, 560, 22, 1.5, 2.2, farOff * 2, mixHex(pal.far, pal.mid, 0.5));
      // training hall: wide tiled roof with upturned eaves, central gate, side wings
      const baseY = 590;
      // side walls
      wall(ctx, 380, 900, baseY, 96, pal.mid, 10);
      // pillars
      ctx.fillStyle = pal.mid;
      for (const px of [410, 520, 640, 760, 868]) {
        ctx.fillRect(px - 11, 494, 22, 110);
      }
      // central gate arch
      ctx.fillStyle = pal.near;
      ctx.beginPath();
      ctx.moveTo(608, 604);
      ctx.lineTo(608, 540);
      ctx.quadraticCurveTo(640, 498, 672, 540);
      ctx.lineTo(672, 604);
      ctx.closePath();
      ctx.fill();
      // warm light inside the gate
      const gl = ctx.createLinearGradient(0, 510, 0, 600);
      gl.addColorStop(0, rgba(pal.accent, 0.75));
      gl.addColorStop(1, rgba(pal.accent2, 0.3));
      ctx.fillStyle = gl;
      ctx.beginPath();
      ctx.moveTo(622, 598);
      ctx.lineTo(622, 546);
      ctx.quadraticCurveTo(640, 520, 658, 546);
      ctx.lineTo(658, 598);
      ctx.closePath();
      ctx.fill();
      // big roof
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.moveTo(340, 498);
      ctx.quadraticCurveTo(400, 486, 450, 448);
      ctx.lineTo(830, 448);
      ctx.quadraticCurveTo(880, 486, 940, 498);
      ctx.quadraticCurveTo(880, 512, 820, 512);
      ctx.lineTo(460, 512);
      ctx.quadraticCurveTo(400, 512, 340, 498);
      ctx.closePath();
      ctx.fill();
      // ridge tiles & upturned ends
      fillPoly(ctx, [[446, 448], [456, 430], [824, 430], [834, 448]], pal.mid);
      fillPoly(ctx, [[330, 502], [362, 482], [386, 496]], pal.mid);
      fillPoly(ctx, [[950, 502], [918, 482], [894, 496]], pal.mid);
      // roof rib strokes
      ctx.strokeStyle = rgba(pal.accent, 0.2);
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const rx = 480 + i * 40;
        ctx.beginPath();
        ctx.moveTo(rx, 452);
        ctx.quadraticCurveTo(rx - 8, 480, rx - 22, 508);
        ctx.stroke();
      }
      // hanging lanterns
      for (const lx of [470, 560, 720, 810]) {
        const sway = Math.sin(t * 1.3 + lx) * 3;
        ctx.strokeStyle = pal.mid;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx, 512);
        ctx.lineTo(lx + sway, 532);
        ctx.stroke();
        const lg = ctx.createRadialGradient(lx + sway, 540, 2, lx + sway, 540, 46);
        lg.addColorStop(0, rgba(pal.sun, 0.5 + fft.bass * 0.15));
        lg.addColorStop(1, rgba(pal.sunGlow, 0));
        ctx.fillStyle = lg;
        ctx.fillRect(lx + sway - 48, 492, 96, 96);
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.ellipse(lx + sway, 540, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.mid;
        ctx.fillRect(lx + sway - 8, 526, 16, 4);
        ctx.fillRect(lx + sway - 8, 551, 16, 4);
      }
      // weapon racks beside the hall
      ctx.strokeStyle = pal.near;
      ctx.lineWidth = 4;
      for (const rx of [1040, 1110]) {
        ctx.beginPath();
        ctx.moveTo(rx, 596); ctx.lineTo(rx, 540);
        ctx.moveTo(rx + 21, 596); ctx.lineTo(rx + 21, 540);
        ctx.moveTo(rx - 10, 556); ctx.lineTo(rx + 31, 556);
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(rx - 6 + k * 3, 594);
          ctx.lineTo(rx - 4 + k * 6, 508);
          ctx.stroke();
          fillPoly(ctx, [[rx - 8 + k * 6, 510], [rx - 4 + k * 6, 498], [rx + k * 6, 510]], pal.near);
        }
      }
    } else if (layer === 'mid') {
      // a lone practice dummy & post silhouettes
      ctx.save();
      ctx.fillStyle = pal.near;
      ctx.fillRect(176, 552, 8, 46);
      ctx.fillRect(150, 562, 60, 8);
      ctx.beginPath();
      ctx.arc(180, 544, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(160, 570, 40, 26);
      ctx.restore();
    }
  },

  ramparts(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 10, 4000);
    if (layer === 'far') {
      jaggedRidge(ctx, 556, 44, 0.7, farOff, pal.far, 52);
      // distant towers
      tower(ctx, 180, 560, 36, 112, 32, pal.far, pal.accent2, t);
      tower(ctx, 520, 560, 28, 76, 26, pal.far);
      tower(ctx, 1100, 560, 40, 128, 36, pal.far, pal.accent2, t + 1);
      tower(ctx, 1210, 560, 26, 68, 0, pal.far);
    } else if (layer === 'mid') {
      // great rampart
      wall(ctx, -20, W + 20, 588, 64, pal.mid, 18);
      wall(ctx, -20, 250, 588, 96, pal.mid, 18);
      wall(ctx, 1040, W + 20, 588, 100, pal.mid, 18);
      // gatehouse towers
      tower(ctx, 320, 588, 74, 150, 0, pal.mid, undefined, t, pal.accent);
      tower(ctx, 940, 588, 74, 150, 0, pal.mid, undefined, t + 1, pal.accent);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = pal.mid;
        ctx.fillRect(283 + i * 16, 588 - 150 - 9, 9, 10);
        ctx.fillRect(903 + i * 16, 588 - 150 - 9, 9, 10);
      }
      // big crimson banners
      for (const bx of [320, 940]) {
        const wv = Math.sin(t * 3.4 + bx) * 6;
        ctx.beginPath();
        ctx.moveTo(bx - 26, 458);
        ctx.lineTo(bx + 26, 458);
        ctx.lineTo(bx + 26 + wv * 0.35, 548);
        ctx.lineTo(bx + wv, 536);
        ctx.lineTo(bx - 26 + wv * 0.35, 548);
        ctx.closePath();
        const bg = ctx.createLinearGradient(bx, 458, bx, 548);
        bg.addColorStop(0, pal.accent2);
        bg.addColorStop(1, mixHex(pal.accent2, pal.ink, 0.55));
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = rgba(pal.accent, 0.55);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + wv * 0.2, 492, 9, 0, Math.PI * 2);
        ctx.moveTo(bx + wv * 0.2 - 15, 492);
        ctx.lineTo(bx + wv * 0.2 + 15, 492);
        ctx.stroke();
      }
      // ravens
      for (let i = 0; i < 4; i++) {
        const bx = wrapX(120 + i * 240 + t * 26, W + 160) - 80;
        const by = 250 + hash(i * 3.3) * 120 + Math.sin(t * 0.9 + i) * 18;
        bird(ctx, bx, by, 1.15, t + i, i, rgba(pal.near, 0.9));
      }
    } else {
      brazier(ctx, 72, 606, 1.15, pal, t, fft, beatPulse, 2);
      brazier(ctx, 1206, 606, 1.15, pal, t, fft, beatPulse, 7);
    }
  },

  mirrors(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    if (layer === 'far') {
      // distant mirrored wall
      ctx.fillStyle = pal.far;
      ctx.fillRect(0, 470, W, 140);
      // glowing tall windows / mirrors
      for (let i = 0; i < 6; i++) {
        const x = 110 + i * 210;
        const g = ctx.createLinearGradient(x, 500, x, 590);
        g.addColorStop(0, rgba(pal.accent, 0.32 + fft.high * 0.2));
        g.addColorStop(1, rgba(pal.sunGlow, 0.05));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 26, 590);
        ctx.lineTo(x - 26, 526);
        ctx.quadraticCurveTo(x, 486, x + 26, 526);
        ctx.lineTo(x + 26, 590);
        ctx.closePath();
        ctx.fill();
      }
    } else if (layer === 'mid') {
      // receding arcade of pillars & pointed arches
      const pillars = [40, 216, 392, 568, 744, 920, 1096, 1260];
      for (let i = 0; i < pillars.length; i++) {
        const px = pillars[i];
        // pillar body
        ctx.fillStyle = pal.mid;
        ctx.fillRect(px - 16, 350, 32, 250);
        ctx.fillRect(px - 24, 586, 48, 16);
        ctx.fillRect(px - 22, 352, 44, 12);
        // pointed arch to next pillar
        if (i < pillars.length - 1) {
          const nx = pillars[i + 1];
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 22;
          ctx.beginPath();
          ctx.moveTo(px, 360);
          ctx.quadraticCurveTo(px + (nx - px) * 0.28, 322, px + (nx - px) * 0.5, 296);
          ctx.quadraticCurveTo(px + (nx - px) * 0.72, 322, nx, 360);
          ctx.stroke();
          // mirrored sheen between pillars
          const mg = ctx.createLinearGradient(px, 360, nx, 580);
          mg.addColorStop(0, rgba(pal.accent, 0.1 + fft.high * 0.08));
          mg.addColorStop(0.5, rgba(pal.sunGlow, 0.04));
          mg.addColorStop(1, rgba(pal.accent, 0.08));
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.moveTo(px + 12, 366);
          ctx.quadraticCurveTo(px + (nx - px) * 0.5, 330, nx - 12, 366);
          ctx.lineTo(nx - 12, 588);
          ctx.lineTo(px + 12, 588);
          ctx.closePath();
          ctx.fill();
          // diagonal reflection streaks
          ctx.save();
          ctx.beginPath();
          ctx.rect(px + 12, 330, nx - px - 24, 258);
          ctx.clip();
          ctx.strokeStyle = rgba(pal.accent, 0.1 + fft.mid * 0.08 + beatPulse * 0.05);
          ctx.lineWidth = 3;
          const sh = (t * 16 + i * 37) % 90;
          for (let k = 0; k < 3; k++) {
            const sx = px + 40 + k * 46 - sh * 0.4;
            ctx.beginPath();
            ctx.moveTo(sx, 580);
            ctx.lineTo(sx + 52, 450);
            ctx.stroke();
          }
          ctx.restore();
        }
        // pillar rim light
        ctx.strokeStyle = rgba(pal.accent, 0.28 + fft.high * 0.2);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 15, 366);
        ctx.lineTo(px - 15, 584);
        ctx.stroke();
        // capital
        fillPoly(ctx, [[px - 22, 352], [px, 336], [px + 22, 352]], pal.mid);
      }
      // hanging chains from the roof
      ctx.strokeStyle = rgba(pal.ink, 0.8);
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const cx = 150 + i * 250;
        const sway = Math.sin(t * 0.8 + i * 1.7) * 6;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.quadraticCurveTo(cx + sway * 0.4, 120, cx + sway, 210 + (i % 2) * 40);
        ctx.stroke();
        // hanging censer
        ctx.fillStyle = pal.mid;
        ctx.beginPath();
        ctx.ellipse(cx + sway, 224 + (i % 2) * 40, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(pal.accent, 0.55 + fft.mid * 0.3);
        ctx.beginPath();
        ctx.arc(cx + sway, 228 + (i % 2) * 40, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  crags(env, layer) {
    const { ctx, pal, t, fft } = env;
    const farOff = wrapX(t * 20, 4000);
    const midOff = wrapX(t * 44, 4000);
    if (layer === 'far') {
      jaggedRidge(ctx, 552, 110, 0.9, farOff, pal.far, 58);
      // snow/rain highlight strokes on peaks
      ctx.strokeStyle = rgba(pal.accent, 0.16 + fft.high * 0.1);
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const px = 160 + i * 240 + Math.sin(i) * 40;
        ctx.beginPath();
        ctx.moveTo(px, 500);
        ctx.lineTo(px + 26, 452);
        ctx.lineTo(px + 40, 496);
        ctx.stroke();
      }
    } else if (layer === 'mid') {
      jaggedRidge(ctx, 588, 70, 2.2, midOff, pal.mid, 44);
      jaggedRidge(ctx, 596, 36, 3.1, midOff * 2, pal.near, 36);
      // lone standing sword / stone on the crag
      ctx.save();
      ctx.translate(1090, 560);
      ctx.strokeStyle = pal.near;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(6, -58);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-12, -46);
      ctx.lineTo(24, -50);
      ctx.stroke();
      ctx.restore();
    }
  },

  spires(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    if (layer === 'far') {
      // fire glow at the horizon
      const gg = ctx.createLinearGradient(0, 470, 0, 600);
      gg.addColorStop(0, rgba(pal.sunGlow, 0));
      gg.addColorStop(1, rgba(pal.sunGlow, 0.4 + fft.bass * 0.12));
      ctx.fillStyle = gg;
      ctx.fillRect(0, 460, W, 140);
      jaggedRidge(ctx, 566, 76, 1.1, wrapX(t * 16, 4000), pal.far, 50);
      // floating rock spires ascending to the right
      const spires = [
        { x: 130, y: 470, w: 90, h: 120 },
        { x: 360, y: 420, w: 74, h: 104 },
        { x: 610, y: 372, w: 66, h: 92 },
        { x: 840, y: 318, w: 58, h: 84 },
        { x: 1060, y: 264, w: 52, h: 76 },
        { x: 1210, y: 222, w: 40, h: 62 },
      ];
      for (let i = 0; i < spires.length; i++) {
        const S = spires[i];
        const bob = Math.sin(t * 0.8 + i * 1.4) * 6;
        const yy = S.y + bob;
        ctx.fillStyle = mixHex(pal.far, pal.mid, 0.25 + i * 0.08);
        // jagged floating island underside
        ctx.beginPath();
        ctx.moveTo(S.x - S.w * 0.7, yy);
        ctx.lineTo(S.x - S.w * 0.25, yy - 10);
        ctx.lineTo(S.x + S.w * 0.3, yy - 8);
        ctx.lineTo(S.x + S.w * 0.72, yy + 2);
        ctx.lineTo(S.x + S.w * 0.34, yy + S.h * 0.42);
        ctx.lineTo(S.x + S.w * 0.12, yy + S.h * 0.86);
        ctx.lineTo(S.x - S.w * 0.1, yy + S.h * 0.5);
        ctx.lineTo(S.x - S.w * 0.46, yy + S.h * 0.34);
        ctx.closePath();
        ctx.fill();
        // spire tower on top
        ctx.fillStyle = pal.mid;
        tower(ctx, S.x, yy, S.w * 0.34, S.h * 0.72, S.h * 0.26, pal.mid, undefined, t, pal.accent);
        // fire rim
        ctx.strokeStyle = rgba(pal.ember, 0.4 + fft.bass * 0.25);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(S.x - S.w * 0.6, yy);
        ctx.lineTo(S.x + S.w * 0.66, yy + 1);
        ctx.stroke();
      }
    } else if (layer === 'mid') {
      jaggedRidge(ctx, 598, 34, 2.6, wrapX(t * 40, 4000), pal.near, 40);
    }
  },

  garden(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 8, 4000);
    if (layer === 'far') {
      ridge(ctx, 520, 38, 0.8, 0.4, farOff, pal.far);
      ridge(ctx, 548, 26, 1.3, 2.0, farOff, mixHex(pal.far, pal.mid, 0.5));
      // water band with moon reflection
      const wg = ctx.createLinearGradient(0, 548, 0, 596);
      wg.addColorStop(0, mixHex(pal.far, pal.mid, 0.5));
      wg.addColorStop(1, pal.mid);
      ctx.fillStyle = wg;
      ctx.fillRect(0, 548, W, 52);
      // reflection strokes
      for (let i = 0; i < 14; i++) {
        const wy = 556 + i * 2.8;
        const wob = Math.sin(t * 1.4 + i * 1.3) * 16;
        const half = (46 - i * 2.4) * (0.7 + 0.3 * Math.sin(t * 1.1 + i));
        ctx.strokeStyle = rgba(pal.sun, 0.3 - i * 0.017 + fft.mid * 0.08);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(930 + wob - half, wy);
        ctx.lineTo(930 + wob + half, wy);
        ctx.stroke();
      }
      // reed clusters on the bank
      ctx.strokeStyle = pal.near;
      ctx.lineWidth = 2.4;
      for (let c = 0; c < 4; c++) {
        const rx = 120 + c * 250;
        for (let i = 0; i < 7; i++) {
          const sway = Math.sin(t * 1.1 + i + c) * 5;
          ctx.beginPath();
          ctx.moveTo(rx + i * 7, 596);
          ctx.quadraticCurveTo(rx + i * 7 + sway * 0.4, 572, rx + i * 7 + sway, 548 - (i % 3) * 8);
          ctx.stroke();
        }
      }
    } else if (layer === 'mid') {
      ridge(ctx, 590, 10, 2.0, 1.1, 0, pal.mid);
      // great bare tree
      treeBare(ctx, 1040, 598, 1.28, pal.near, t, pal.accent);
      // stone lantern
      ctx.fillStyle = pal.near;
      ctx.fillRect(226, 560, 10, 38);
      ctx.fillRect(210, 588, 42, 8);
      ctx.fillRect(204, 534, 54, 10);
      fillPoly(ctx, [[198, 534], [230, 510], [264, 534]], pal.near);
      ctx.fillRect(214, 544, 34, 16);
      ctx.fillStyle = rgba(pal.accent, 0.5 + fft.bass * 0.2 + beatPulse * 0.15);
      ctx.fillRect(222, 547, 8, 10);
      ctx.fillRect(232, 547, 8, 10);
    }
  },

  citadel(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    if (layer === 'far') {
      jaggedRidge(ctx, 552, 70, 1.4, wrapX(t * 12, 4000), pal.far, 50);
      // colossal citadel gate
      const baseY = 590;
      // gate towers
      tower(ctx, 250, baseY, 96, 250, 54, pal.mid, pal.accent2, t, pal.accent);
      tower(ctx, 1030, baseY, 104, 280, 58, pal.mid, pal.accent2, t + 1, pal.accent);
      tower(ctx, 400, baseY, 64, 170, 40, pal.mid, pal.accent2, t + 2, pal.accent);
      tower(ctx, 880, baseY, 68, 186, 42, pal.mid, pal.accent2, t + 3, pal.accent);
      tower(ctx, 640, baseY, 130, 210, 74, pal.mid, pal.accent2, t + 1, pal.accent);
      // walls
      wall(ctx, 250, 900, baseY, 150, pal.mid, 16);
      // gate arch glowing with fire
      ctx.fillStyle = pal.near;
      ctx.beginPath();
      ctx.moveTo(560, baseY + 8);
      ctx.lineTo(560, 486);
      ctx.quadraticCurveTo(640, 396, 720, 486);
      ctx.lineTo(720, baseY + 8);
      ctx.closePath();
      ctx.fill();
      const gg = ctx.createLinearGradient(0, 420, 0, 596);
      gg.addColorStop(0, rgba('#ffe6a8', 0.95));
      gg.addColorStop(0.5, rgba(pal.sunGlow, 0.85));
      gg.addColorStop(1, rgba(pal.accent2, 0.45));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(584, baseY);
      ctx.lineTo(584, 498);
      ctx.quadraticCurveTo(640, 436, 696, 498);
      ctx.lineTo(696, baseY);
      ctx.closePath();
      ctx.fill();
      // portcullis bars
      ctx.strokeStyle = rgba(pal.ink, 0.85);
      ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const bx = 592 + i * 20;
        const top = 498 - Math.sin((i / 5) * Math.PI) * 42;
        ctx.beginPath();
        ctx.moveTo(bx, top);
        ctx.lineTo(bx, baseY);
        ctx.stroke();
      }
      // banners flanking gate
      for (const bx of [250, 1030]) {
        const wv = Math.sin(t * 3 + bx) * 7;
        ctx.beginPath();
        ctx.moveTo(bx - 22, 372);
        ctx.lineTo(bx + 22, 372);
        ctx.lineTo(bx + 22 + wv * 0.3, 470);
        ctx.lineTo(bx + wv, 456);
        ctx.lineTo(bx - 22 + wv * 0.3, 470);
        ctx.closePath();
        ctx.fillStyle = pal.accent2;
        ctx.fill();
      }
    } else if (layer === 'mid') {
      jaggedRidge(ctx, 598, 26, 2.8, wrapX(t * 36, 4000), pal.near, 42);
      // giant swords planted at angles
      for (const [sx, ang, s] of [[140, -0.18, 1.1], [1160, 0.2, 1.2], [1330, -0.08, 0.9]] as [number, number, number][]) {
        ctx.save();
        ctx.translate(sx, 604);
        ctx.rotate(ang);
        ctx.fillStyle = pal.near;
        ctx.fillRect(-7 * s, -210 * s, 14 * s, 210 * s);
        fillPoly(ctx, [[-7 * s, -210 * s], [0, -248 * s], [7 * s, -210 * s]], pal.near);
        ctx.fillRect(-34 * s, -178 * s, 68 * s, 12 * s);
        ctx.fillRect(-7 * s, -166 * s, 14 * s, 50 * s);
        ctx.fillStyle = rgba(pal.ember, 0.35 + beatPulse * 0.2);
        ctx.fillRect(-2 * s, -204 * s, 4 * s, 156 * s);
        ctx.restore();
      }
    } else {
      brazier(ctx, 86, 608, 1.2, pal, t, fft, beatPulse, 3);
      brazier(ctx, 1200, 608, 1.2, pal, t, fft, beatPulse, 8);
    }
  },

  legend(env, layer) {
    const { ctx, pal, t, fft, beatPulse } = env;
    const farOff = wrapX(t * 10, 4000);
    const midOff = wrapX(t * 24, 4000);
    if (layer === 'far') {
      ridge(ctx, 526, 44, 0.9, 1.4, farOff, pal.far);
      ridge(ctx, 554, 30, 1.3, 2.9, midOff, mixHex(pal.far, pal.mid, 0.5));
      // distant golden city
      tower(ctx, 260, 556, 24, 40, 20, pal.mid, undefined, t, pal.accent);
      tower(ctx, 302, 560, 20, 30, 16, pal.mid, undefined, t, pal.accent);
      tower(ctx, 350, 556, 28, 54, 24, pal.mid, undefined, t, pal.accent);
      tower(ctx, 470, 560, 18, 28, 14, pal.mid, undefined, t, pal.accent);
      // birds in light
      for (let i = 0; i < 6; i++) {
        const bx = wrapX(620 + i * 78 + t * 12, W + 200) - 100;
        const by = 250 + hash(i * 2.1) * 130 + Math.sin(t * 0.7 + i) * 12;
        bird(ctx, bx, by, 0.95, t + i, i, rgba(pal.near, 0.75));
      }
    } else if (layer === 'mid') {
      ridge(ctx, 580, 24, 1.6, 0.5, midOff, pal.mid);
      // heroic oak on the hill
      treeLeafy(ctx, 1070, 604, 1.45, pal.near, pal.accent, t);
      // grave markers / banners of the fallen? keep a simple sword-in-stone memorial
      ctx.save();
      ctx.translate(540, 600);
      ctx.rotate(0.06);
      ctx.fillStyle = pal.near;
      ctx.fillRect(-4, -92, 8, 92);
      ctx.fillRect(-20, -76, 40, 8);
      ctx.fillStyle = rgba(pal.accent, 0.35 + fft.high * 0.3 + beatPulse * 0.2);
      ctx.fillRect(-1.5, -86, 3, 60);
      ctx.restore();
    }
  },
};

/* ------------------------------------------------------------------ */
/*  Weather / atmosphere                                               */
/* ------------------------------------------------------------------ */

export function drawWeather(env: SceneEnv, densityBoost = 0): void {
  const { ctx, pal, t, fft, beatPulse } = env;
  const weather = pal.weather;
  ctx.save();
  if (weather === 'rain' || weather === 'storm') {
    const n = Math.floor(110 + fft.mid * 30 + densityBoost);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const speed = 760 + hash(i * 3.3) * 420;
      const x0 = wrapX(hash(i * 7.1) * (W + 300) - t * (160 + hash(i) * 100), W + 300) - 150;
      const y = wrapX(hash(i * 2.9) * (H + 120) + t * speed, H + 120) - 60;
      const len = 20 + hash(i * 5.5) * 26;
      ctx.strokeStyle = rgba(pal.accent, 0.14 + hash(i * 1.7) * 0.22 + fft.high * 0.16);
      ctx.lineWidth = 1.1 + hash(i * 4.1) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - len * 0.32, y + len);
      ctx.stroke();
    }
  } else if (weather === 'embers' || weather === 'motes' || weather === 'storm') {
    const emberLike = weather === 'embers';
    const n = Math.floor((emberLike ? 46 : 30) + fft.bass * (emberLike ? 34 : 18) + densityBoost);
    for (let i = 0; i < n; i++) {
      const seed = i * 3.7 + (emberLike ? 11 : 3);
      const speed = (emberLike ? 46 : 22) + hash(seed) * 54;
      const x0 = wrapX(hash(seed * 1.3) * (W + 200) - t * (34 + hash(seed * 2.1) * 60), W + 200) - 100;
      const y = H + 40 - wrapX(t * speed + hash(seed * 5.1) * (H + 120), H + 120);
      const wob = Math.sin(t * (1.2 + hash(seed) * 1.6) + i * 1.9) * (12 + hash(seed * 3.3) * 16);
      const r = 1.2 + hash(seed * 7.7) * 2.6 + (emberLike ? beatPulse * 0.6 : 0);
      const life = 1 - wrapX(t * speed + hash(seed * 5.1) * (H + 120), H + 120) / (H + 120);
      const a = Math.sin(life * Math.PI) * (0.45 + hash(seed * 9.1) * 0.45);
      ctx.fillStyle = rgba(i % 4 === 0 ? pal.accent : pal.ember, clamp(a, 0, 0.95));
      ctx.beginPath();
      ctx.arc(x0 + wob, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (i % 5 === 0) {
        // glowing mote with short trail
        ctx.strokeStyle = rgba(pal.ember, clamp(a * 0.4, 0, 0.6));
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x0 + wob, y);
        ctx.lineTo(x0 + wob + 5, y + 8 + r * 2);
        ctx.stroke();
      }
    }
  } else if (weather === 'ash' || weather === 'petals') {
    const petal = weather === 'petals';
    const n = Math.floor(44 + fft.high * 18 + densityBoost);
    for (let i = 0; i < n; i++) {
      const seed = i * 4.3 + 7;
      const speed = 44 + hash(seed) * 52;
      const fall = wrapX(t * speed + hash(seed * 3.1) * (H + 100), H + 100) - 40;
      const y = fall;
      const x = wrapX(hash(seed * 1.7) * (W + 220) + Math.sin(t * 0.8 + i * 1.3) * 42 + t * (petal ? 18 : 10), W + 220) - 110;
      const a = clamp(0.35 + hash(seed * 5.3) * 0.4 + fft.high * 0.15, 0, 0.9);
      if (petal) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (0.6 + hash(seed) * 0.8) + i);
        ctx.fillStyle = rgba(i % 3 === 0 ? pal.accent : pal.ember, a);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = rgba(i % 3 === 0 ? pal.accent : pal.ember, a * 0.8);
        ctx.beginPath();
        ctx.arc(x, y, 1.2 + hash(seed * 7.1) * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Lightning                                                          */
/* ------------------------------------------------------------------ */

const STORM_SECTIONS = new Set(['violetstorm', 'storm', 'stormfire', 'inferno', 'dawnstorm']);

export function stormFlashAt(paletteId: string | undefined, t: number): number {
  if (!paletteId || !STORM_SECTIONS.has(paletteId)) return 0;
  // A flash window every 5.3 seconds; double flicker inside 0.35 s.
  const period = 5.3;
  const idx = Math.floor(t / period);
  const local = t - idx * period;
  const start = 1.2 + hash(idx * 3.1) * 2.8;
  const d = local - start;
  if (d < 0 || d > 0.42) return 0;
  if (d < 0.06) return 1;
  if (d < 0.13) return 0.15;
  if (d < 0.2) return 0.85;
  return Math.max(0, 0.85 * (1 - (d - 0.2) / 0.22));
}

function drawLightning(env: SceneEnv): void {
  const flash = env.stormFlash;
  if (flash <= 0.02) return;
  const { ctx, pal, t } = env;
  const period = 5.3;
  const idx = Math.floor(t / period);
  ctx.save();
  ctx.globalAlpha = clamp(flash, 0, 1);
  // bolt
  const bx = 200 + hash(idx * 5.7) * 860;
  const seed = idx * 2.3 + 1;
  ctx.strokeStyle = rgba(mixHex(pal.accent, '#ffffff', 0.6), 0.9);
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let x = bx, y = 72;
  ctx.moveTo(x, y);
  for (let i = 0; i < 8; i++) {
    x += (hash2(i, seed) - 0.5) * 90;
    y += 34 + hash2(i, seed + 3) * 22;
    ctx.lineTo(x, y);
    if (i === 4) {
      // branch
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash2(i, seed + 9) - 0.3) * 110, y + 48);
      ctx.moveTo(x, y);
    }
  }
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = clamp(flash * 0.7, 0, 1);
  ctx.stroke();
  // sky flash wash
  ctx.globalAlpha = clamp(flash * 0.26, 0, 1);
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#f0e6ff');
  g.addColorStop(1, 'rgba(240,230,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 560);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Background composition                                             */
/* ------------------------------------------------------------------ */

export function drawBackground(env: SceneEnv): void {
  const { ctx, pal } = env;
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y + 60);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.5, pal.skyMid);
  g.addColorStop(0.84, pal.skyHorizon);
  g.addColorStop(1, mixHex(pal.skyHorizon, pal.skyMid, 0.42));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, GROUND_Y + 60);

  drawStars(env);
  drawCelestial(env);
  drawClouds(env, 0);

  const motif = motifs[pal.motif] ?? motifs.meadow;
  motif(env, 'far');

  // horizon haze
  const hz = ctx.createLinearGradient(0, 440, 0, GROUND_Y + 10);
  hz.addColorStop(0, rgba(pal.haze, 0));
  hz.addColorStop(0.72, rgba(pal.haze, 0.2 + env.fft.mid * 0.06));
  hz.addColorStop(1, rgba(pal.haze, 0.05));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 430, W, GROUND_Y - 420);

  drawClouds(env, 1);
  motif(env, 'mid');
  motif(env, 'near');
  drawLightning(env);
}

/** Ground plane with pits cut for gap obstacles. gaps: x = world-screen center, w = width in px. */
export function drawGround(env: SceneEnv, gaps: { x: number; w: number }[], jumpLinePulse = 0.5): void {
  const { ctx, pal, t, fft } = env;
  const y0 = GROUND_Y;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, pal.groundTop);
  g.addColorStop(0.55, modeMix(pal.groundTop, pal.groundBot, 0.65));
  g.addColorStop(1, pal.groundBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, H - y0);

  // ink hatching streaks on the ground
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y0, W, H - y0);
  ctx.clip();
  const scroll = t * (env.speed || 400);
  for (let i = 0; i < 22; i++) {
    const depth = hash(i * 3.1 + 2);
    const yy = y0 + 18 + depth * 100;
    const speedK = 0.85 + depth * 0.75;
    const len = 40 + hash(i * 7.3) * 150;
    const x = wrapX(hash(i * 5.1) * 1800 - scroll * speedK, W + 260) - 130;
    ctx.strokeStyle = rgba(pal.groundDetail, 0.4 + hash(i * 2.7) * 0.35);
    ctx.lineWidth = 1.5 + depth * 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + len, yy + (depth - 0.5) * 4);
    ctx.stroke();
  }
  // stones & tufts sliding at world speed
  for (let i = 0; i < 46; i++) {
    const depth = hash(i * 1.7 + 4);
    const yy = y0 + 10 + depth * 108;
    const speedK = 0.92 + depth * 0.5;
    const x = wrapX(i * 197 + hash(i * 9.3) * 120 - scroll * speedK, W + 160) - 80;
    const s = 0.6 + depth * 1.15;
    if (i % 3 === 0) {
      // grass tuft / shard
      ctx.strokeStyle = rgba(pal.near, 0.9);
      ctx.lineWidth = 2.2 * s;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * 4 * s, yy);
        ctx.lineTo(x + k * 8 * s + Math.sin(t * 2 + i) * 2, yy - 12 * s);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = rgba(pal.near, 0.85);
      ctx.beginPath();
      ctx.ellipse(x, yy, 8 * s, 3.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(pal.groundEdge, 0.22);
      ctx.beginPath();
      ctx.ellipse(x - 1.5 * s, yy - 1.2 * s, 4.5 * s, 1.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // top edge line: bright silver-gold rim with beat glow
  ctx.save();
  ctx.shadowColor = rgba(pal.groundEdge, 0.8);
  ctx.shadowBlur = 10 + fft.bass * 14;
  ctx.strokeStyle = rgba(pal.groundEdge, 0.82);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, y0 + 1.5);
  ctx.lineTo(W, y0 + 1.5);
  ctx.stroke();
  ctx.restore();
  // secondary ink line below
  ctx.strokeStyle = rgba(pal.ink, 0.6);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, y0 + 7);
  ctx.lineTo(W, y0 + 7);
  ctx.stroke();

  // gap chasms cut into the ground
  for (const gap of gaps) {
    const x = gap.x;
    const w = gap.w;
    if (x + w < -40 || x - w > W + 40) continue;
    ctx.save();
    // broken rim
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.moveTo(x - w, y0 - 3);
    ctx.lineTo(x - w * 0.8, y0 + 8);
    ctx.lineTo(x - w * 0.62, y0 + 2);
    ctx.lineTo(x - w * 0.34, y0 + 10);
    ctx.lineTo(x, y0 + 4);
    ctx.lineTo(x + w * 0.36, y0 + 11);
    ctx.lineTo(x + w * 0.66, y0 + 2);
    ctx.lineTo(x + w * 0.82, y0 + 8);
    ctx.lineTo(x + w, y0 - 3);
    ctx.lineTo(x + w * 0.7, y0 + 46);
    ctx.lineTo(x + w * 0.4, y0 + 120);
    ctx.lineTo(x + w * 0.12, y0 + 90);
    ctx.lineTo(x - w * 0.2, y0 + 128);
    ctx.lineTo(x - w * 0.52, y0 + 70);
    ctx.lineTo(x - w * 0.84, y0 + 38);
    ctx.closePath();
    ctx.fill();
    // molten glow inside
    const gg = ctx.createLinearGradient(0, y0 + 6, 0, y0 + 120);
    gg.addColorStop(0, rgba(pal.ember, 0.85 + fft.bass * 0.1));
    gg.addColorStop(0.4, rgba(pal.accent2, 0.65));
    gg.addColorStop(1, rgba(pal.accent2, 0));
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.7, y0 + 10);
    ctx.lineTo(x - w * 0.25, y0 + 18);
    ctx.lineTo(x + w * 0.2, y0 + 12);
    ctx.lineTo(x + w * 0.68, y0 + 16);
    ctx.lineTo(x + w * 0.36, y0 + 96);
    ctx.lineTo(x, y0 + 54);
    ctx.lineTo(x - w * 0.36, y0 + 84);
    ctx.closePath();
    ctx.fill();
    // rim highlights
    ctx.strokeStyle = rgba(pal.groundEdge, 0.75);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - w, y0 - 3);
    ctx.lineTo(x - w * 0.8, y0 + 8);
    ctx.lineTo(x - w * 0.62, y0 + 2);
    ctx.lineTo(x - w * 0.34, y0 + 10);
    ctx.lineTo(x, y0 + 4);
    ctx.lineTo(x + w * 0.36, y0 + 11);
    ctx.lineTo(x + w * 0.66, y0 + 2);
    ctx.lineTo(x + w * 0.82, y0 + 8);
    ctx.lineTo(x + w, y0 - 3);
    ctx.stroke();
    ctx.restore();
  }

  // the silver mark (hit line) on the ground
  ctx.save();
  const mx = HIT_X;
  const glow = 0.55 + jumpLinePulse * 0.35;
  const mg = ctx.createLinearGradient(mx - 70, 0, mx + 70, 0);
  mg.addColorStop(0, rgba(pal.accent, 0));
  mg.addColorStop(0.5, rgba(pal.accent, glow * 0.5));
  mg.addColorStop(1, rgba(pal.accent, 0));
  ctx.fillStyle = mg;
  ctx.fillRect(mx - 70, y0 - 4, 140, 8);
  // inlaid diamond
  ctx.fillStyle = rgba('#fff3d6', 0.92);
  ctx.beginPath();
  ctx.moveTo(mx, y0 - 8);
  ctx.lineTo(mx + 11, y0 + 1);
  ctx.lineTo(mx, y0 + 10);
  ctx.lineTo(mx - 11, y0 + 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(pal.accent2, 0.95);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // two flanking ticks
  ctx.strokeStyle = rgba(pal.accent, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mx - 34, y0 + 1.5);
  ctx.lineTo(mx - 20, y0 + 1.5);
  ctx.moveTo(mx + 20, y0 + 1.5);
  ctx.lineTo(mx + 34, y0 + 1.5);
  ctx.stroke();
  ctx.restore();

  // foreground silhouettes at the very bottom edge (faster parallax)
  ctx.save();
  const fscroll = t * (env.speed || 400) * 1.35;
  for (let i = 0; i < 16; i++) {
    const x = wrapX(i * 263 + hash(i * 3.7) * 180 - fscroll, W + 360) - 180;
    const kind = i % 4;
    ctx.fillStyle = rgba(pal.ink, 0.94);
    if (kind === 0) {
      // grass blades
      for (let k = 0; k < 7; k++) {
        const bx = x + k * 9;
        const sw = Math.sin(t * 1.8 + k + i) * 10;
        ctx.beginPath();
        ctx.moveTo(bx - 4, H + 6);
        ctx.quadraticCurveTo(bx + sw * 0.4, H - 26, bx + sw + (k - 3) * 4, H - 52 - (k % 3) * 14);
        ctx.quadraticCurveTo(bx + sw * 0.3 + 4, H - 24, bx + 6, H + 6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 1) {
      // jagged rock
      fillPoly(ctx, [[x - 60, H + 10], [x - 34, H - 26], [x - 8, H - 40], [x + 22, H - 22], [x + 56, H + 10]], pal.ink);
    } else if (kind === 2) {
      // broken post / banner staff
      ctx.fillRect(x - 5, H - 74, 10, 84);
      fillPoly(ctx, [[x - 28, H - 72], [x + 34, H - 66], [x + 44, H - 44], [x - 6, H - 52], [x - 26, H - 44]], pal.ink);
    } else {
      // low rock pile
      ctx.beginPath();
      ctx.ellipse(x, H + 4, 66, 24, 0, Math.PI, 0);
      ctx.fill();
    }
  }
  ctx.restore();
}

function modeMix(a: string, b: string, f: number): string {
  return mixHex(a, b, f);
}

export function drawWeatherBack(env: SceneEnv): void {
  // reserved for behind-entity weather (currently drawn in front)
}

/* ------------------------------------------------------------------ */
/*  Screen overlays                                                    */
/* ------------------------------------------------------------------ */

let vignetteCache: HTMLCanvasElement | null = null;

function getVignette(): HTMLCanvasElement {
  if (vignetteCache) return vignetteCache;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(W / 2, H * 0.46, H * 0.32, W / 2, H * 0.5, H * 0.86);
  grad.addColorStop(0, 'rgba(6,4,10,0)');
  grad.addColorStop(0.62, 'rgba(8,5,14,0.22)');
  grad.addColorStop(1, 'rgba(5,3,10,0.72)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // top/bottom ink gradient for HUD legibility
  const top = g.createLinearGradient(0, 0, 0, 130);
  top.addColorStop(0, 'rgba(6,4,12,0.72)');
  top.addColorStop(1, 'rgba(6,4,12,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, 130);
  const bot = g.createLinearGradient(0, H - 70, 0, H);
  bot.addColorStop(0, 'rgba(5,3,10,0)');
  bot.addColorStop(1, 'rgba(5,3,10,0.55)');
  g.fillStyle = bot;
  g.fillRect(0, H - 70, W, 70);
  vignetteCache = c;
  return c;
}

export function drawScreenOverlays(
  ctx: CanvasRenderingContext2D,
  opts: { damage: number; hitFlash: number; hitFlashColor: string; finalFlash: number; lowHp: number; time: number },
): void {
  ctx.drawImage(getVignette(), 0, 0);
  if (opts.lowHp > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(opts.time * 5);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.84);
    g.addColorStop(0, 'rgba(140,10,10,0)');
    g.addColorStop(1, `rgba(140,10,10,${opts.lowHp * (0.22 + pulse * 0.12)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (opts.damage > 0.01) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.86);
    g.addColorStop(0, 'rgba(200,30,24,0)');
    g.addColorStop(1, `rgba(200,30,24,${opts.damage * 0.62})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (opts.hitFlash > 0.01) {
    ctx.fillStyle = rgba(opts.hitFlashColor, opts.hitFlash * 0.22);
    ctx.fillRect(0, 0, W, H);
  }
  if (opts.finalFlash > 0.01) {
    ctx.fillStyle = rgba('#fff3d0', clamp(opts.finalFlash, 0, 1) * 0.86);
    ctx.fillRect(0, 0, W, H);
  }
}
