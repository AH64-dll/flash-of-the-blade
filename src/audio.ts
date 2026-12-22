export interface FftBands {
  bass: number;
  mid: number;
  high: number;
  level: number;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  private musicUserGain: GainNode | null = null;
  private musicFade: GainNode | null = null;
  private sfxUserGain: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  musicBuffer: AudioBuffer | null = null;
  sfxBuffers = new Map<string, AudioBuffer>();

  private freq = new Uint8Array(0);
  private freqBytes = new Uint8Array(0);
  private timeBytes = new Uint8Array(0);

  private startCtx = 0;
  private offsetSec = 0;
  private musicVol = 0.8;
  private sfxVol = 0.85;
  private musicRunning = false;
  private lead = 0.14;
  private smoothing: FftBands = { bass: 0, mid: 0, high: 0, level: 0 };
  private rawBands: FftBands = { bass: 0, mid: 0, high: 0, level: 0 };

  async init(): Promise<void> {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor({ latencyHint: 'interactive' });
    const ctx = this.ctx;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.72;
    this.analyser.minDecibels = -88;
    this.analyser.maxDecibels = -14;

    this.musicFade = ctx.createGain();
    this.musicUserGain = ctx.createGain();
    this.sfxUserGain = ctx.createGain();
    this.sfxMaster = ctx.createGain();

    // music: source -> analyser -> fade (death/stop) -> user volume -> destination
    this.analyser.connect(this.musicFade);
    this.musicFade.connect(this.musicUserGain);
    this.musicUserGain.connect(ctx.destination);

    // sfx: voices -> master -> user volume -> destination
    this.sfxMaster.connect(this.sfxUserGain);
    this.sfxUserGain.connect(ctx.destination);

    this.musicUserGain.gain.value = this.musicVol;
    this.sfxUserGain.gain.value = this.sfxVol;
    this.musicFade.gain.value = 1;
    this.sfxMaster.gain.value = 0.9;

    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.freqBytes = this.freq as unknown as Uint8Array;
    this.timeBytes = new Uint8Array(this.analyser.fftSize);
  }

  get sampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  private async fetchBuffer(url: string): Promise<AudioBuffer> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
    const data = await res.arrayBuffer();
    return await this.decode(data);
  }

  private decode(data: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ctx!;
    return new Promise((resolve, reject) => {
      // Promise and callback forms both exist across browsers.
      try {
        const p = ctx.decodeAudioData(data, (b) => resolve(b), (e) => reject(e));
        if (p && typeof (p as Promise<AudioBuffer>).then === 'function') {
          (p as Promise<AudioBuffer>).then(resolve, reject);
        }
      } catch (e) {
        reject(e);
      }
    });
  }

  async loadMusic(url: string, onProgress?: (frac: number) => void): Promise<void> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch music ${url}: ${res.status}`);
    const total = Number(res.headers.get('content-length') || 0);
    let data: Uint8Array;
    if (res.body && total > 0) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        onProgress?.(Math.min(1, got / total));
      }
      data = new Uint8Array(got);
      let off = 0;
      for (const c of chunks) {
        data.set(c, off);
        off += c.length;
      }
    } else {
      data = new Uint8Array(await res.arrayBuffer());
      onProgress?.(1);
    }
    this.musicBuffer = await this.decode(data.buffer as ArrayBuffer);
  }

  async loadSfx(names: string[], base = 'sfx/', onEach?: (done: number) => void): Promise<void> {
    let done = 0;
    const queue = [...names];
    const worker = async () => {
      for (;;) {
        const name = queue.shift();
        if (!name) return;
        try {
          const buf = await this.fetchBuffer(`${base}${name}.wav`);
          this.sfxBuffers.set(name, buf);
        } catch (e) {
          console.warn('SFX failed to load', name, e);
        }
        done++;
        onEach?.(done);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  setMusicVolume(v: number): void {
    this.musicVol = Math.max(0, Math.min(1, v));
    if (this.musicUserGain && this.ctx) {
      this.musicUserGain.gain.setTargetAtTime(this.musicVol * 0.9, this.ctx.currentTime, 0.02);
    }
  }

  setSfxVolume(v: number): void {
    this.sfxVol = Math.max(0, Math.min(1, v));
    if (this.sfxUserGain && this.ctx) {
      this.sfxUserGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.02);
    }
  }

  setOffset(ms: number): void {
    this.offsetSec = ms / 1000;
  }

  getOffsetSec(): number {
    return this.offsetSec;
  }

  async unlock(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignored */
      }
    }
  }

  /** Start the song. ctx.currentTime freezes while suspended, so pause/resume never drifts. */
  startMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBuffer || !this.analyser || !this.musicFade) return;
    this.stopMusic(0.02);
    const src = ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.connect(this.analyser);
    const now = ctx.currentTime;
    this.startCtx = now + this.lead;
    this.musicFade.gain.cancelScheduledValues(now);
    this.musicFade.gain.setValueAtTime(1, now);
    src.start(this.startCtx);
    this.source = src;
    this.musicRunning = true;
  }

  stopMusic(fade = 0.2): void {
    const ctx = this.ctx;
    const src = this.source;
    if (!ctx || !src) return;
    this.source = null;
    this.musicRunning = false;
    const now = ctx.currentTime;
    try {
      if (this.musicFade) {
        this.musicFade.gain.cancelScheduledValues(now);
        this.musicFade.gain.setValueAtTime(this.musicFade.gain.value, now);
        this.musicFade.gain.linearRampToValueAtTime(0.0001, now + fade);
      }
      src.stop(now + fade + 0.03);
    } catch {
      /* already stopped */
    }
    src.onended = () => {
      try {
        src.disconnect();
      } catch {
        /* noop */
      }
    };
  }

  /** Gameplay timeline in seconds relative to the beatmap. */
  gameTime(): number {
    const ctx = this.ctx;
    if (!ctx) return 0;
    return ctx.currentTime - this.startCtx - this.offsetSec;
  }

  isMusicRunning(): boolean {
    return this.musicRunning;
  }

  async suspend(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      try {
        await this.ctx.suspend();
      } catch {
        /* ignored */
      }
    }
  }

  async resume(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignored */
      }
    }
  }

  playSfx(name: string, opts: { gain?: number; rate?: number; delay?: number; pan?: number } = {}): void {
    const ctx = this.ctx;
    const buf = this.sfxBuffers.get(name);
    if (!ctx || !buf || !this.sfxMaster) return;
    if (ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1;
    const g = ctx.createGain();
    g.gain.value = opts.gain ?? 1;
    src.connect(g);
    g.connect(this.sfxMaster);
    const when = ctx.currentTime + (opts.delay ?? 0);
    src.start(when);
  }

  /** Real-time FFT bands, lightly smoothed. */
  getFft(): FftBands {
    const an = this.analyser;
    if (!an) return this.smoothing;
    an.getByteFrequencyData(this.freqBytes);
    const bins = an.frequencyBinCount;
    const hz = this.sampleRate / 2 / bins;
    const avg = (lo: number, hi: number): number => {
      const a = Math.max(0, Math.floor(lo / hz));
      const b = Math.min(bins - 1, Math.ceil(hi / hz));
      let s = 0;
      let n = 0;
      for (let i = a; i <= b; i++) {
        s += this.freq[i];
        n++;
      }
      return n > 0 ? s / n / 255 : 0;
    };
    let bass = avg(28, 160);
    let mid = avg(160, 2000);
    let high = avg(2000, 9000);
    let level = 0;
    for (let i = 0; i < 420 && i < bins; i++) level += this.freq[i];
    level = level / Math.min(420, bins) / 255;
    // gentle perceptual shaping
    bass = Math.min(1, Math.pow(bass * 1.35, 0.85));
    mid = Math.min(1, Math.pow(mid * 1.25, 0.9));
    high = Math.min(1, Math.pow(high * 1.6, 0.9));
    level = Math.min(1, Math.pow(level * 1.5, 0.85));

    if (!this.musicRunning) {
      // decay to rest when no analysis signal is meaningful
      bass *= 0.55;
      mid *= 0.55;
      high *= 0.55;
      level *= 0.55;
    }
    this.rawBands = { bass, mid, high, level };
    const k = 0.38;
    this.smoothing.bass += (bass - this.smoothing.bass) * k;
    this.smoothing.mid += (mid - this.smoothing.mid) * k;
    this.smoothing.high += (high - this.smoothing.high) * k;
    this.smoothing.level += (level - this.smoothing.level) * k;
    return this.smoothing;
  }

  /** Average time-domain amplitude (for subtle waveform-reactive strokes). */
  getWaveSample(): number {
    const an = this.analyser;
    if (!an) return 0;
    an.getByteTimeDomainData(this.timeBytes);
    let s = 0;
    const step = Math.max(1, Math.floor(this.timeBytes.length / 64));
    let n = 0;
    for (let i = 0; i < this.timeBytes.length; i += step) {
      const v = (this.timeBytes[i] - 128) / 128;
      s += v * v;
      n++;
    }
    return Math.min(1, Math.sqrt(s / n) * 2.2);
  }
}
