/**
 * All sound is made live with Web Audio, nothing recorded:
 * - an original soundtrack built on a bass guitar riff with gong hits,
 * - one engine voice per car: a loping muscle-car motor blended with that
 *   car's animal bellow (vowel-like resonances and a warble),
 * - effects for jumps, squashes, explosions and powers.
 */
import type { CarDef, EngineVoice } from "./cars";
import type { RaceEvent } from "./race";
import type { ThemeId } from "./track";

type Ctx = AudioContext;

function noiseBuffer(ctx: Ctx, seconds: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = amount * 60 + 1;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

/** One car's engine: motor plus animal, steered by speed and throttle. */
class EngineSound {
  private out: GainNode;
  private motorA: OscillatorNode;
  private motorB: OscillatorNode;
  private motorFilter: BiquadFilterNode;
  private lope: OscillatorNode;
  private lopeDepth: GainNode;
  private motorGain: GainNode;
  private animal: OscillatorNode;
  private warble: OscillatorNode;
  private warbleDepth: GainNode;
  private animalGain: GainNode;
  private f1: BiquadFilterNode;
  private f2: BiquadFilterNode;
  private lastThrottle = 0;
  private swell = 0;

  constructor(
    private ctx: Ctx,
    dest: AudioNode,
    private v: EngineVoice,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);

    // Motor: two detuned waves through a low-pass, with a lumpy idle.
    this.motorGain = ctx.createGain();
    this.motorGain.gain.value = 0.55;
    this.motorFilter = ctx.createBiquadFilter();
    this.motorFilter.type = "lowpass";
    this.motorFilter.Q.value = 3;
    this.motorA = ctx.createOscillator();
    this.motorA.type = "sawtooth";
    this.motorB = ctx.createOscillator();
    this.motorB.type = "square";
    const mb = ctx.createGain();
    mb.gain.value = 0.6;
    this.motorA.connect(this.motorFilter);
    this.motorB.connect(mb).connect(this.motorFilter);
    const shaper = ctx.createWaveShaper();
    shaper.curve = distortionCurve(0.3 + v.growl * 0.7);
    this.motorFilter.connect(shaper).connect(this.motorGain).connect(this.out);
    this.lope = ctx.createOscillator();
    this.lope.type = "sine";
    this.lopeDepth = ctx.createGain();
    this.lope.connect(this.lopeDepth).connect(this.motorGain.gain);

    // Animal: a voice through two vowel resonances, warbling.
    this.animal = ctx.createOscillator();
    this.animal.type = v.wave;
    this.warble = ctx.createOscillator();
    this.warble.frequency.value = v.warble;
    this.warbleDepth = ctx.createGain();
    this.warble.connect(this.warbleDepth).connect(this.animal.frequency);
    this.f1 = ctx.createBiquadFilter();
    this.f1.type = "bandpass";
    this.f1.frequency.value = v.formants[0];
    this.f1.Q.value = 5;
    this.f2 = ctx.createBiquadFilter();
    this.f2.type = "bandpass";
    this.f2.frequency.value = v.formants[1];
    this.f2.Q.value = 7;
    this.animalGain = ctx.createGain();
    this.animalGain.gain.value = 0;
    const growl = ctx.createWaveShaper();
    growl.curve = distortionCurve(v.growl);
    this.animal.connect(this.f1).connect(growl);
    this.animal.connect(this.f2).connect(growl);
    growl.connect(this.animalGain).connect(this.out);

    for (const o of [this.motorA, this.motorB, this.lope, this.animal, this.warble]) o.start();
    this.update(0, 0, false, 0);
  }

  /** speed01: 0 idle .. 1 top speed (more when boosting). */
  update(speed01: number, throttle: number, airborne: boolean, volume: number): void {
    const now = this.ctx.currentTime;
    const v = this.v;
    // Three "gears": revs climb, then drop at each shift.
    const s = Math.max(0, speed01);
    const gear = Math.min(2, Math.floor(s * 3));
    const inGear = s * 3 - gear;
    let rpm = 0.25 + inGear * 0.75 + gear * 0.15;
    if (s < 0.02) rpm = 0.2 + Math.max(0, throttle) * 0.25;
    if (airborne) rpm += 0.25 * Math.max(0, throttle);
    const f = v.base * (1 + rpm * 2.2);
    this.motorA.frequency.setTargetAtTime(f, now, 0.04);
    this.motorB.frequency.setTargetAtTime(f * 0.5 * 1.01, now, 0.04);
    this.motorFilter.frequency.setTargetAtTime(250 + rpm * 1400 + Math.max(0, throttle) * 400, now, 0.05);
    this.lope.frequency.setTargetAtTime(f / 4, now, 0.05);
    this.lopeDepth.gain.setTargetAtTime(0.45 * v.lope * (1 - Math.min(1, rpm)), now, 0.08);

    // Bellow swells when you stamp on the gas.
    if (throttle > 0.5 && this.lastThrottle <= 0.5) this.swell = 1;
    this.lastThrottle = throttle;
    this.swell *= 0.96;
    const af = f * 2 * (1 + this.swell * 0.35);
    this.animal.frequency.setTargetAtTime(af, now, 0.06);
    this.warbleDepth.gain.setTargetAtTime(af * 0.03 * (0.5 + this.swell), now, 0.05);
    const animal = v.bellow * (0.35 + 0.4 * Math.max(0, throttle) + this.swell * 0.6);
    this.animalGain.gain.setTargetAtTime(animal * 1.6, now, 0.05);
    this.out.gain.setTargetAtTime(volume, now, 0.08);
  }

  stop(): void {
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.05);
    for (const o of [this.motorA, this.motorB, this.lope, this.animal, this.warble]) {
      try {
        o.stop(now + 0.3);
      } catch {
        /* already stopped */
      }
    }
    setTimeout(() => this.out.disconnect(), 400);
  }
}

