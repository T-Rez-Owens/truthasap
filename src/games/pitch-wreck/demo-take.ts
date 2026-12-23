// A no-microphone demo: a synthesized, gloriously wrong singer for the first preset.
// The take goes through the real Rescue (detect, align, shift, stretch, verify, score),
// so every chart it produces is measured, not drawn by hand. Only the voice is made up.
import { RULES } from './rules';
import { tickSeconds } from './song';
import type { CapturedTake, Song } from './types';

export const DEMO_PLAYER = 'Demo singer (synthesized)';
export const DEMO_PRESET_ID = 'first-rescue';

/** How the demo singer misses each sounding note, in order. */
export interface DemoMiss {
  readonly cents: number;   // where they land, against the written note
  readonly drift: number;   // cents they slide across the note
  readonly lateMs: number;  // onset late (+) or early (-)
  readonly length: number;  // share of the written length they actually hold
  readonly scoop: number;   // cents they start below their landing pitch
}
export const DEMO_MISSES: readonly DemoMiss[] = [
  { cents: -70, drift: 10, lateMs: 120, length: 0.8, scoop: 90 },
  { cents: 130, drift: -15, lateMs: 80, length: 0.82, scoop: 0 },
  { cents: -180, drift: -45, lateMs: 40, length: 0.82, scoop: 60 },
  { cents: 60, drift: 20, lateMs: -80, length: 0.8, scoop: 0 },
  { cents: -260, drift: 25, lateMs: 50, length: 0.74, scoop: 0 },
  { cents: 110, drift: -60, lateMs: 150, length: 0.8, scoop: 40 },
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

// An "ah" vowel: three formant bumps shape the harmonics.
const FORMANTS = [[730, 90, 1], [1090, 110, 0.5], [2440, 160, 0.25]] as const;
function vowelGain(hz: number) {
  let g = 0;
  for (const [f, bw, a] of FORMANTS) g += a * Math.exp(-((hz - f) ** 2) / (2 * bw * bw));
  return g + 0.06 * Math.exp(-hz / 900);
}

export function synthDemoTake(song: Song, sampleRate = 48000, misses: readonly DemoMiss[] = DEMO_MISSES): CapturedTake {
  const random = rng(20261223), beat = 60 / song.tempo;
  const length = Math.round((tickSeconds(song, song.totalTicks) + 2 * beat) * sampleRate);
  const samples = new Float32Array(length);
  const notes = song.events.filter(n => n.midi !== null);
  notes.forEach((note, i) => {
    const miss = misses[i % misses.length]!;
    const start = tickSeconds(song, note.startTick) + miss.lateMs / 1000;
    const dur = tickSeconds(song, note.durationTicks) * miss.length;
    const a = Math.max(0, Math.round(start * sampleRate)), b = Math.min(length, Math.round((start + dur) * sampleRate));
    const vibRate = 5.2 + random() * 0.8, vibDepth = 22 + random() * 14, vibPhase = random() * Math.PI * 2;
    const phases = new Float64Array(24).map(() => random() * Math.PI * 2);
    let jitter = 0;
    for (let n = a; n < b; n++) {
      const t = (n - a) / sampleRate, u = (n - a) / Math.max(1, b - a);
      jitter = jitter * 0.9995 + (random() - 0.5) * 0.4;
      const scoop = miss.scoop * Math.exp(-t / 0.05);
      const vib = vibDepth * Math.min(1, t / 0.25) * Math.sin(vibPhase + 2 * Math.PI * vibRate * t);
      const cents = miss.cents + miss.drift * u - scoop + vib + jitter;
      const f0 = 440 * 2 ** ((note.midi! - 69 + cents / 100) / 12);
      const env = Math.min(1, t / 0.035) * Math.min(1, (b - n) / sampleRate / 0.05);
      let v = 0;
      for (let k = 1; k <= 24; k++) {
        const hz = k * f0;
        if (hz > 5000) break;
        phases[k - 1] = phases[k - 1]! + 2 * Math.PI * hz / sampleRate;
        v += vowelGain(hz) * Math.sin(phases[k - 1]!) / Math.sqrt(k);
      }
      samples[n] = 0.16 * env * v;
    }
  });
  const noise = new Float32Array(Math.round(0.45 * sampleRate));
  for (let n = 0; n < noise.length; n++) noise[n] = (random() - 0.5) * 0.0016;
  for (let n = 0; n < length; n++) samples[n] = samples[n]! + (random() - 0.5) * 0.0016;
  const id = `demo-${Date.now().toString(36)}`;
  return {
    id, song, rulesVersion: RULES.version,
    pcm: { id, samples, sampleRate },
    noise: { id: `${id}:noise`, samples: noise, sampleRate },
    identity: { input: 'demo: synthesized voice', output: 'default', sampleRate, processing: 'none', cue: 'visual' },
    // A made-up voice has no device delay to measure, so rhythm stays practice, as for any uncalibrated take.
    calibration: { status: 'unavailable', reason: 'Demo take: a synthesized singer, no microphone. Rhythm stays practice.' },
  };
}
