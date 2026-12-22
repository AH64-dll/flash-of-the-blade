import type { ActionKind, Beatmap, DeathInfo, EventDef, ExchangeDef, Judgement, RankLetter, Results, RunStats, SectionDef, Timing } from './types';
import type { AudioEngine, FftBands } from './audio';
import {
  PALETTES, clamp, drawBackground, drawGround, drawScreenOverlays, drawWeather, easeOutCubic, hash, lerpPalette,
  paletteForSection, rgba, smoothstep, stormFlashAt, type Palette, type SceneEnv,
} from './art';
import {
  RANGED_AERIAL_OFFSET, RANGED_GROUND_OFFSET, drawBolt, drawEffects, drawEnemy, drawFinalFlash, drawFlights, drawObstacle,
  drawPlayer, drawRanged, drawRing, drawRival,
  type EnemyView, type FlightView, type FxItem, type ObstacleView, type PlayerView, type RivalExView,
} from './characters';
import { drawHud, type FeedbackItem } from './hud';
import { GROUND_Y, H, HIT_X, SPEED, W } from './config';

const NEG = -1e9;
const MAX_HP = 4;
const OBSTACLE_PERFECT = 0.14;
const DAGGER_FLIGHT = 0.085;
const BOLT_FLIGHT = 0.26;

interface Slot {
  eventIdx: number;
  sub: number;
  action: ActionKind;
  t: number;
  armed: boolean;
  status: 'pending' | 'hit' | 'miss' | 'expired' | 'cancelled';
  bonus: boolean;
  final: boolean;
}

interface EventRT {
  def: EventDef;
  status: 'pending' | 'resolved' | 'failed';
  stage: number;
  result: Judgement | null;
  resolvedAt: number;
  parriedAt?: number;
  brokenAt?: number;
  killedAt?: number;
  boltAt?: number;
  boltHitAt?: number;
  struckAt?: number;
  riposteHit?: boolean;
  exStatus?: ('pending' | 'hit' | 'miss')[];
  exResult?: (Judgement | null)[];
  exResolvedAt?: number[];
  defeatedAt?: number;
  finalHit?: boolean;
}

interface RingRT {
  def: { id: string; t: number; h: number; kind: string; beat: number };
  collected: boolean;
  missed: boolean;
}

interface FlightRT extends FlightView {
  eventIdx?: number;
  done?: boolean;
}

interface PendingHit {
  at: number;
  eventIdx: number;
  done?: boolean;
}

interface PlayerState {
  jumpStart: number;
  jumpBuffer: number;
  grounded: boolean;
  jumping: boolean;
  slideStart: number;
  slideBuffer: number;
  sliding: boolean;
  slashStart: number;
  slashDir: number;
  slashCount: number;
  throwStart: number;
  guardStart: number;
  hurtStart: number;
  invulnUntil: number;
  fallStart: number;
}