// Bass riff in E minor, one step per eighth note. 0 = rest. MIDI numbers.
const RIFF: number[][] = [
  [40, 40, 52, 40, 43, 40, 45, 47],
  [40, 40, 52, 40, 50, 47, 45, 43],
  [36, 36, 48, 36, 40, 43, 45, 43],
  [38, 38, 50, 38, 42, 45, 47, 50],
];
/** Each biome's own groove: tempo, key, bass riff and a little colour on top. */
interface Groove {
  bpm: number;
  riff: number[][];
  /** Delay on the off-beats (0 straight, 0.3 a swing). */
  swing: number;
  toms?: boolean;
  bells?: boolean;
  /** Pitch of the big gong. */
  gong: number;
}
const GROOVES: Record<ThemeId, Groove> = {
  creek: { bpm: 132, riff: RIFF, swing: 0, gong: 92 },
  beach: {
    bpm: 144, swing: 0, gong: 104, bells: true,
    riff: [[40, 47, 52, 47, 44, 47, 52, 54], [45, 52, 57, 52, 49, 52, 57, 59], [47, 54, 59, 54, 51, 54, 59, 61], [45, 52, 57, 52, 47, 49, 51, 52]],
  },
  flowers: {
    bpm: 126, swing: 0.18, gong: 110, bells: true,
    riff: [[43, 0, 50, 43, 47, 0, 50, 52], [48, 0, 55, 48, 52, 0, 55, 57], [45, 0, 52, 45, 48, 0, 50, 52], [50, 0, 57, 50, 54, 52, 50, 47]],
  },
  garden: {
    bpm: 120, swing: 0.28, gong: 98,
    riff: [[41, 41, 48, 41, 45, 48, 50, 48], [46, 46, 53, 46, 50, 53, 55, 53], [41, 41, 48, 41, 45, 48, 50, 48], [48, 48, 46, 46, 45, 45, 43, 40]],
  },
  swamp: {
    bpm: 104, swing: 0.34, gong: 82,
    riff: [[40, 0, 40, 43, 45, 46, 45, 43], [40, 0, 40, 43, 45, 46, 45, 43], [45, 0, 45, 48, 50, 51, 50, 48], [47, 0, 45, 0, 43, 0, 42, 40]],
  },
  jungle: {
    bpm: 138, swing: 0.1, gong: 88, toms: true,
    riff: [[38, 38, 0, 41, 38, 0, 43, 41], [38, 38, 0, 41, 38, 0, 45, 43], [36, 36, 0, 40, 36, 0, 41, 40], [41, 0, 43, 0, 45, 0, 48, 50]],
  },
  desert: {
    bpm: 120, swing: 0, gong: 86, toms: true,
    riff: [[40, 41, 40, 0, 44, 45, 44, 41], [40, 41, 40, 0, 47, 45, 44, 41], [45, 46, 45, 0, 49, 50, 49, 46], [44, 0, 41, 0, 40, 0, 41, 40]],
  },
  volcano: {
    bpm: 112, swing: 0, gong: 70, toms: true,
    riff: [[33, 33, 33, 36, 33, 33, 38, 37], [33, 33, 33, 36, 33, 33, 40, 39], [31, 31, 31, 34, 31, 31, 36, 35], [33, 0, 33, 0, 45, 44, 43, 40]],
  },
  ice: {
    bpm: 136, swing: 0, gong: 120, bells: true,
    riff: [[45, 52, 57, 52, 48, 52, 55, 52], [43, 50, 55, 50, 47, 50, 53, 50], [41, 48, 53, 48, 45, 48, 52, 48], [43, 50, 55, 50, 47, 50, 52, 55]],
  },
};

