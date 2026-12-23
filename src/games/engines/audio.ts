/**
 * Sound for Engines:
 * - an original soundtrack built on a bass guitar riff with gong hits, made
 *   live with Web Audio,
 * - one engine voice per car: its voice clip from audio/ looped and pitched up
 *   with the revs, or, until the clip loads or if the browser can't play it, a
 *   sung voice made live (vowel resonances, a lip trill and a motor hum),
 * - a one-shot voice call from each car when it uses its power,
 * - effects for jumps, squashes, explosions and powers.
 */
import type { CarDef, EngineVoice, Vowel } from "./cars";
import { CLIP_URLS } from "./clips";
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

/** Formant frequencies (Hz) and strengths for each vowel the engines "sing". */
const VOWELS: Record<Vowel, { f: [number, number, number]; g: [number, number, number] }> = {
  oo: { f: [300, 870, 2240], g: [1, 0.35, 0.1] },
  oh: { f: [450, 800, 2830], g: [1, 0.5, 0.12] },
  ah: { f: [730, 1090, 2440], g: [1, 0.6, 0.2] },
  aw: { f: [570, 840, 2410], g: [1, 0.55, 0.15] },
  uh: { f: [520, 1190, 2390], g: [1, 0.5, 0.15] },
  ee: { f: [270, 2290, 3010], g: [1, 0.45, 0.3] },
  er: { f: [490, 1350, 1690], g: [1, 0.55, 0.35] },
  mm: { f: [250, 1000, 2100], g: [1, 0.12, 0.05] },
};

/** A glottal-like buzz: rich in harmonics but softer than a sawtooth. */
function voiceWave(ctx: Ctx): PeriodicWave {
  const n = 40;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = 1 / Math.pow(k, 1.35);
  return ctx.createPeriodicWave(real, imag);
}

/** Shared rev counter: speed to revs through three "gears", with a swell
 * when the gas is stamped on. */
class Revs {
  private lastThrottle = 0;
  swell = 0;

  next(speed01: number, throttle: number, airborne: boolean): number {
    const s = Math.max(0, speed01);
    const gear = Math.min(2, Math.floor(s * 3));
    const inGear = s * 3 - gear;
    let rpm = Math.min(1.15, 0.12 + gear * 0.22 + inGear * 0.38);
    if (s < 0.02) rpm = 0.05 + Math.max(0, throttle) * 0.12;
    if (airborne) rpm += 0.15 * Math.max(0, throttle);
    if (throttle > 0.5 && this.lastThrottle <= 0.5) this.swell = 1;
    this.lastThrottle = throttle;
    this.swell *= 0.95;
    return rpm;
  }
}

interface EngineVoiceNode {
  update(speed01: number, throttle: number, airborne: boolean, volume: number): void;
  stop(): void;
}

/** A car's voice clip on a loop, played faster (higher) as the revs climb. */
class ClipEngine implements EngineVoiceNode {
  private out: GainNode;
  private src: AudioBufferSourceNode;
  private revs = new Revs();

  constructor(
    private ctx: Ctx,
    dest: AudioNode,
    buffer: AudioBuffer,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);
    this.src = ctx.createBufferSource();
    this.src.buffer = buffer;
    this.src.loop = true;
    this.src.connect(this.out);
    // Start each car somewhere different in its loop so a pack of the same
    // car doesn't sing in unison.
    this.src.start(0, Math.random() * buffer.duration);
    this.update(0, 0, false, 0);
  }

  update(speed01: number, throttle: number, airborne: boolean, volume: number): void {
    const now = this.ctx.currentTime;
    const rpm = this.revs.next(speed01, throttle, airborne);
    const swell = this.revs.swell;
    // 0.82x at idle up to about 1.8x flat out: the clips loop cleanly to 2x.
    const rate = 0.82 + Math.min(1.15, rpm) * 0.85 + swell * 0.05;
    this.src.playbackRate.setTargetAtTime(rate, now, 0.06);
    const loud = 0.5 + 0.3 * Math.max(0, throttle) + swell * 0.2;
    this.out.gain.setTargetAtTime(volume * loud * CLIP_LEVEL, now, 0.08);
  }

  stop(): void {
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.05);
    try {
      this.src.stop(now + 0.3);
    } catch {
      /* already stopped */
    }
    setTimeout(() => this.out.disconnect(), 400);
  }
}