export interface GameHooks {
  onDeath: (info: DeathInfo) => void;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class Game {
  readonly map: Beatmap;
  readonly tl: Timing;
  private audio: AudioEngine;
  private hooks: GameHooks;
  duration: number;

  now = 0;
  private prevNow = 0;
  gameOver = false;
  deathInfo: DeathInfo | null = null;

  eventsRT: EventRT[] = [];
  slots: Slot[] = [];
  ringsRT: RingRT[] = [];
  private pressQueue: { action: ActionKind; t: number }[] = [];
  player: PlayerState = this.freshPlayer();
  fx: FxItem[] = [];
  flights: FlightRT[] = [];
  pendingHits: PendingHit[] = [];
  feedbacks: FeedbackItem[] = [];
  stats: RunStats = {
    score: 0, combo: 0, maxCombo: 0, hp: MAX_HP, hpLost: 0, perfect: 0, good: 0, miss: 0,
    requiredTotal: 0, judged: 0, ripostePerfect: 0, riposteGood: 0, rings: 0, ringsTotal: 0,
  };

  fft: FftBands = { bass: 0, mid: 0, high: 0, level: 0 };
  beatPulse = 0;
  sectionIdx = -1;
  bannerStart = NEG;
  displayScore = 0;
  comboAt = NEG;
  shake = 0;
  hitFlash = 0;
  hitFlashColor = '#ffd27a';
  damageVignette = 0;
  finalFlash = 0;
  finalHitAt = NEG;
  hitstopUntil = 0;
  private feedbackSeq = 0;
  private deathNotified = false;
  private ringSfxCounter = 0;

  constructor(map: Beatmap, audio: AudioEngine, hooks: GameHooks) {
    this.map = map;
    this.tl = map.timing;
    this.audio = audio;
    this.hooks = hooks;
    this.duration = map.song.duration;
    this.reset();
  }

  private freshPlayer(): PlayerState {
    return {
      jumpStart: NEG, jumpBuffer: NEG, grounded: true, jumping: false,
      slideStart: NEG, slideBuffer: NEG, sliding: false,
      slashStart: NEG, slashDir: 1, slashCount: 0, throwStart: NEG, guardStart: NEG,
      hurtStart: NEG, invulnUntil: NEG, fallStart: NEG,
    };
  }

  private freshStats(): RunStats {
    return {
      score: 0, combo: 0, maxCombo: 0, hp: MAX_HP, hpLost: 0, perfect: 0, good: 0, miss: 0,
      requiredTotal: this.map.meta.requiredActions, judged: 0, ripostePerfect: 0, riposteGood: 0,
      rings: 0, ringsTotal: this.map.rings.length,
    };
  }

  reset(): void {
    this.now = 0;
    this.prevNow = 0;
    this.gameOver = false;
    this.deathInfo = null;
    this.deathNotified = false;
    this.player = this.freshPlayer();
    this.stats = this.freshStats();
    this.pressQueue = [];
    this.fx = [];
    this.flights = [];
    this.pendingHits = [];
    this.feedbacks = [];
    this.fft = { bass: 0, mid: 0, high: 0, level: 0 };
    this.beatPulse = 0;
    this.sectionIdx = -1;
    this.bannerStart = NEG;
    this.displayScore = 0;
    this.comboAt = NEG;
    this.shake = 0;
    this.hitFlash = 0;
    this.damageVignette = 0;
    this.finalFlash = 0;
    this.finalHitAt = NEG;
    this.hitstopUntil = 0;
    this.ringSfxCounter = 0;
    this.ringsRT = this.map.rings.map((def) => ({ def, collected: false, missed: false }));
    this.slots = [];
    this.eventsRT = this.map.events.map((def, idx) => {
      const rt: EventRT = { def, status: 'pending', stage: 0, result: null, resolvedAt: NEG };
      if (def.type === 'melee') {
        this.slots.push({ eventIdx: idx, sub: 0, action: 'slash', t: def.t!, armed: true, status: 'pending', bonus: false, final: false });
      } else if (def.type === 'shield') {
        this.slots.push({ eventIdx: idx, sub: 0, action: 'slash', t: def.t!, armed: true, status: 'pending', bonus: false, final: false });
        this.slots.push({ eventIdx: idx, sub: 1, action: 'slash', t: def.followUp!, armed: false, status: 'pending', bonus: false, final: false });
      } else if (def.type === 'ranged') {
        this.slots.push({ eventIdx: idx, sub: 0, action: 'throw', t: def.t!, armed: true, status: 'pending', bonus: false, final: false });
      } else if (def.type === 'duelist') {
        this.slots.push({ eventIdx: idx, sub: 0, action: 'guard', t: def.t!, armed: true, status: 'pending', bonus: false, final: false });
        this.slots.push({ eventIdx: idx, sub: 1, action: 'slash', t: def.riposte!, armed: false, status: 'pending', bonus: true, final: false });
      } else if (def.type === 'rival') {
        rt.exStatus = def.exchanges!.map(() => 'pending' as const);
        rt.exResult = def.exchanges!.map(() => null);
        rt.exResolvedAt = def.exchanges!.map(() => NEG);
        def.exchanges!.forEach((ex, k) => {
          const action: ActionKind = ex.action === 'parry' ? 'guard' : ex.action;
          this.slots.push({ eventIdx: idx, sub: k, action, t: ex.t, armed: true, status: 'pending', bonus: false, final: !!ex.final });
        });
      }
      return rt;
    });
    // Recompute required total from the actual runtime objects (authoritative):
    // every non-bonus press slot plus every physical obstacle/hazard.
    this.stats.requiredTotal =
      this.slots.filter((s) => !s.bonus).length + this.eventsRT.filter((e) => e.def.type === 'obstacle').length;
    this.bannerStart = 0.45;
  }

  /* ---------------------------------------------------------------- */
  /*  Time helpers                                                     */
  /* ---------------------------------------------------------------- */

  sectionIndexAt(t: number): number {
    const secs = this.map.sections;
    for (let i = secs.length - 1; i >= 0; i--) {
      if (t >= secs[i].start) return i;
    }
    return 0;
  }

  currentSection(): SectionDef {
    return this.map.sections[this.sectionIndexAt(this.now)];
  }

  currentPalette(t: number): Palette {
    const secs = this.map.sections;
    const si = this.sectionIndexAt(t);
    const cur = paletteForSection(secs[si].palette);
    if (si > 0) {
      const dt = t - secs[si].start;
      if (dt < 1.5) {
        const prev = paletteForSection(secs[si - 1].palette);
        // colors blend toward the incoming palette; motif/celestial stay with incoming palette
        return lerpPalette(prev, cur, smoothstep(0, 1.5, dt));
      }
    }
    return cur;
  }

  private beatPulseAt(t: number): number {
    const bt = this.mapBeatTimes();
    let lo = 0, hi = bt.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (bt[mid] <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (ans < 0) return 0;
    const dt = t - bt[ans];
    return clamp(Math.exp(-dt * 6.2), 0, 1);
  }

  private btCache: number[] = [];
  private mapBeatTimes(): number[] {
    return this.btCache;
  }

  setBeatTimes(times: number[]): void {
    this.btCache = times;
  }

  clearInput(): void {
    this.pressQueue = [];
  }

  multiplier(): number {
    return 1 + Math.min(this.stats.combo, 100) * 0.01;
  }

  /* ---------------------------------------------------------------- */
  /*  Input                                                            */
  /* ---------------------------------------------------------------- */

  queuePress(action: ActionKind, t: number): void {
    if (this.gameOver) return;
    this.pressQueue.push({ action, t });
  }

  private hitstop(ms: number): void {
    this.hitstopUntil = Math.max(this.hitstopUntil, performance.now() + ms);
  }

  private jumpHeightAt(dt: number): number {
    if (dt < 0 || dt > this.tl.jumpAir) return 0;
    const p = dt / this.tl.jumpAir;
    return 4 * this.tl.jumpHeight * p * (1 - p);
  }

  playerCoreAt(t: number): number {
    const p = this.player;
    const jt = t - p.jumpStart;
    if (p.jumpStart > NEG / 2 && jt >= 0 && jt <= this.tl.jumpAir) return this.tl.standCore + this.jumpHeightAt(jt);
    const st = t - p.slideStart;
    if (p.slideStart > NEG / 2 && st >= 0 && st <= this.tl.slideDur) return this.tl.slideCore;
    return this.tl.standCore;
  }

  private startJump(t0: number): void {
    const p = this.player;
    p.jumping = true;
    p.grounded = false;
    p.jumpStart = t0;
    p.jumpBuffer = NEG;
    p.sliding = false;
    p.slideStart = NEG;
    this.audio.playSfx(pick(['jump_1', 'jump_2']), { gain: 0.85, rate: 0.95 + Math.random() * 0.1 });
    this.fx.push({ type: 'dust', at: this.now, x: HIT_X - 6, y: GROUND_Y, dir: -1, seed: Math.random() * 99 });
  }

  private startSlide(t0: number): void {
    const p = this.player;
    p.sliding = true;
    p.slideStart = t0;
    p.slideBuffer = NEG;
    this.audio.playSfx('slide_1', { gain: 0.8, rate: 0.96 + Math.random() * 0.08 });
    this.fx.push({ type: 'dust', at: this.now, x: HIT_X + 16, y: GROUND_Y, dir: -1, seed: Math.random() * 99 });
  }

  private pressJump(t: number): void {
    const p = this.player;
    if (p.grounded && !p.jumping) {
      this.startJump(t);
    } else {
      p.jumpBuffer = t;
    }
  }

  private pressSlide(t: number): void {
    const p = this.player;
    if (p.grounded && !p.jumping) {
      this.startSlide(t);
    } else {
      p.slideBuffer = t;
    }
  }

  private pressSlash(t: number): void {
    const p = this.player;
    p.slashDir = p.slashDir > 0 ? -1 : 1;
    p.slashCount++;
    p.slashStart = t;
    this.audio.playSfx(pick(['slash_1', 'slash_2', 'slash_3']), { gain: 0.9, rate: 0.95 + Math.random() * 0.1 });
    const h = this.jumpHeightAt(t - p.jumpStart);
    this.fx.push({ type: 'slash', at: t, x: HIT_X + 12, y: GROUND_Y - 64 - h, dir: p.slashDir, variant: pick([0, 1, 2]), seed: Math.random() * 99 });
  }

  private pressGuard(t: number): void {
    const p = this.player;
    p.guardStart = t;
    this.audio.playSfx('whoosh_1', { gain: 0.28, rate: 1.35 });
  }

  private pressThrow(t: number, slot: Slot | null): void {
    const p = this.player;
    p.throwStart = t;
    this.audio.playSfx(pick(['throw_1', 'throw_2']), { gain: 0.85, rate: 0.96 + Math.random() * 0.08 });
    const h = this.jumpHeightAt(t - p.jumpStart);
    const fromX = HIT_X + 30;
    const fromY = GROUND_Y - 84 - h;
    if (slot && this.eventsRT[slot.eventIdx].def.type === 'ranged') {
      const def = this.eventsRT[slot.eventIdx].def;
      const arrive = t + DAGGER_FLIGHT;
      const pos = this.rangedTargetPosAt(def, arrive);
      this.flights.push({ at: t, arrive, fromX, fromY, toX: pos.x, toY: pos.y, kind: 'kill', eventIdx: slot.eventIdx });
    } else {
      this.flights.push({ at: t, arrive: t + 0.24, fromX, fromY, toX: fromX + 560, toY: GROUND_Y - 170, kind: 'miss' });
    }
  }

  private rangedTargetPosAt(def: EventDef, at: number): { x: number; y: number } {
    const t = def.t ?? 0;
    const x = HIT_X + (def.form === 'aerial' ? RANGED_AERIAL_OFFSET : RANGED_GROUND_OFFSET) + (t - at) * SPEED;
    const y = def.form === 'aerial' ? GROUND_Y - (def.h ?? 210) - 42 : GROUND_Y - 56;
    return { x, y };
  }

  private findSlot(action: ActionKind, pressT: number): Slot | null {
    let best: Slot | null = null;
    let bestD = this.tl.good + 1e-4;
    for (const s of this.slots) {
      if (!s.armed || s.status !== 'pending' || s.action !== action) continue;
      const d = Math.abs(pressT - s.t);
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /* ---------------------------------------------------------------- */
  /*  Feedback + scoring                                               */
  /* ---------------------------------------------------------------- */

  private pushFeedback(text: string, sub: string, kind: FeedbackItem['kind'], at: number): void {
    this.feedbacks.push({ text, sub, kind, at, id: ++this.feedbackSeq });
    if (this.feedbacks.length > 6) this.feedbacks.splice(0, this.feedbacks.length - 6);
  }

  private gain(
    result: Judgement, basePerfect: number, baseGood: number, offsetMs: number, label: string | null, kind: FeedbackItem['kind'], isBonus = false,
  ): { pts: number; base: number } {
    if (result === 'miss') return { pts: 0, base: 0 };
    this.stats.combo++;
    if (this.stats.combo > this.stats.maxCombo) this.stats.maxCombo = this.stats.combo;
    const mult = this.multiplier();
    const base = result === 'perfect' ? basePerfect : baseGood;
    const pts = Math.round(base * mult);
    this.stats.score += pts;
    if (isBonus) {
      if (result === 'perfect') this.stats.ripostePerfect++;
      else this.stats.riposteGood++;
    } else {
      this.stats.judged++;
      if (result === 'perfect') this.stats.perfect++;
      else this.stats.good++;
    }
    this.comboAt = this.now;
    const absMs = Math.abs(offsetMs);
    const signed = `${offsetMs >= 0 ? '+' : '−'}${absMs} ms`;
    const qual = result === 'perfect' ? 'Perfect' : 'Good';
    if (label) {
      this.pushFeedback(label, `${qual} · ${signed}`, kind, this.now);
    } else {
      this.pushFeedback(result === 'perfect' ? 'PERFECT' : 'GOOD', signed, kind, this.now);
    }
    return { pts, base };
  }

  private addMiss(at: number, label = 'MISS'): void {
    this.stats.miss++;
    this.stats.judged++;
    this.stats.combo = 0;
    this.pushFeedback(label, '', 'miss', at);
  }

  private applyDamage(t: number, source: string): boolean {
    if (this.gameOver) return false;
    const p = this.player;
    if (t < p.invulnUntil) return false;
    this.stats.hp--;
    this.stats.hpLost++;
    this.stats.combo = 0;
    p.invulnUntil = t + this.tl.iframes;
    p.hurtStart = this.now;
    this.damageVignette = 1;
    this.hitFlash = 0.55;
    this.hitFlashColor = '#ff3a2a';
    this.shake = Math.max(this.shake, 10);
    this.hitstop(45);
    this.audio.playSfx(pick(['hurt_1', 'hurt_2', 'hurt_3']), { gain: 1.0, rate: 0.97 + Math.random() * 0.06 });
    this.fx.push({ type: 'ink', at: this.now, x: HIT_X + 6, y: GROUND_Y - 68, seed: Math.random() * 99, color: '#5a1018', size: 0.55, count: 1.15, r0: 13 });
    this.fx.push({ type: 'spark', at: this.now, x: HIT_X + 12, y: GROUND_Y - 70, color: '#ff6a4a', seed: Math.random() * 99, count: 12, size: 0.95 });
    void source;
    if (this.stats.hp <= 0) {
      this.stats.hp = 0;
      this.gameOver = true;
      const sec = this.map.sections[this.sectionIndexAt(this.now)];
      this.deathInfo = {
        progress: clamp(this.now / this.duration, 0, 1),
        sectionTitle: sec.title,
        score: this.stats.score,
        maxCombo: this.stats.maxCombo,
        t: this.now,
      };
      this.audio.stopMusic(0.55);
      this.audio.playSfx('death', { gain: 1.0 });
      this.notifyDeath();
    }
    return true;
  }

  private notifyDeath(): void {
    if (this.gameOver && !this.deathNotified && this.deathInfo) {
      this.deathNotified = true;
      this.hooks.onDeath(this.deathInfo);
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Slot resolution                                                  */
  /* ---------------------------------------------------------------- */

  private performAction(action: ActionKind, t: number, slot: Slot | null): void {
    switch (action) {
      case 'jump': this.pressJump(t); break;
      case 'slide': this.pressSlide(t); break;
      case 'slash': this.pressSlash(t); break;
      case 'guard': this.pressGuard(t); break;
      case 'throw': this.pressThrow(t, slot); break;
    }
  }

  private armSlot(eventIdx: number, sub: number): void {
    for (const s of this.slots) {
      if (s.eventIdx === eventIdx && s.sub === sub && s.status === 'pending') s.armed = true;
    }
  }

  private cancelSlot(eventIdx: number, sub: number): void {
    for (const s of this.slots) {
      if (s.eventIdx === eventIdx && s.sub === sub && s.status === 'pending') {
        s.status = 'cancelled';
        s.armed = false;
      }
    }
  }

  private resolveSlotHit(slot: Slot, pressT: number): void {
    const diff = Math.abs(pressT - slot.t);
    const result: Judgement = diff <= this.tl.perfect + 1e-4 ? 'perfect' : 'good';
    const offsetMs = Math.round((pressT - slot.t) * 1000);
    const ev = this.eventsRT[slot.eventIdx];
    const def = ev.def;
    const sc = this.map.score;
    slot.status = 'hit';

    if (def.type === 'melee') {
      ev.status = 'resolved';
      ev.result = result;
      ev.resolvedAt = pressT;
      ev.killedAt = pressT;
      const g = this.gain(result, sc.perfect, sc.good, offsetMs, null, result);
      const ex = HIT_X + 30 + (def.t! - pressT) * SPEED;
      this.audio.playSfx(pick(['enemy_die', 'enemy_hit_1', 'enemy_hit_2']), { gain: 0.95, rate: 0.96 + Math.random() * 0.08 });
      this.fx.push({ type: 'ink', at: this.now, x: ex, y: GROUND_Y - 76, seed: Math.random() * 99, color: '#1a0a14', size: 0.5, count: 1, r0: 9 });
      this.fx.push({ type: 'shards', at: this.now, x: ex, y: GROUND_Y - 78, seed: Math.random() * 99, count: 7, size: 0.8 });
      this.fx.push({ type: 'spark', at: this.now, x: ex, y: GROUND_Y - 80, color: '#ffcf8a', seed: Math.random() * 99, count: 10, size: 1.0 });
      this.fx.push({ type: 'popup', at: this.now, x: ex + 6, y: GROUND_Y - 128, text: `+${g.pts}`, color: result === 'perfect' ? '#ffe3a0' : '#dfe8f4', count: 22, size: 0.7 });
      this.hitstop(30);
      this.shake = Math.max(this.shake, 4);
      return;
    }

    if (def.type === 'shield') {
      if (slot.sub === 0) {
        ev.stage = 1;
        ev.result = result;
        ev.resolvedAt = pressT;
        ev.brokenAt = pressT;
        const g = this.gain(result, sc.perfect, sc.good, offsetMs, 'BREAK', result);
        this.armSlot(slot.eventIdx, 1);
        const ex = HIT_X + 30 + (def.t! - pressT) * SPEED - 34;
        this.audio.playSfx('shield_hit', { gain: 0.95 });
        this.audio.playSfx(pick(['parry_3', 'parry_4']), { gain: 0.55, rate: 1.05 });
        this.fx.push({ type: 'shards', at: this.now, x: ex, y: GROUND_Y - 80, seed: Math.random() * 99, count: 9, size: 0.9 });
        this.fx.push({ type: 'spark', at: this.now, x: ex, y: GROUND_Y - 86, color: '#ffe2a0', seed: Math.random() * 99, count: 12, size: 1.05 });
        this.fx.push({ type: 'shock', at: this.now, x: ex, y: GROUND_Y - 82, color: '#ffe2a0', r0: 14, r1: 74, size: 0.3 });
        this.fx.push({ type: 'popup', at: this.now, x: ex - 4, y: GROUND_Y - 134, text: `+${g.pts}`, color: '#ffe3a0', count: 22, size: 0.7 });
        this.hitstop(28);
        this.shake = Math.max(this.shake, 4.5);
      } else {
        ev.stage = 2;
        ev.status = 'resolved';
        ev.result = result;
        ev.resolvedAt = pressT;
        ev.killedAt = pressT;
        const g = this.gain(result, sc.perfect, sc.good, offsetMs, 'SHATTER', 'riposte');
        const ex = HIT_X + 30 + (def.followUp! - pressT) * SPEED;
        this.audio.playSfx('shield_break', { gain: 1.0 });
        this.audio.playSfx('enemy_die', { gain: 0.85, delay: 0.02 });
        this.fx.push({ type: 'shards', at: this.now, x: ex - 10, y: GROUND_Y - 84, seed: Math.random() * 99, count: 16, size: 1.15 });
        this.fx.push({ type: 'spark', at: this.now, x: ex - 6, y: GROUND_Y - 84, color: '#ffe2a0', seed: Math.random() * 99, count: 16, size: 1.25 });
        this.fx.push({ type: 'ink', at: this.now, x: ex, y: GROUND_Y - 78, seed: Math.random() * 99, color: '#160a12', size: 0.6, count: 1.1, r0: 11 });
        this.fx.push({ type: 'shock', at: this.now, x: ex - 8, y: GROUND_Y - 84, color: '#ffe8b8', r0: 16, r1: 104, size: 0.38 });
        this.fx.push({ type: 'popup', at: this.now, x: ex, y: GROUND_Y - 144, text: `+${g.pts}`, color: '#ffcf8a', count: 22, size: 0.7 });
        this.hitstop(40);
        this.shake = Math.max(this.shake, 6);
      }
      return;
    }

    if (def.type === 'ranged') {
      ev.status = 'resolved';
      ev.result = result;
      ev.resolvedAt = pressT;
      ev.killedAt = pressT + DAGGER_FLIGHT;
      const g = this.gain(result, sc.perfect, sc.good, offsetMs, null, result);
      const pos = this.rangedTargetPosAt(def, pressT + DAGGER_FLIGHT);
      this.fx.push({ type: 'popup', at: this.now, x: pos.x, y: pos.y - 34, text: `+${g.pts}`, color: result === 'perfect' ? '#ffe3a0' : '#dfe8f4', count: 22, size: 0.7 });
      this.hitstop(25);
      this.shake = Math.max(this.shake, 2.4);
      return;
    }

    if (def.type === 'duelist') {
      if (slot.sub === 0) {
        ev.stage = 1;
        ev.result = result;
        ev.resolvedAt = pressT;
        ev.parriedAt = pressT;
        const g = this.gain(result, sc.perfect, sc.good, offsetMs, 'PARRY', result);
        this.armSlot(slot.eventIdx, 1);
        this.audio.playSfx(pick(['parry_1', 'parry_2', 'parry_3', 'parry_4']), { gain: 0.95, rate: 0.97 + Math.random() * 0.06 });
        const px = HIT_X + 74 + (def.t! - pressT) * SPEED * 0.4;
        const py = GROUND_Y - 94;
        this.fx.push({ type: 'parryStar', at: this.now, x: px, y: py, color: '#fff2c8' });
        this.fx.push({ type: 'spark', at: this.now, x: px, y: py, color: '#ffe2a0', seed: Math.random() * 99, count: 16, size: 1.35 });
        this.fx.push({ type: 'shock', at: this.now, x: px, y: py, color: '#ffe8bc', r0: 12, r1: 82, size: 0.32 });
        this.fx.push({ type: 'popup', at: this.now, x: px + 10, y: py - 42, text: `+${g.pts}`, color: '#ffe3a0', count: 22, size: 0.7 });
        this.hitstop(30);
        this.shake = Math.max(this.shake, 4.2);
        this.hitFlash = Math.max(this.hitFlash, 0.22);
        this.hitFlashColor = '#ffe6b0';
      } else {
        ev.stage = 2;
        ev.status = 'resolved';
        ev.riposteHit = true;
        ev.result = result;
        ev.resolvedAt = pressT;
        ev.killedAt = pressT;
        const g = this.gain(result, sc.ripostePerfect, sc.riposteGood, offsetMs, 'RIPOSTE', 'riposte', true);
        const ex = HIT_X + 30 + (def.riposte! - pressT) * SPEED;
        this.audio.playSfx('slash_heavy', { gain: 0.7 });
        this.audio.playSfx('enemy_die', { gain: 0.9, delay: 0.02 });
        this.fx.push({ type: 'ink', at: this.now, x: ex, y: GROUND_Y - 80, seed: Math.random() * 99, color: '#1c0a14', size: 0.55, count: 1.05, r0: 10 });
        this.fx.push({ type: 'spark', at: this.now, x: ex, y: GROUND_Y - 84, color: '#ffd08a', seed: Math.random() * 99, count: 14, size: 1.15 });
        this.fx.push({ type: 'shards', at: this.now, x: ex, y: GROUND_Y - 86, seed: Math.random() * 99, count: 6, size: 0.7, color: '#d83a3a' });
        this.fx.push({ type: 'popup', at: this.now, x: ex + 4, y: GROUND_Y - 138, text: `+${g.pts}`, color: '#ffcf8a', count: 24, size: 0.75 });
        this.hitstop(36);
        this.shake = Math.max(this.shake, 5.2);
      }
      return;
    }

    if (def.type === 'rival') {
      const k = slot.sub;
      const ex = def.exchanges![k];
      const final = !!ex.final;
      ev.exStatus![k] = 'hit';
      ev.exResult![k] = result;
      ev.exResolvedAt![k] = pressT;
      ev.stage = k + 1;
      ev.result = result;
      ev.resolvedAt = pressT;
      let label: string | null = null;
      let kind: FeedbackItem['kind'] = result === 'perfect' ? 'perfect' : 'good';
      if (final) {
        label = 'FINAL FLASH';
        kind = 'final';
      } else if (ex.action === 'parry') {
        label = 'PARRY';
      } else if (ex.action === 'slash') {
        label = ex.label === 'STRIKE' ? 'STRIKE' : 'RIPOSTE';
        kind = 'riposte';
      } else if (ex.action === 'jump') {
        label = 'EVADE';
        kind = result === 'perfect' ? 'perfect' : 'good';
      } else if (ex.action === 'slide') {
        label = 'DUCK';
        kind = result === 'perfect' ? 'perfect' : 'good';
      }
      const g = this.gain(result, final ? sc.finalPerfect : sc.rivalPerfect, final ? sc.finalGood : sc.rivalGood, offsetMs, label, kind);
      const rx = HIT_X + 252;
      const clashX = HIT_X + 118;
      const clashY = GROUND_Y - 118;
      if (ex.action === 'parry') {
        this.audio.playSfx(pick(['parry_2', 'parry_1', 'parry_4']), { gain: 1.0, rate: final ? 0.9 : 0.96 + Math.random() * 0.06 });
        this.fx.push({ type: 'parryStar', at: this.now, x: clashX + 14, y: clashY, color: '#fff2c8' });
        this.fx.push({ type: 'spark', at: this.now, x: clashX + 14, y: clashY, color: '#ffe2a0', seed: Math.random() * 99, count: 20, size: 1.55 });
        this.fx.push({ type: 'shock', at: this.now, x: clashX + 14, y: clashY, color: '#ffe8bc', r0: 14, r1: 104, size: 0.36 });
        this.hitstop(32);
        this.shake = Math.max(this.shake, 5);
        this.hitFlash = Math.max(this.hitFlash, 0.22);
        this.hitFlashColor = '#ffe6b0';
        this.fx.push({ type: 'popup', at: this.now, x: clashX + 20, y: clashY - 52, text: `+${g.pts}`, color: '#ffe3a0', count: 22, size: 0.7 });
      } else if (ex.action === 'slash') {
        this.audio.playSfx(pick(['slash_heavy', 'blade_wave']), { gain: final ? 1.0 : 0.85 });
        this.audio.playSfx('enemy_die', { gain: final ? 0.9 : 0.7, delay: 0.03 });
        this.fx.push({ type: 'ink', at: this.now, x: rx - 16, y: GROUND_Y - 138, seed: Math.random() * 99, color: final ? '#2a0c14' : '#1c0a14', size: final ? 0.9 : 0.55, count: final ? 1.5 : 1.05, r0: final ? 14 : 10 });
        this.fx.push({ type: 'spark', at: this.now, x: rx - 20, y: GROUND_Y - 140, color: '#ffd08a', seed: Math.random() * 99, count: final ? 30 : 16, size: final ? 1.8 : 1.2 });
        this.fx.push({ type: 'shock', at: this.now, x: rx - 10, y: GROUND_Y - 146, color: '#ffe8b8', r0: 18, r1: final ? 190 : 116, size: final ? 0.6 : 0.4 });
        this.fx.push({ type: 'popup', at: this.now, x: rx - 118, y: GROUND_Y - 182, text: `+${g.pts}`, color: '#ffcf8a', count: final ? 30 : 24, size: 0.8 });
        this.hitstop(final ? 45 : 36);
        this.shake = Math.max(this.shake, final ? 12 : 6);
        if (final) {
          ev.finalHit = true;
          this.finalHitAt = pressT;
          this.finalFlash = 1;
          this.hitFlash = 1;
          this.hitFlashColor = '#fff2cf';
          this.audio.playSfx('chime_1', { gain: 0.85 });
          this.audio.playSfx('blade_wave', { gain: 0.9, delay: 0.04 });
        }
      } else if (ex.action === 'jump') {
        this.audio.playSfx('whoosh_1', { gain: 0.6, rate: 1.2 });
        this.fx.push({ type: 'spark', at: this.now, x: HIT_X + 30, y: GROUND_Y - 20, color: '#ffb878', seed: Math.random() * 99, count: 10, size: 1.0 });
        this.hitstop(25);
        this.shake = Math.max(this.shake, 2.4);
        this.fx.push({ type: 'popup', at: this.now, x: HIT_X + 80, y: GROUND_Y - 190, text: `+${g.pts}`, color: '#ffe3a0', count: 22, size: 0.7 });
      } else if (ex.action === 'slide') {
        this.audio.playSfx('dodge_1', { gain: 0.8, rate: 1.1 });
        this.fx.push({ type: 'spark', at: this.now, x: HIT_X + 40, y: GROUND_Y - 80, color: '#ffcf8a', seed: Math.random() * 99, count: 12, size: 1.0 });
        this.fx.push({ type: 'dust', at: this.now, x: HIT_X - 10, y: GROUND_Y, dir: -1, seed: Math.random() * 99 });
        this.hitstop(25);
        this.shake = Math.max(this.shake, 2.4);
        this.fx.push({ type: 'popup', at: this.now, x: HIT_X + 80, y: GROUND_Y - 130, text: `+${g.pts}`, color: '#ffe3a0', count: 22, size: 0.7 });
      }
      this.checkRivalDone(ev, pressT);
    }
  }

  private resolveSlotMiss(slot: Slot): void {
    const ev = this.eventsRT[slot.eventIdx];
    const def = ev.def;
    const sc = this.map.score;
    void sc;
    if (slot.bonus) {
      slot.status = 'expired';
      if (def.type === 'duelist' && ev.status !== 'failed') {
        ev.status = 'resolved';
        ev.riposteHit = false;
        ev.resolvedAt = slot.t + this.tl.good;
      }
      return;
    }
    slot.status = 'miss';
    const failT = slot.t + this.tl.good;

    if (def.type === 'ranged') {
      ev.status = 'failed';
      ev.result = 'miss';
      ev.resolvedAt = failT;
      ev.boltAt = failT;
      ev.boltHitAt = failT + BOLT_FLIGHT;
      this.addMiss(failT);
      this.pendingHits.push({ at: failT + BOLT_FLIGHT, eventIdx: slot.eventIdx });
      return;
    }

    if (def.type === 'rival') {
      const k = slot.sub;
      ev.exStatus![k] = 'miss';
      ev.exResult![k] = 'miss';
      ev.exResolvedAt![k] = failT;
      ev.stage = k + 1;
      ev.result = 'miss';
      ev.resolvedAt = failT;
      this.addMiss(failT);
      this.applyDamage(failT, 'rival');
      if (!this.gameOver) {
        // rival strike feedback
        const ex = def.exchanges![k];
        this.fx.push({ type: 'spark', at: this.now, x: HIT_X + 60, y: GROUND_Y - 96, color: '#ff8a6a', seed: Math.random() * 99, count: 12, size: 1.2 });
        void ex;
      }
      this.checkRivalDone(ev, failT);
      return;
    }

    if (def.type === 'duelist') {
      ev.status = 'failed';
      ev.result = 'miss';
      ev.resolvedAt = failT;
      ev.struckAt = failT;
      this.cancelSlot(slot.eventIdx, 1);
      this.addMiss(failT);
      this.applyDamage(failT, 'duelist');
      return;
    }

    if (def.type === 'shield') {
      if (slot.sub === 0) {
        ev.status = 'failed';
        ev.result = 'miss';
        ev.resolvedAt = failT;
        ev.struckAt = failT;
        this.cancelSlot(slot.eventIdx, 1);
      } else {
        ev.stage = 2;
        ev.status = 'failed';
        ev.result = 'miss';
        ev.resolvedAt = failT;
        ev.struckAt = failT;
      }
      this.addMiss(failT);
      this.applyDamage(failT, 'shield');
      return;
    }

    if (def.type === 'melee') {
      ev.status = 'failed';
      ev.result = 'miss';
      ev.resolvedAt = failT;
      ev.struckAt = failT;
      this.addMiss(failT);
      this.applyDamage(failT, 'melee');
    }
  }

  private checkRivalDone(ev: EventRT, time: number): void {
    if (!ev.exStatus) return;
    if (ev.defeatedAt === undefined && ev.exStatus.every((s) => s !== 'pending')) {
      ev.defeatedAt = time;
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Update                                                           */
  /* ---------------------------------------------------------------- */

  update(now: number, fftIn?: FftBands): void {
    if (this.gameOver) {
      // keep visuals breathing gently after death
      this.beatPulse = 0;
      return;
    }
    this.now = now;
    this.fft = fftIn ?? this.audio.getFft();
    this.beatPulse = this.beatPulseAt(now);

    // section / banner tracking
    const si = this.sectionIndexAt(now);
    if (si !== this.sectionIdx) {
      if (si > this.sectionIdx) {
        this.bannerStart = this.sectionIdx < 0 ? 0.45 : Math.max(now, this.map.sections[si].start + 0.03);
      }
      this.sectionIdx = si;
    }

    // 1) presses (ordered by timestamp as delivered)
    const q = this.pressQueue;
    this.pressQueue = [];
    for (const pr of q) {
      if (now - pr.t > 0.38) continue; // stale (pre-pause or delayed)
      const slot = this.findSlot(pr.action, pr.t);
      this.performAction(pr.action, pr.t, slot);
      if (slot) this.resolveSlotHit(slot, pr.t);
      if (this.gameOver) break;
    }
    if (this.gameOver) return this.endUpdate();

    // 2) player motion completion (landing, slide end, buffered inputs)
    this.updatePlayerMotion(now);
    if (this.gameOver) return this.endUpdate();

    // 3) slot expiry
    for (const s of this.slots) {
      if (s.armed && s.status === 'pending' && now > s.t + this.tl.good) {
        this.resolveSlotMiss(s);
        if (this.gameOver) return this.endUpdate();
      }
    }

    // 4) obstacles
    this.resolveObstacles(now);
    if (this.gameOver) return this.endUpdate();

    // 5) rings
    this.collectRings(now);

    // 6) flights
    this.updateFlights(now);

    // 7) pending hits (enemy bolts reaching the player)
    for (const h of this.pendingHits) {
      if (!h.done && now >= h.at) {
        h.done = true;
        const from = this.boltOrigin(h.eventIdx);
        this.fx.push({ type: 'spark', at: this.now, x: HIT_X + 4, y: GROUND_Y - 68, color: '#ff8a4a', seed: Math.random() * 99, count: 10, size: 1.1 });
        void from;
        this.applyDamage(h.at, 'bolt');
        if (this.gameOver) return this.endUpdate();
      }
    }

    this.endUpdate();
  }

  private endUpdate(): void {
    const now = this.now;
    const frozen = performance.now() < this.hitstopUntil;
    const dt = frozen ? 0 : clamp(now - this.prevNow, 0, 0.1);
    this.prevNow = now;
    // decay screen state
    this.damageVignette = Math.max(0, this.damageVignette - dt * 1.9);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
    this.finalFlash = Math.max(0, this.finalFlash - dt * (this.finalFlash > 0.85 ? 0.7 : 1.6));
    this.shake = Math.max(0, this.shake - dt * (this.shake * 7 + 1.5));
    this.displayScore += (this.stats.score - this.displayScore) * (dt > 0 ? Math.min(1, dt * 13) : 0);
    if (Math.abs(this.stats.score - this.displayScore) < 1) this.displayScore = this.stats.score;
    // cleanup
    if (this.fx.length) this.fx = this.fx.filter((f) => now - f.at < 2.1);
    if (this.feedbacks.length) this.feedbacks = this.feedbacks.filter((f) => now - f.at < 1.7);
    if (this.flights.length) this.flights = this.flights.filter((f) => now < f.arrive + 0.16);
    if (this.pendingHits.length) this.pendingHits = this.pendingHits.filter((h) => !h.done || now < h.at + 0.5);
    // notify death once
    this.notifyDeath();
  }

  private updatePlayerMotion(now: number): void {
    const p = this.player;
    const tl = this.tl;
    if (p.jumping) {
      const landT = p.jumpStart + tl.jumpAir;
      if (now >= landT) {
        p.jumping = false;
        p.grounded = true;
        if (now - landT < 0.22) {
          this.audio.playSfx(pick(['land_1', 'land_2']), { gain: 0.7, rate: 0.96 + Math.random() * 0.08 });
          this.fx.push({ type: 'dust', at: this.now, x: HIT_X, y: GROUND_Y, dir: -1, seed: Math.random() * 99 });
        }
        if (p.jumpBuffer > NEG / 2 && now - p.jumpBuffer <= 0.22) {
          p.jumpBuffer = NEG;
          this.startJump(landT);
        } else if (p.slideBuffer > NEG / 2 && now - p.slideBuffer <= 0.22) {
          p.slideBuffer = NEG;
          this.startSlide(landT);
        }
      }
    }
    if (p.sliding) {
      if (now >= p.slideStart + tl.slideDur) p.sliding = false;
    }
    // expire old buffers
    if (p.jumpBuffer > NEG / 2 && now - p.jumpBuffer > 0.25) p.jumpBuffer = NEG;
    if (p.slideBuffer > NEG / 2 && now - p.slideBuffer > 0.25) p.slideBuffer = NEG;
  }

  private resolveObstacles(now: number): void {
    const p = this.player;
    const tl = this.tl;
    const sc = this.map.score;
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'obstacle' || ev.status !== 'pending') continue;
      const t = ev.def.t!;
      if (now < t) continue;
      const kind = ev.def.kind ?? 'spikes';
      const x = HIT_X;
      if (kind === 'beam') {
        const st = t - p.slideStart;
        const clear = p.slideStart > NEG / 2 && st >= -0.001 && st <= tl.slideDur + 0.001;
        if (clear) {
          const center = p.slideStart + tl.slideDur / 2;
          const diff = t - center;
          const result: Judgement = Math.abs(diff) <= OBSTACLE_PERFECT ? 'perfect' : 'good';
          const offsetMs = Math.round((p.slideStart - (t - tl.slideDur / 2)) * 1000);
          ev.status = 'resolved';
          ev.result = result;
          ev.resolvedAt = t;
          const g = this.gain(result, sc.obstaclePerfect, sc.obstacleGood, offsetMs, null, result);
          this.fx.push({ type: 'spark', at: this.now, x: x + 20, y: GROUND_Y - 20, color: '#ffcf8a', seed: Math.random() * 99, count: 6, size: 0.8 });
          this.fx.push({ type: 'dust', at: this.now, x: x - 6, y: GROUND_Y, dir: -1, seed: Math.random() * 99 });
          this.fx.push({ type: 'popup', at: this.now, x: x + 10, y: GROUND_Y - 130, text: `+${g.pts}`, color: result === 'perfect' ? '#ffe3a0' : '#dfe8f4', count: 22, size: 0.7 });
        } else {
          ev.status = 'failed';
          ev.result = 'miss';
          ev.resolvedAt = t;
          this.addMiss(t);
          this.applyDamage(t, 'beam');
          if (this.gameOver) return;
        }
        continue;
      }
      // jump-type hazards (flame, spikes, gap)
      const jt = t - p.jumpStart;
      const h = p.jumpStart > NEG / 2 && jt >= 0 && jt <= tl.jumpAir ? this.jumpHeightAt(jt) : 0;
      const need = kind === 'gap' ? 8 : 26;
      const clear = p.jumpStart > NEG / 2 && jt >= 0 && jt <= tl.jumpAir && h >= need;
      if (clear) {
        const diff = t - (p.jumpStart + tl.jumpAir / 2);
        const result: Judgement = Math.abs(diff) <= OBSTACLE_PERFECT ? 'perfect' : 'good';
        const offsetMs = Math.round((p.jumpStart - (t - tl.jumpAir / 2)) * 1000);
        ev.status = 'resolved';
        ev.result = result;
        ev.resolvedAt = t;
        const g = this.gain(result, sc.obstaclePerfect, sc.obstacleGood, offsetMs, null, result);
        const px = kind === 'gap' ? x : HIT_X + 30;
        this.fx.push({ type: 'spark', at: this.now, x: px, y: GROUND_Y - 110 - h, color: '#ffe2a0', seed: Math.random() * 99, count: 7, size: 0.8 });
        this.fx.push({ type: 'popup', at: this.now, x: px + 14, y: GROUND_Y - 160 - h, text: `+${g.pts}`, color: result === 'perfect' ? '#ffe3a0' : '#dfe8f4', count: 22, size: 0.7 });
      } else {
        ev.status = 'failed';
        ev.result = 'miss';
        ev.resolvedAt = t;
        this.addMiss(t);
        const hurt = this.applyDamage(t, kind);
        if (kind === 'gap') {
          p.fallStart = this.now;
          this.audio.playSfx('armor_crash', { gain: 0.45, rate: 1.3 });
        }
        if (hurt) {
          this.fx.push({ type: 'ink', at: this.now, x: x + 30, y: GROUND_Y - 30, seed: Math.random() * 99, color: '#1a0a12', size: 0.45, count: 0.9, r0: 10 });
        }
        if (this.gameOver) return;
      }
    }
  }

  private collectRings(now: number): void {
    const sc = this.map.score;
    for (const r of this.ringsRT) {
      if (r.collected || r.missed) continue;
      if (now < r.def.t) continue;
      if (now - r.def.t > 0.3) {
        // stale ring (e.g. after a long frame hitch) — never auto-collect from the past
        r.missed = true;
        continue;
      }
      const core = this.playerCoreAt(r.def.t);
      if (Math.abs(core - r.def.h) <= this.tl.ringTol) {
        r.collected = true;
        this.stats.rings++;
        const pts = Math.round(sc.ring * this.multiplier());
        this.stats.score += pts;
        const y = GROUND_Y - r.def.h;
        this.fx.push({ type: 'ringBurst', at: this.now, x: HIT_X, y, seed: Math.random() * 99, color: '#ffe3a0' });
        this.fx.push({ type: 'popup', at: this.now, x: HIT_X + 22, y: y - 26, text: `+${pts}`, color: '#ffe2a0', count: 17, size: 0.55 });
        this.ringSfxCounter++;
        const name = this.ringSfxCounter % 4 === 0 ? 'chime_1' : this.ringSfxCounter % 2 === 0 ? 'coin_2' : 'coin_1';
        this.audio.playSfx(name, { gain: name === 'chime_1' ? 0.36 : 0.42, rate: 1.06 + Math.random() * 0.12 });
      } else {
        r.missed = true;
      }
    }
  }

  private updateFlights(now: number): void {
    for (const f of this.flights) {
      if (f.done || now < f.arrive) continue;
      f.done = true;
      if (f.kind === 'kill' && f.eventIdx !== undefined) {
        const ev = this.eventsRT[f.eventIdx];
        const isGround = ev.def.form === 'ground';
        const y = f.toY;
        this.audio.playSfx('dagger_hit', { gain: 0.95, rate: 0.96 + Math.random() * 0.08 });
        this.audio.playSfx('enemy_die', { gain: 0.7, delay: 0.03 });
        this.fx.push({ type: 'spark', at: this.now, x: f.toX, y, color: '#ffe2a0', seed: Math.random() * 99, count: 14, size: 1.2 });
        this.fx.push({ type: 'shards', at: this.now, x: f.toX, y, seed: Math.random() * 99, count: isGround ? 6 : 10, size: 0.9, color: ev.def.form === 'aerial' ? '#cdb8ff' : '#d83a3a' });
        this.fx.push({ type: 'ink', at: this.now, x: f.toX, y, seed: Math.random() * 99, color: '#160a18', size: 0.5, count: 0.95, r0: 9 });
        this.fx.push({ type: 'shock', at: this.now, x: f.toX, y, color: '#ffe8bc', r0: 10, r1: 68, size: 0.3 });
      }
    }
  }

  private boltOrigin(eventIdx: number): { x: number; y: number } {
    const ev = this.eventsRT[eventIdx];
    if (!ev) return { x: HIT_X + 400, y: GROUND_Y - 120 };
    const t = ev.def.t ?? 0;
    const fireT = ev.boltAt ?? t;
    const pos = this.rangedTargetPosAt(ev.def, fireT);
    return pos;
  }

  /* ---------------------------------------------------------------- */
  /*  Results                                                          */
  /* ---------------------------------------------------------------- */

  accuracy(): number {
    const st = this.stats;
    if (st.requiredTotal <= 0) return 100;
    const acc = ((st.perfect + 0.65 * st.good) / st.requiredTotal) * 100;
    return Math.round(clamp(acc, 0, 100) * 10) / 10;
  }

  buildResults(finalTime?: number): Results {
    const st = { ...this.stats };
    const acc = this.accuracy();
    const order: RankLetter[] = ['S', 'A', 'B', 'C'];
    let rank: RankLetter = 'C';
    for (const r of order) {
      const cfg = this.map.rank[r];
      if (acc >= cfg.minAccuracy && st.miss <= cfg.maxMisses && st.hp >= cfg.minHp) {
        rank = r;
        break;
      }
    }
    return {
      ...st,
      accuracy: acc,
      rank,
      rankTitle: this.map.rank[rank].title,
      duration: this.duration,
      timePlayed: finalTime ?? this.now,
      hitless: st.hpLost === 0,
      fullCombo: st.miss === 0,
    };
  }

  /* ---------------------------------------------------------------- */
  /*  Rendering                                                        */
  /* ---------------------------------------------------------------- */

  playerView(): PlayerView {
    const p = this.player;
    return {
      jumpStart: p.jumpStart, slideStart: p.slideStart, slashStart: p.slashStart, throwStart: p.throwStart,
      guardStart: p.guardStart, hurtStart: p.hurtStart, invulnUntil: p.invulnUntil, slashDir: p.slashDir,
      jumpAir: this.tl.jumpAir, jumpHeight: this.tl.jumpHeight, slideDur: this.tl.slideDur,
      dead: this.gameOver,
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const now = this.now;
    const pal = this.currentPalette(now);
    const stormFlash = stormFlashAt(this.map.sections[this.sectionIndexAt(now)].palette, now);
    const env: SceneEnv = { ctx, t: now, pal, fft: this.fft, beatPulse: this.beatPulse, speed: SPEED, stormFlash };

    ctx.save();
    drawBackground(env);

    // camera punch (world layers only)
    let sx = 0, sy = 0;
    if (this.shake > 0.12) {
      const k = Math.floor(now * 95);
      sx = (hash(k * 1.7) - 0.5) * this.shake * 2.1;
      sy = (hash(k * 3.1 + 5) - 0.5) * this.shake * 1.5;
    }
    ctx.save();
    ctx.translate(sx, sy);

    // gap cuts in ground
    const gaps: { x: number; w: number }[] = [];
    for (const ev of this.eventsRT) {
      if (ev.def.type === 'obstacle' && ev.def.kind === 'gap') {
        const x = HIT_X + (ev.def.t! - now) * SPEED;
        if (x > -260 && x < W + 260) gaps.push({ x, w: ((ev.def.gap ?? 0.4) * SPEED) / 2 });
      }
    }
    drawGround(env, gaps, this.beatPulse);

    // rings
    for (const r of this.ringsRT) {
      if (r.collected || r.missed) continue;
      const dt = r.def.t - now;
      if (dt < -0.04 || dt > 3.6) continue;
      const x = HIT_X + dt * SPEED;
      if (x > W + 44) continue;
      drawRing(ctx, r.def, x, now, pal, this.fft, this.beatPulse);
    }

    // obstacles
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'obstacle') continue;
      const dt = ev.def.t! - now;
      if (dt < -2.6 || dt > 3.6) continue;
      const x = HIT_X + dt * SPEED;
      drawObstacle(ctx, ev.def, x, now, pal, this.fft, this.beatPulse, ev as unknown as ObstacleView);
    }

    // melee / shield / duelist
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'melee' && ev.def.type !== 'shield' && ev.def.type !== 'duelist') continue;
      const dt = ev.def.t! - now;
      if (dt < -3.4 || dt > 3.6) continue;
      let x = HIT_X + 28 + dt * SPEED;
      // defeated enemies dissolve where they fell instead of drifting off-screen with the scroll
      const deadNow = ev.status === 'resolved' && ev.killedAt !== undefined && now >= ev.killedAt;
      const retreating = ev.def.type === 'duelist' && ev.status === 'resolved' && ev.riposteHit === false;
      if (deadNow || retreating) {
        const baseT = ev.killedAt ?? ev.resolvedAt;
        x = HIT_X + 28 + (ev.def.t! - baseT) * SPEED;
      }
      drawEnemy(ctx, ev.def, ev as unknown as EnemyView, x, now, pal, this.fft, this.beatPulse);
    }

    // ranged
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'ranged') continue;
      const dt = ev.def.t! - now;
      if (dt < -3.9 || dt > 3.6) continue;
      drawRanged(ctx, ev.def, ev as unknown as EnemyView, now, pal, this.fft, this.beatPulse);
    }

    // rivals
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'rival') continue;
      const rv = {
        tStart: ev.def.tStart!, tEnd: ev.def.tEnd!,
        exchanges: ev.def.exchanges as RivalExView[],
        exStatus: ev.exStatus!, exResult: ev.exResult!, exResolvedAt: ev.exResolvedAt!,
        defeatedAt: ev.defeatedAt, finalHit: ev.finalHit,
      };
      drawRival(ctx, now, ev.def.variant ?? 1, rv, pal, this.fft, this.beatPulse);
    }