const MENU_RIFF: number[][] = [
  [40, 0, 0, 47, 0, 0, 45, 0],
  [36, 0, 0, 43, 0, 0, 45, 0],
  [38, 0, 0, 45, 0, 0, 42, 0],
  [40, 0, 0, 47, 0, 43, 0, 0],
];

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

/** Engine bus gain for quiet, normal and loud (it was 0.45 before 0.4.1). */
const ENGINE_LEVELS = [0.06, 0.14, 0.26];
export const ENGINE_LEVEL_NAMES = ["Engines quiet", "Engines normal", "Engines loud"];

export class GameAudio {
  ctx: Ctx | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private engineBus!: GainNode;
  private noise!: AudioBuffer;
  private engines: EngineSound[] = [];
  private seqTimer: number | null = null;
  private nextNote = 0;
  private step = 0;
  private mode: "menu" | "race" | "off" = "off";
  private groove: Groove = GROOVES.creek;
  muted = false;
  /** How loud the engines are next to the music: 0 quiet, 1 normal, 2 loud. */
  engineLevel = 1;

  /** Must be called from a click or key press: browsers only start audio then. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.6;
    this.music.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.8;
    this.sfx.connect(this.master);
    // Engines get their own, much quieter bus so the music stays on top.
    this.engineBus = ctx.createGain();
    this.engineBus.gain.value = ENGINE_LEVELS[this.engineLevel] ?? 0.14;
    this.engineBus.connect(this.master);
    this.noise = noiseBuffer(ctx, 2);
  }

  setEngineLevel(level: number): void {
    this.engineLevel = level;
    if (this.ctx) this.engineBus.gain.setTargetAtTime(ENGINE_LEVELS[level] ?? 0.14, this.ctx.currentTime, 0.05);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  // ---------- Music
  playMusic(mode: "menu" | "race", theme: ThemeId = "creek"): void {
    if (!this.ctx) return;
    if (this.mode === mode && this.groove === GROOVES[theme]) return;
    this.mode = mode;
    this.groove = GROOVES[theme] ?? GROOVES.creek;
    this.step = 0;
    this.nextNote = this.ctx.currentTime + 0.1;
    if (this.seqTimer === null) this.seqTimer = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic(): void {
    this.mode = "off";
    if (this.seqTimer !== null) {
      clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || this.mode === "off") return;
    const race = this.mode === "race";
    const gr = this.groove;
    const bpm = race ? gr.bpm : 96;
    const eighth = 60 / bpm / 2;
    while (this.nextNote < ctx.currentTime + 0.12) {
      const bar = Math.floor(this.step / 8) % 4;
      const beat = this.step % 8;
      const riff = race ? gr.riff : MENU_RIFF;
      const note = riff[bar]![beat]!;
      const t = this.nextNote + (race && beat % 2 === 1 ? gr.swing * eighth : 0);
      if (note) this.bass(midi(note - 12), t, eighth * (race ? 0.9 : 2.6));
      if (race) {
        if (beat % 4 === 0) this.kick(t);
        if (beat % 4 === 2) this.snare(t);
        this.hat(t, beat % 2 === 1 ? 0.05 : 0.025);
        if (gr.toms && (beat === 6 || beat === 7) && bar % 2 === 1) this.tone(t, beat === 6 ? 180 : 130, 70, 0.22, 0.25, "sine", this.music);
        if (gr.bells && beat % 4 === 0 && note) this.tone(t, midi(note + 24), midi(note + 24), 0.4, 0.05, "triangle", this.music);
      }
      // A gong at the top of every four bars, and a smaller one halfway.
      if (bar === 0 && beat === 0) this.gong(t, 0.5, race ? gr.gong : 92);
      if (bar === 2 && beat === 0 && race) this.gong(t, 0.22, gr.gong * 1.5);
      this.step++;
      this.nextNote += eighth;
    }
  }

  private bass(freq: number, t: number, dur: number): void {
    const ctx = this.ctx!;
    const o1 = ctx.createOscillator();
    o1.type = "sawtooth";
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = "square";
    o2.frequency.value = freq * 1.003;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const shaper = ctx.createWaveShaper();
    shaper.curve = distortionCurve(0.25);
    const o2g = ctx.createGain();
    o2g.gain.value = 0.4;
    o1.connect(filter);
    o2.connect(o2g).connect(filter);
    filter.connect(shaper).connect(g).connect(this.music);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  private gong(t: number, level: number, base: number, dest?: AudioNode): void {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(level, t + 0.02);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    out.connect(dest ?? this.music);
    const ratios = [1, 1.47, 2.09, 2.56, 3.18, 4.11];
    ratios.forEach((r, k) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(base * r * 1.02, t);
      o.frequency.exponentialRampToValueAtTime(base * r, t + 1.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5 / (k + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 / (1 + k * 0.4));
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 4.6);
    });
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.25, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    n.connect(bp).connect(ng).connect(out);
    n.start(t);
    n.stop(t + 0.7);
  }

  private kick(t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.25);
  }

  private snare(t: number): void {
    this.noiseHit(t, 0.35, 1800, "bandpass", 0.16, this.music);
  }

  private hat(t: number, level: number): void {
    this.noiseHit(t, level, 7000, "highpass", 0.04, this.music);
  }

  private noiseHit(t: number, level: number, freq: number, type: BiquadFilterType, dur: number, dest: AudioNode, sweepTo?: number): void {
    const ctx = this.ctx!;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random() * 1);
    n.stop(t + dur + 0.05);
  }

  private tone(t: number, f0: number, f1: number, dur: number, level: number, type: OscillatorType = "sine", dest?: AudioNode): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A cup win: a big gong and a rising fanfare. */
  fanfare(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05;
    this.gong(t, 0.8, 92, this.sfx);
    for (const [k, n] of [60, 64, 67, 72, 76, 79, 84].entries()) this.tone(t + k * 0.11, midi(n), midi(n), 0.5, 0.16, "triangle");
    this.gong(t + 0.9, 0.5, 138, this.sfx);
  }