/** How loud a clip engine plays next to the made-live voice. */
const CLIP_LEVEL = 0.9;

/**
 * One car's engine, sung: a voice-like buzz at a pitch that climbs with the
 * revs, through three vowel resonances that glide from the idle vowel to the
 * top vowel ("brr... vrooOOAAH"), with a lip trill at idle, a little vibrato,
 * breath, and a soft motor hum underneath. No distortion, so it stays clean.
 */
class EngineSound implements EngineVoiceNode {
  private out: GainNode;
  private voice: OscillatorNode;
  private vib: OscillatorNode;
  private vibDepth: GainNode;
  private trill: OscillatorNode;
  private trillDepth: GainNode;
  private voiceGain: GainNode;
  private formants: BiquadFilterNode[] = [];
  private formantGains: GainNode[] = [];
  private breathSrc: AudioBufferSourceNode;
  private breathGain: GainNode;
  private hum: OscillatorNode;
  private humGain: GainNode;
  private revs = new Revs();
  private stopped: AudioScheduledSourceNode[] = [];

  constructor(
    private ctx: Ctx,
    dest: AudioNode,
    private v: EngineVoice,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);

    // The voice: buzz → trill (amplitude wobble) → three formant filters.
    this.voice = ctx.createOscillator();
    this.voice.setPeriodicWave(voiceWave(ctx));
    this.vib = ctx.createOscillator();
    this.vib.frequency.value = v.vibratoRate;
    this.vibDepth = ctx.createGain();
    this.vib.connect(this.vibDepth).connect(this.voice.frequency);
    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = 0.7;
    this.trill = ctx.createOscillator();
    this.trill.type = "sine";
    this.trill.frequency.value = Math.max(0.1, v.trill);
    this.trillDepth = ctx.createGain();
    this.trillDepth.gain.value = 0;
    this.trill.connect(this.trillDepth).connect(this.voiceGain.gain);
    this.voice.connect(this.voiceGain);
    const sum = ctx.createGain();
    sum.gain.value = 1.6;
    const qs = [9, 12, 14];
    for (let k = 0; k < 3; k++) {
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = qs[k]!;
      const g = ctx.createGain();
      this.voiceGain.connect(f).connect(g).connect(sum);
      this.formants.push(f);
      this.formantGains.push(g);
    }
    sum.connect(this.out);

    // Breath: soft noise through the second formant.
    this.breathSrc = ctx.createBufferSource();
    this.breathSrc.buffer = noiseBuffer(ctx, 1);
    this.breathSrc.loop = true;
    const bf = ctx.createBiquadFilter();
    bf.type = "bandpass";
    bf.Q.value = 2;
    bf.frequency.value = 1500;
    this.breathGain = ctx.createGain();
    this.breathGain.gain.value = 0;
    this.breathSrc.connect(bf).connect(this.breathGain).connect(this.out);

    // The motor hum: a low, rounded tone an octave under the voice.
    this.hum = ctx.createOscillator();
    this.hum.type = "triangle";
    const hf = ctx.createBiquadFilter();
    hf.type = "lowpass";
    hf.frequency.value = 320;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0.25 * v.hum;
    this.hum.connect(hf).connect(this.humGain).connect(this.out);