    // enemy bolts
    for (const ev of this.eventsRT) {
      if (ev.def.type !== 'ranged' || ev.boltAt === undefined || ev.boltHitAt === undefined) continue;
      if (now < ev.boltAt - 0.02 || now > ev.boltHitAt + 0.04) continue;
      const from = this.boltOrigin(this.eventsRT.indexOf(ev));
      drawBolt(ctx, from.x, from.y, now, ev.boltAt, ev.boltHitAt - ev.boltAt, pal);
    }

    // thrown daggers
    drawFlights(ctx, this.flights, now, pal);

    // swordsman
    drawPlayer(ctx, now, this.playerView(), pal, this.fft, this.beatPulse);

    // particles & bursts
    drawEffects(ctx, this.fx, now, pal, this.fft);

    // rival final flash cinematic
    if (this.finalHitAt > NEG / 2) drawFinalFlash(ctx, now, this.finalHitAt, pal);

    // weather
    drawWeather(env);

    ctx.restore(); // camera punch

    // full-screen overlays
    drawScreenOverlays(ctx, {
      damage: this.damageVignette,
      hitFlash: this.hitFlash,
      hitFlashColor: this.hitFlashColor,
      finalFlash: this.finalFlash,
      lowHp: this.stats.hp === 1 && !this.gameOver ? 1 : 0,
      time: now,
    });

