import type { Action, Chart, Impact, Ledge, Note } from './types';
import type { Sound } from './sound';

export const X = 284,
  Y = 526,
  SPEED = 500,
  LEAD = 1.72;
export const color: Record<Action, string> = {
  jump: '#ffde82',
  slide: '#83d8fa',
  slash: '#ff916a',
  parry: '#ffe367',
  throw: '#d6afff',
};
export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const clock = (t: number) =>
  Math.floor(Math.max(0, t) / 60) + ':' + String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0');
const perfect = 0.095,
  good = 0.177;
const motion = (a: Action) => a === 'jump' || a === 'slide';
type Judgement = 'Perfect' | 'Good' | 'Miss' | 'Skip';
type Outcome = { t: number; grade: Judgement };
export class Run {
  now = 0;
  chapter = 0;
  hp = 4;
  invincible = -1;
  combo = 0;
  best = 0;
  score = 0;
  perfect = 0;
  good = 0;
  miss = 0;
  collected = 0;
  counters = 0;
  charge = 0;
  rushUntil = -1;
  path?: Ledge;
  private launch?: Ledge;
  private holding = false;
  routes = 0;
  sky = 0;
  steel = 0;
  sealsWon = 0;
  sealsSpent = 0;
  power?: { name: string; t: number };
  route?: { high: boolean; fork: Ledge; time: number };
  private taken = new Set<number>();
  private selectPath(ledge: Ledge, high: boolean, t: number) {
    if (this.taken.has(ledge.id)) return;
    this.taken.add(ledge.id);
    this.route = { high, fork: ledge, time: t };
    if (!high) return;
    this.path = ledge;
    this.routes++;
    for (const n of ledge.sky) {
      this.chart.events[n.id] = n;
      // Lift existing pickup lines along the aerial variants of shield duels.
      if (n.kind === 'vault') {
        for (const ring of this.chart.rings) {
          const p = (ring.t - n.t) / n.span;
          if (p > 0 && p < 1) ring.h = 72 + 4 * p * (1 - p) * n.height!;
        }
      }
    }
    this.sound.play('whoosh_1', 0.41);
  }
  releaseJump(t: number) {
    this.checkHold(t);
    this.holding = false;
  }
  private checkHold(t: number) {
    if (!this.launch || !this.moving || t - this.moving.t < 0.165) return;
    this.selectPath(this.launch, this.holding, t);
    this.launch = undefined;
  }
  ringIndex = 0;
  freeze = -1;
  flash = -1;
  hurt = -1;
  moving?: { action: Action; t: number; length: number; height: number };
  attack?: { action: Action; t: number };
  effects: Impact[] = [];
  report?: { grade: Judgement; t: number; ms: number; kind: string };
  outcome: (Outcome | undefined)[] = [];
  ringHits: boolean[] = [];
  required: number;
  steps: Note[];
  constructor(
    public chart: Chart,
    private sound: Sound,
  ) {
    // A run owns a view of the chart. Restarts always begin at the root.
    this.chart = { ...chart, events: chart.events.slice(), rings: chart.rings.map((r) => ({ ...r })) };
    this.ringCount = chart.rings.length;
    this.required = chart.events.filter((n) => n.kind !== 'riposte').length;
    this.steps = chart.events.filter((n) => n.kind === 'step');
  }
  rehearsing = false;
  from = 0;
  ringCount: number;
  rehearse(index: number) {
    this.rehearsing = true;
    this.chapter = index;
    this.from = this.chart.chapters[index].start;
    this.now = this.from;
    for (const n of this.chart.events)
      if (n.t < this.from) this.outcome[n.id] = { grade: 'Skip', t: this.from - 6 };
    this.required = this.chart.events.filter((n) => n.t >= this.from && n.kind !== 'riposte').length;
    this.ringIndex = this.chart.rings.filter((r) => r.t < this.from).length;
    this.ringCount -= this.ringIndex;
    if (index >= 11) {
      this.sky = 3;
      this.steel = 3;
    }
  }
  get accuracy() {
    return ((this.perfect + 0.65 * this.good) * 100) / this.required;
  }
  get rank() {
    return this.accuracy >= 95 && this.hp >= 2
      ? 'S'
      : this.accuracy >= 83
        ? 'A'
        : this.accuracy >= 68
          ? 'B'
          : 'C';
  }
  get visualTime() {
    return this.now < this.freeze ? this.flash : this.now;
  }
  get section() {
    return this.chart.chapters[this.chapter];
  }
  get victory() {
    return this.now >= this.chart.duration && this.hp > 0;
  }
  get dead() {
    return this.hp <= 0;
  }
  // Steps are defined in world coordinates. The camera follows each rise.
  height(t: number) {
    let elevation = 0;
    for (const n of this.steps) if (t > n.t + n.span / 2) elevation += 42;
    const reset = this.chart.chapters[10].start;
    return elevation * (1 - clamp((t - reset + 1) / 1.8));
  }
  cameraHeight(t: number) {
    // Blend the camera across the leap, without smoothing the actual step.
    let h = this.height(t);
    for (const n of this.steps) {
      const f = (t - n.t) / n.span;
      if (f > 0 && f < 1) h += 42 * (f * f * (3 - 2 * f) - (f > 0.5 ? 1 : 0));
    }
    return h;
  }
  motionAt(t: number) {
    const m = this.moving;
    const path = this.path;
    if (path && t >= path.start && t < path.end + 0.37) {
      const fall = clamp((t - path.end) / 0.37);
      return { jump: path.lift * (1 - fall * fall), slide: false, ledge: fall === 0 };
    }
    if (!m || t < m.t || t >= Math.max(m.t + m.length, path?.start ?? 0))
      return { jump: 0, slide: false };
    const f = (t - m.t) / m.length;
    if (path && t < path.start && m.action === 'jump' && f > 0.5) {
      const u = clamp((t - m.t - m.length * 0.5) / Math.max(0.015, path.start - m.t - m.length * 0.5));
      return { jump: m.height - (m.height - path.lift) * u * u, slide: false };
    }
    return { jump: m.action === 'jump' ? 4 * m.height * f * (1 - f) : 0, slide: m.action === 'slide' };
  }
  press(action: Action, t: number) {
    if (this.dead || this.victory) return;
    let note: Note | undefined,
      d = good;
    for (const n of this.chart.events) {
      if (n.t > t + good) break;
      const spend =
        n.choice && ((action === 'jump' && this.sky > 0) || (action === 'parry' && this.steel > 0));
      if ((n.action !== action && !spend) || this.outcome[n.id] || Math.abs(n.t - t) > d) continue;
      if (n.parent !== undefined && !this.success(n.parent)) continue;
      if (n.kind === 'air' && !this.motionAt(t).jump) continue;
      note = n;
      d = Math.abs(n.t - t);
    }
    if (note?.choice && action !== note.action) {
      if (action === 'jump') {
        this.sky--;
        this.moving = { action, t, length: 0.46, height: 154 };
        this.power = { name: 'Skyfall', t };
        this.sound.play('blade_wave');
      } else {
        this.steel--;
        this.power = { name: 'Reversal', t };
        this.sound.play('parry_4');
      }
      this.sealsSpent++;
      this.attack = { action: 'slash', t };
      this.score += 700;
      this.effects.push({ type: 'break', t, x: X + 132, y: Y - 128, count: 30, color: '#ffdf75' });
      this.resolve(note, t, d <= perfect ? 'Perfect' : 'Good');
      return;
    }
    if (motion(action)) {
      if (!note && this.moving && t < this.moving.t + this.moving.length - 0.05) return;
      if (this.path && this.path.end > t) return;
      this.holding = action === 'jump';
      this.launch = note ? this.chart.ledges.find((l) => l.id === note!.id) : undefined;
      this.moving = { action, t, length: note?.span ?? 0.58, height: note?.height ?? 160 };
      this.sound.play(action === 'jump' ? 'jump_1' : 'slide_1');
    } else {
      this.attack = { action, t };
      if (action === 'slash') this.sound.play('slash_' + (1 + (this.combo % 3)), 0.64);
      if (action === 'throw') this.sound.play('throw_' + (1 + (this.combo % 2)));
      if (action === 'parry' && !note) this.sound.play('whoosh_1');
    }
    if (note) this.resolve(note, t, d <= perfect ? 'Perfect' : 'Good');
  }
  success(i: number) {
    const result = this.outcome[i]?.grade;
    return result === 'Perfect' || result === 'Good';
  }
  private resolve(n: Note, t: number, grade: Judgement) {
    this.outcome[n.id] = { t, grade };
    if (grade === 'Skip') return;
    this.report = { grade, t, ms: Math.round((t - n.t) * 1000), kind: n.kind };
    if (grade === 'Miss') {
      this.miss++;
      this.combo = 0;
      this.charge = 0;
      if (t >= this.invincible) {
        this.hurt = t;
        this.invincible = t + 1.05;
        if (!this.rehearsing) this.hp--;
        this.sound.play('hurt_' + (1 + (this.hp % 3)));
        this.effects.push({ type: 'hit', x: X, y: Y - 88, color: '#ff6749', count: 14, t });
      }
      // A missed break costs one life. Count the unreachable second strike in accuracy.
      if (n.kind === 'shield') {
        this.outcome[n.id + 1] = { t, grade: 'Skip' };
        this.miss++;
      }
      return;
    }
    const fork = this.route;
    if (fork && fork.fork.trial === n.id && n.chapter < 11) {
      if (fork.high) this.sky++;
      else this.steel++;
      this.sealsWon++;
      this.power = { name: fork.high ? 'Sky seal' : 'Steel seal', t };
      this.sound.play('item_get', 0.39);
    }
    const bonus = n.kind === 'riposte',
      hard = ['guard', 'strike', 'final', 'air', 'finish'].includes(n.kind);
    if (bonus) this.counters++;
    else if (grade === 'Perfect') this.perfect++;
    else this.good++;
    if (n.action === 'parry') {
      this.charge = grade === 'Perfect' ? this.charge + 1 : 0;
      if (this.charge === 3) {
        this.charge = 0;
        this.rushUntil = t + 4;
        this.sound.play('gem_1', 0.7);
      }
    }
    this.combo++;
    this.best = Math.max(this.combo, this.best);
    this.score += Math.round(
      (grade === 'Perfect' ? 300 : 170) *
        (hard ? 1.5 : 1) *
        (t < this.rushUntil ? 2 : 1) *
        (1 + Math.min(50, this.combo) / 50),
    );
    if (motion(n.action)) return;
    const block = n.kind === 'shield',
      steel = n.action === 'parry',
      end = n.kind === 'final';
    const y = Y - 90 - this.motionAt(t).jump;
    if (n.action === 'throw') {
      this.sound.play('dagger_hit', 0.7, this.sound.ctx.currentTime + 0.13);
      this.effects.push({
        type: 'hit',
        t: t + 0.13,
        x: X + 375,
        y: Y - 227,
        color: color.throw,
        count: 15,
      });
      return;
    }
    this.flash = t;
    this.freeze = t + (end ? 0.045 : block ? 0.04 : steel ? 0.035 : 0.029);
    this.sound.play(
      block
        ? 'shield_break'
        : steel
          ? 'parry_' + (1 + (this.combo % 4))
          : hard
            ? 'slash_heavy'
            : 'enemy_hit_' + (1 + (this.combo % 2)),
    );
    if (!steel && !block) this.sound.play('enemy_die', 0.36);
    this.effects.push({
      type: block ? 'break' : 'hit',
      x: X + 94,
      y,
      color: steel ? '#ffde84' : '#ffb260',
      count: block || end ? 32 : 17,
      t,
    });
  }
  update(t: number) {
    if (this.dead || this.victory) return;
    const last = this.now;
    this.checkHold(t);
    this.now = t;
    while (this.chapter + 1 < this.chart.chapters.length && t >= this.section.end) this.chapter++;
    for (const n of this.chart.events) {
      if (n.t + good >= t) break;
      if (this.outcome[n.id]) continue;
      this.resolve(n, n.t + good, n.kind === 'riposte' ? 'Skip' : 'Miss');
      if (this.dead) return;
    }
    const m = this.moving;
    if (m?.action === 'jump') {
      const land = this.path && this.path.start > m.t ? this.path.start : m.t + m.length;
      if (last < land && t >= land) this.sound.play('land_1', 0.52);
      if (this.path && last < this.path.end + 0.37 && t >= this.path.end + 0.37)
        this.sound.play('land_2', 0.6);
    }
    const rings = this.chart.rings;
    while (this.ringIndex < rings.length && rings[this.ringIndex].t <= t) {
      const r = rings[this.ringIndex++],
        p = this.motionAt(r.t);
      const core = p.slide ? 28 : 72 + p.jump;
      const take = Math.abs(core - r.h) < 45 || r.t < this.rushUntil;
      this.ringHits.push(take);
      if (!take) continue;
      this.collected++;
      this.score += 25;
      this.sound.play(this.collected % 5 ? 'coin_1' : 'chime_1', 0.22);
      this.effects.push({ type: 'ring', x: X, y: Y - r.h, t: r.t, count: 6, color: '#ffe8a4' });
    }
    this.effects = this.effects.filter((f) => t - f.t < 0.72);
  }
}