    this.stopped = [this.voice, this.vib, this.trill, this.breathSrc, this.hum];
    for (const o of this.stopped) o.start();
    this.update(0, 0, false, 0);
  }

  /** speed01: 0 idle .. 1 top speed (more when boosting). */
  update(speed01: number, throttle: number, airborne: boolean, volume: number): void {
    const now = this.ctx.currentTime;
    const v = this.v;
    // Revs climb through three "gears"; stamp on the gas and it swells: "VROOM".
    const rpm = this.revs.next(speed01, throttle, airborne);
    const swell = this.revs.swell;
    const open = Math.min(1, rpm * 0.9 + swell * 0.35);

    const pitch = v.lo + (v.hi - v.lo) * Math.min(1.2, rpm) * (1 + swell * 0.08);
    this.voice.frequency.setTargetAtTime(pitch, now, 0.05);
    this.hum.frequency.setTargetAtTime(pitch / 2, now, 0.05);
    this.vibDepth.gain.setTargetAtTime(pitch * 0.02 * v.vibrato * (0.4 + open), now, 0.1);

    // Glide the vowel from idle to full revs.
    const a = VOWELS[v.vowels[0]];
    const b = VOWELS[v.vowels[1]];
    for (let k = 0; k < 3; k++) {
      const f = a.f[k]! + (b.f[k]! - a.f[k]!) * open;
      this.formants[k]!.frequency.setTargetAtTime(Math.max(f, pitch * 1.05), now, 0.06);
      this.formantGains[k]!.gain.setTargetAtTime(a.g[k]! + (b.g[k]! - a.g[k]!) * open, now, 0.06);
    }

    // Lip trill strongest at idle and off the gas: "brrrr".
    const trill = v.trillDepth * 0.6 * (1 - Math.min(1, rpm * 1.3)) * (throttle > 0.3 ? 0.6 : 1);
    this.trillDepth.gain.setTargetAtTime(trill, now, 0.08);
    this.breathGain.gain.setTargetAtTime(v.breath * 0.12 * (0.3 + Math.max(0, throttle) * 0.7 + swell * 0.5), now, 0.06);

    const loud = 0.55 + 0.3 * Math.max(0, throttle) + swell * 0.25;
    this.out.gain.setTargetAtTime(volume * loud, now, 0.08);
  }

  stop(): void {
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.05);
    for (const o of this.stopped) {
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
  private engines: EngineVoiceNode[] = [];
  /** Decoded voice clips by car id; missing ones use the made-live voice. */
  private clips = new Map<string, { engine?: AudioBuffer; power?: AudioBuffer }>();
  private lastCall: number[] = [];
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
    this.loadClips();
  }

  /** Fetch and decode every car's clips. Any that fail stay on the live voice. */
  private loadClips(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const [id, urls] of Object.entries(CLIP_URLS)) {
      const entry: { engine?: AudioBuffer; power?: AudioBuffer } = {};
      this.clips.set(id, entry);
      for (const kind of ["engine", "power"] as const) {
        void loadClip(ctx, urls[kind]).then((b) => {
          if (b) entry[kind] = b;
        });
      }
    }
  }

  /** Whether a car's engine clip is ready (else it uses the live voice). */
  hasClip(carId: string): boolean {
    return !!this.clips.get(carId)?.engine;
  }

  private engineFor(car: CarDef, dest: AudioNode): EngineVoiceNode {
    const clip = this.clips.get(car.id)?.engine;
    return clip ? new ClipEngine(this.ctx!, dest, clip) : new EngineSound(this.ctx!, dest, car.engine);
  }

  /** A car's power call, once. Calls from one car are spaced out so a power
   * used over and over doesn't turn into a chatter. */
  powerCall(car: CarDef, index: number, volume: number, gap = 1.2): void {
    const ctx = this.ctx;
    const clip = this.clips.get(car.id)?.power;
    if (!ctx || !clip || volume <= 0.01) return;
    const now = ctx.currentTime;
    if (now - (this.lastCall[index] ?? -99) < gap) return;
    this.lastCall[index] = now;
    const src = ctx.createBufferSource();
    src.buffer = clip;
    const g = ctx.createGain();
    g.gain.value = 0.55 * volume;
    src.connect(g).connect(this.sfx);
    src.start(now);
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
    this.engines = cars.map((c) => this.engineFor(c, this.engineBus));
    this.lastCall = [];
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
    const e = this.engineFor(car, this.sfx);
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
        this.powerCall(car, 99, 0.8, 0.5);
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

/** Fetch (or, for an inlined clip, unpack) and decode one clip; null if the
 * browser can't fetch or play it. */
async function loadClip(ctx: Ctx, url: string): Promise<AudioBuffer | null> {
  try {
    let data: ArrayBuffer;
    if (url.startsWith("data:")) {
      const bin = atob(url.slice(url.indexOf(",") + 1));
      const bytes = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      data = bytes.buffer;
    } else {
      const res = await fetch(url);
      if (!res.ok) return null;
      data = await res.arrayBuffer();
    }
    // Older Safari only has the callback form of decodeAudioData.
    return await new Promise<AudioBuffer | null>((resolve) => {
      try {
        const p = ctx.decodeAudioData(data, resolve, () => resolve(null));
        if (p && typeof p.catch === "function") p.catch(() => resolve(null));
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}