    // HUD
    drawHud(ctx, {
      now,
      duration: this.duration,
      sections: this.map.sections,
      prompts: this.map.prompts,
      hp: this.stats.hp,
      maxHp: MAX_HP,
      score: this.stats.score,
      displayScore: this.displayScore,
      combo: this.stats.combo,
      mult: this.multiplier(),
      comboAt: this.comboAt,
      sectionIdx: Math.max(0, this.sectionIdx),
      bannerStart: this.bannerStart,
      feedbacks: this.feedbacks,
      pal,
      fftHigh: this.fft.high,
      beatPulse: this.beatPulse,
      finalBlowT: this.map.meta.finalBlow.t,
      finalDone: this.finalHitAt > NEG / 2,
      showHints: true,
    });
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Attract / title scene                                              */
/* ------------------------------------------------------------------ */

export function renderAttract(ctx: CanvasRenderingContext2D, t: number, fft: FftBands): void {
  const pal = PALETTES.dawn;
  const pulse = 0.4 + 0.35 * Math.max(0, Math.sin(t * 2.4));
  const env: SceneEnv = { ctx, t, pal, fft, beatPulse: pulse, speed: 170, stormFlash: 0 };
  ctx.save();
  drawBackground(env);
  drawGround(env, [], pulse);
  // rings drifting by for the hero to chase
  const ringDefs = [
    { id: 'a1', t: t + 1.7, h: 62, kind: 'ember', beat: 0 },
    { id: 'a2', t: t + 2.0, h: 62, kind: 'ember', beat: 0 },
    { id: 'a3', t: t + 2.3, h: 62, kind: 'ember', beat: 0 },
  ];
  for (const r of ringDefs) {
    const x = 610 + (r.t - t) * 170;
    if (x < W + 30) drawRing(ctx, r, x, t, pal, fft, pulse);
  }
  // hero running near centre-right
  ctx.save();
  ctx.translate(316, 0);
  const cyc = t % 4.4;
  const pv: PlayerView = {
    jumpStart: NEG, slideStart: NEG,
    slashStart: cyc < 0.26 ? t - cyc : NEG,
    throwStart: NEG, guardStart: NEG, hurtStart: NEG, invulnUntil: NEG,
    slashDir: 1, jumpAir: 0.68, jumpHeight: 150, slideDur: 0.52, dead: false, attract: false,
  };
  drawPlayer(ctx, t, pv, pal, fft, pulse);
  ctx.restore();
  drawWeather({ ...env, speed: 170 }, 6);
  ctx.restore();
  drawScreenOverlays(ctx, { damage: 0, hitFlash: 0, hitFlashColor: '#000000', finalFlash: 0, lowHp: 0, time: t });
}

export { MAX_HP, DAGGER_FLIGHT };
export type { ExchangeDef };
