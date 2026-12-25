import { measureAlignment } from './alignment';
import type { Settings, Analysis } from './types';
import { SFX_NAMES } from '../src/sfxList';

export class Sound {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  private music = this.ctx.createGain();
  private effects = this.ctx.createGain();
  private master = this.ctx.createGain();
  private fft = this.ctx.createAnalyser();
  private spectrum = new Uint8Array(1024);
  private buffers = new Map<string, AudioBuffer>();
  private song?: AudioBuffer;
  cuesOnly = false;
  private trim = 0;
  private voices = new Set<AudioBufferSourceNode>();
  private zero = 0;
  private delay = 0;
  private beat = 0;
  private from = 0;
  muted = false;
  get playhead() {
    return this.ctx.currentTime - this.zero;
  }
  get time() {
    return this.playhead - this.delay;
  }
  get hasSong() {
    return Boolean(this.song);
  }
  get decoded() {
    return this.buffers.size;
  }
  constructor() {
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 4;
    limiter.ratio.value = 19;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.09;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.fft.smoothingTimeConstant = 0.7;
    this.fft.fftSize = 2048;
    this.fft.maxDecibels = -14;
    this.fft.connect(this.music).connect(this.master);
    this.effects.connect(this.master);
  }
  async load(report: (fraction: number) => void) {
    const queue = [...SFX_NAMES];
    const worker = async () => {
      while (queue.length) {
        const name = queue.pop()!;
        const res = await fetch('./sfx/' + name + '.wav');
        if (!res.ok) throw new Error('Could not load ' + name);
        this.buffers.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()));
        report(this.decoded / SFX_NAMES.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }
  async loadSong(data: Analysis) {
    const response = await fetch('./soundtrack/flash.mp3');
    if (!response.ok) throw new Error('Could not load the included recording');
    const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
    const match = measureAlignment(buffer, data);
    this.song = buffer;
    this.trim = match.shift;
  }
  mix(s: Settings) {
    this.delay = s.offset / 1000;
    // This master peaks at +3.2 dBTP. Leave room for the sword and parry transients.
    this.music.gain.setTargetAtTime((0.55 * s.music) / 100, this.ctx.currentTime, 0.01);
    this.effects.gain.setTargetAtTime((0.84 * s.sfx) / 100, this.ctx.currentTime, 0.01);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.012);
  }
  private source(buf: AudioBuffer) {
    const voice = this.ctx.createBufferSource();
    voice.buffer = buf;
    this.voices.add(voice);
    voice.onended = () => {
      this.voices.delete(voice);
      voice.disconnect();
    };
    return voice;
  }
  play(name: string, volume = 0.72, when = this.ctx.currentTime) {
    const buf = this.buffers.get(name);
    if (!buf || this.ctx.state !== 'running') return;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    const v = this.source(buf);
    v.connect(g).connect(this.effects);
    v.start(when);
  }
  stop() {
    for (const v of this.voices) {
      v.stop();
      v.disconnect();
    }
    this.voices.clear();
  }
  start(from = 0) {
    this.stop();
    const launch = this.ctx.currentTime + (from ? 1.85 : 0.18);
    this.zero = launch - from;
    this.from = from;
    this.beat = 0;
    if (this.song && !this.cuesOnly) {
      const v = this.source(this.song);
      v.connect(this.fft);
      v.start(launch + Math.max(0, -(from + this.trim)), Math.max(0, from + this.trim));
    }
    this.play('unsheathe', 0.45);
  }
  // A short lookahead queues a recording, never a generated click or time source.
  tick(data: Analysis) {
    const beats = data.beatGrid.times;
    while (this.beat < beats.length && beats[this.beat] + this.zero < this.ctx.currentTime + 0.65) {
      const when = beats[this.beat++] + this.zero;
      if (this.cuesOnly && beats[this.beat - 1] >= this.from && when >= this.ctx.currentTime)
        this.play('ui_click', 0.4, when);
    }
    const t = Math.max(0, this.time),
      band = this.spectrum;
    const energy = data.energyCurve[Math.min(data.energyCurve.length - 1, Math.floor(t * 2))].energy;
    let i = Math.max(0, this.beat - 1);
    while (i > 0 && beats[i] > t) i--;
    const pulse = t < beats[i] ? 0 : Math.exp((beats[i] - t) * 7);
    const average = (lo: number, hi: number) => {
      const k = 2048 / this.ctx.sampleRate;
      let sum = 0,
        n = 0;
      for (let j = Math.ceil(k * lo); j < k * hi; j++) {
        sum += band[j];
        n++;
      }
      return sum / n / 255;
    };
    const active = this.hasSong && !this.cuesOnly;
    if (active) this.fft.getByteFrequencyData(band);
    return {
      pulse,
      bass: active ? average(32, 160) : energy * pulse,
      mid: active ? average(160, 1800) : energy,
      high: active ? average(2000, 9600) : energy * pulse,
    };
  }
}