  // ---------- Engines
  startEngines(cars: CarDef[]): void {
    this.stopEngines();
    if (!this.ctx) return;
    this.engines = cars.map((c) => new EngineSound(this.ctx!, this.engineBus, c.engine));
  }

  updateEngine(k: number, speed01: number, throttle: number, airborne: boolean, volume: number): void {
    this.engines[k]?.update(speed01, throttle, airborne, volume);
  }

  stopEngines(): void {
    for (const e of this.engines) e.stop();
    this.engines = [];
  }

  /** "Vroom vroom" preview for the car picker. */
  rev(car: CarDef): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const e = new EngineSound(ctx, this.sfx, car.engine);
    const start = performance.now();
    const shape = (s: number): [number, number] => {
      if (s < 0.25) return [s * 2.4, 1];
      if (s < 0.45) return [0.6 - (s - 0.25) * 2, 0];
      if (s < 0.8) return [0.2 + (s - 0.45) * 2.4, 1];
      return [Math.max(0, 1.04 - (s - 0.8) * 4), 0];
    };
    const tick = () => {
      const s = (performance.now() - start) / 1600;
      if (s >= 1) {
        e.stop();
        return;
      }
      const [sp, th] = shape(s);
      e.update(sp, th, false, 0.45);
      requestAnimationFrame(tick);
    };
    tick();
  }

  // ---------- Effects
  countdownBeep(final: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(t, final ? 880 : 440, final ? 880 : 440, final ? 0.6 : 0.25, 0.3, "square");
    if (final) this.gong(t, 0.6, 110, this.sfx);
  }

  play(e: RaceEvent, volume: number): void {
    if (!this.ctx || volume <= 0.01) return;
    const t = this.ctx.currentTime;
    const v = volume;
    switch (e.type) {
      case "jump":
        this.tone(t, 260, 620, 0.18, 0.25 * v, "triangle");
        break;
      case "hop":
        this.tone(t, 300, 900, 0.2, 0.3 * v, "triangle");
        break;
      case "land":
        this.tone(t, 120, 50, 0.18, 0.5 * v);
        break;
      case "squash":
        this.tone(t, 520, 70, 0.35, 0.5 * v, "sawtooth");
        this.noiseHit(t, 0.5 * v, 600, "lowpass", 0.25, this.sfx);
        break;
      case "pop":
        this.tone(t, 180, 700, 0.22, 0.4 * v, "sine");
        break;
      case "explode":
        this.noiseHit(t, 1.0 * v, 3000, "lowpass", 1.3, this.sfx, 120);
        this.tone(t, 90, 30, 0.9, 0.8 * v);
        break;
      case "boost":
        this.noiseHit(t, 0.5 * v, 400, "bandpass", 0.5, this.sfx, 3000);
        break;
      case "peel":
        this.tone(t, 700, 300, 0.15, 0.25 * v, "square");
        break;
      case "spin":
        for (let k = 0; k < 4; k++) this.tone(t + k * 0.1, 600, 200, 0.1, 0.25 * v, "triangle");
        break;
      case "chomp":
        this.noiseHit(t, 0.6 * v, 900, "bandpass", 0.08, this.sfx);
        this.noiseHit(t + 0.12, 0.6 * v, 900, "bandpass", 0.08, this.sfx);
        this.tone(t, 90, 60, 0.4, 0.4 * v, "sawtooth");
        break;
      case "fire":
        this.noiseHit(t, 0.8 * v, 500, "bandpass", 0.9, this.sfx, 2500);
        this.tone(t, 70, 45, 0.9, 0.35 * v, "sawtooth");
        break;
      case "slime":
        this.tone(t, 160, 90, 0.4, 0.3 * v, "sine");
        break;
      case "bonk":
        // A thump and a surprised squeak from the animal.
        this.tone(t, 150, 55, 0.18, 0.6 * v, "square");
        this.noiseHit(t, 0.4 * v, 700, "lowpass", 0.15, this.sfx);
        this.tone(t + 0.06, 900, 1500, 0.12, 0.18 * v, "triangle");
        break;
      case "boing":
        this.tone(t, 200, 700, 0.3, 0.4 * v, "sine");
        break;
      case "reset":
        this.tone(t, 500, 900, 0.25, 0.2 * v, "triangle");
        break;
      case "wall":
        this.noiseHit(t, 0.4 * v, 1500, "bandpass", 0.2, this.sfx);
        break;
      case "splash":
        this.noiseHit(t, 0.6 * v, 2500, "highpass", 0.8, this.sfx, 800);
        break;
      case "stomp":
        this.tone(t, 70, 30, 0.4, 0.8 * v);
        this.noiseHit(t, 0.4 * v, 400, "lowpass", 0.3, this.sfx);
        break;
      case "lap":
        this.tone(t, 660, 660, 0.15, 0.25 * v, "triangle");
        this.tone(t + 0.15, 990, 990, 0.3, 0.25 * v, "triangle");
        break;
      case "finish":
        this.gong(t, 0.7 * v, 98, this.sfx);
        for (const [k, n] of [64, 67, 71, 76].entries()) this.tone(t + k * 0.12, midi(n), midi(n), 0.6, 0.18 * v, "triangle");
        break;
      default:
        break;
    }
  }

  dispose(): void {
    this.stopMusic();
    this.stopEngines();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
