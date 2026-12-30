// Technique Lab · fixing the pitch.
//
// Two ways to move a voice to a new pitch (and length), plus the "retune speed"
// choice that decides how hard the correction grabs. Written to be read; the game's
// real Rescue uses Signalsmith Stretch (a refined phase-vocoder family method) and
// never calls these.

import { fftInPlace, yin } from './detect';

// ─────────────────────────────────────────────────────────────────────────────
// Pitch marks: one per vocal-fold pulse
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Finds a pitch mark (the loudest point of each pulse) for every period of a voiced
 * segment. `periodAt(t)` gives the period in samples near sample t.
 */
export function pitchMarks(samples: Float32Array, periodAt: (t: number) => number): number[] {
  const marks: number[] = [];
  const peakNear = (centre: number, radius: number) => {
    let best = Math.max(0, Math.round(centre - radius));
    for (let i = best; i <= Math.min(samples.length - 1, centre + radius); i++) if (samples[i]! > samples[best]!) best = i;
    return best;
  };
  let mark = peakNear(periodAt(0) / 2, periodAt(0) / 2);
  while (mark < samples.length) {
    marks.push(mark);
    const p = periodAt(mark);
    const next = peakNear(mark + p, p * 0.2);
    mark = next > mark + p * 0.5 ? next : Math.round(mark + p);
  }
  return marks;
}

/** A period track for a segment, from YIN every 10 ms, held across gaps. */
export function periodTrack(samples: Float32Array, rate: number) {
  const step = Math.round(rate * 0.01), size = Math.round(rate * 0.05), points: { t: number; period: number }[] = [];
  for (let at = 0; at + size <= samples.length; at += step) {
    const d = yin(samples.subarray(at, at + size), rate);
    if (d.hz) points.push({ t: at + size / 2, period: rate / d.hz });
  }
  const fallback = points.length ? points[Math.floor(points.length / 2)]!.period : rate / 200;
  return (t: number) => {
    if (!points.length) return fallback;
    let best = points[0]!;
    for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
    return best.period;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 1 · PSOLA: pitch-synchronous overlap-add
// ─────────────────────────────────────────────────────────────────────────────

export interface PsolaResult {
  readonly samples: Float32Array;
  /** Where each grain came from and where it was dealt, in samples, for drawing. */
  readonly grains: readonly { readonly from: number; readonly to: number; readonly width: number }[];
  readonly marks: readonly number[];
}

/**
 * Cut the voice into grains two periods wide, each centred on a pitch mark and
 * faded with a Hann window. Then deal them out again:
 *   · closer together  → the pulses come faster → higher pitch
 *   · further apart    → lower pitch
 *   · reuse or skip grains to make the whole thing longer or shorter.
 * The grain's inside (the vowel colour) is untouched, so the voice keeps its character.
 *
 * shiftAt(t)  semitones to shift at output sample t (constant, or changing for retune)
 * stretch     output length ÷ input length
 */
export function psola(samples: Float32Array, rate: number, shiftAt: (t: number) => number, stretch = 1): PsolaResult {
  const periodAt = periodTrack(samples, rate);
  const marks = pitchMarks(samples, periodAt);
  const out = new Float32Array(Math.round(samples.length * stretch));
  const weight = new Float32Array(out.length);
  const grains: { from: number; to: number; width: number }[] = [];
  let at = marks[0] ?? 0; // output position of the next grain
  while (at < out.length && marks.length) {
    const source = at / stretch;                       // where we are in the input
    let m = 0;                                         // nearest analysis mark
    while (m + 1 < marks.length && Math.abs(marks[m + 1]! - source) <= Math.abs(marks[m]! - source)) m++;
    const centre = marks[m]!, period = periodAt(centre), half = Math.round(period);
    for (let i = -half; i <= half; i++) {
      const src = centre + i, dst = Math.round(at) + i;
      if (src < 0 || src >= samples.length || dst < 0 || dst >= out.length) continue;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * i / half);
      out[dst] = out[dst]! + samples[src]! * w;
      weight[dst] = weight[dst]! + w;
    }
    grains.push({ from: centre, to: Math.round(at), width: half * 2 });
    at += period / 2 ** (shiftAt(at) / 12);            // the new, shorter or longer period
  }
  // Even out the overlap so loudness doesn't pump where grains crowd together.
  for (let i = 0; i < out.length; i++) if (weight[i]! > 1e-3) out[i] = out[i]! / Math.max(1, weight[i]!);
  return { samples: out, grains, marks };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2 · Phase vocoder
// ─────────────────────────────────────────────────────────────────────────────

export interface VocoderResult {
  readonly samples: Float32Array;
  /** One analysis frame's magnitudes before, and the same moment after, for drawing (Hz per bin, magnitudes). */
  readonly before: { readonly binHz: number; readonly mags: Float64Array };
  readonly after: { readonly binHz: number; readonly mags: Float64Array };
}

/**
 * Break the sound into overlapping frames and, for each frequency band, track
 * how fast its phase turns (that is its exact frequency). To stretch time, lay the
 * frames down further apart and keep each band turning at its own speed, so the
 * pitch doesn't change. To change pitch, stretch by the pitch ratio and then
 * play the result back faster or slower (resample) to get the length back.
 */
export function phaseVocoder(samples: Float32Array, rate: number, semitones: number, stretch = 1): VocoderResult {
  const N = 2048, Hs = 512, ratio = 2 ** (semitones / 12);
  const timeStretch = stretch * ratio;                 // stretch this much, then resample by `ratio`
  const Ha = Hs / timeStretch;
  const window = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const frames = Math.max(1, Math.floor((samples.length - N) / Ha) + 1);
  const stretched = new Float64Array(frames * Hs + N), norm = new Float64Array(stretched.length);
  const lastPhase = new Float64Array(N / 2 + 1), sumPhase = new Float64Array(N / 2 + 1);
  const re = new Float64Array(N), im = new Float64Array(N);
  let before: VocoderResult['before'] | undefined;
  for (let f = 0; f < frames; f++) {
    const start = Math.round(f * Ha);
    for (let i = 0; i < N; i++) { re[i] = (samples[start + i] ?? 0) * window[i]!; im[i] = 0; }
    fftInPlace(re, im);
    if (f === Math.floor(frames / 2)) before = { binHz: rate / N, mags: Float64Array.from({ length: N / 2 }, (_, k) => Math.hypot(re[k]!, im[k]!)) };
    for (let k = 0; k <= N / 2; k++) {
      const mag = Math.hypot(re[k]!, im[k]!), phase = Math.atan2(im[k]!, re[k]!);
      const expected = 2 * Math.PI * k * Ha / N;      // how far an exact bin-k wave turns in one hop
      let delta = phase - lastPhase[k]! - expected;
      delta -= 2 * Math.PI * Math.round(delta / (2 * Math.PI)); // wrap into −π…π
      const trueFreq = (2 * Math.PI * k / N) + delta / Ha;       // radians per sample
      lastPhase[k] = phase;
      sumPhase[k] = f === 0 ? phase : sumPhase[k]! + trueFreq * Hs;
      re[k] = mag * Math.cos(sumPhase[k]!); im[k] = mag * Math.sin(sumPhase[k]!);
      if (k > 0 && k < N / 2) { re[N - k] = re[k]!; im[N - k] = -im[k]!; }
    }
    // Inverse FFT: conjugate, forward FFT, conjugate, divide by N.
    for (let i = 0; i < N; i++) im[i] = -im[i]!;
    fftInPlace(re, im);
    for (let i = 0; i < N; i++) {
      const at = f * Hs + i;
      stretched[at] = stretched[at]! + re[i]! / N * window[i]!;
      norm[at] = norm[at]! + window[i]! * window[i]!;
    }
  }
  for (let i = 0; i < stretched.length; i++) if (norm[i]! > 1e-6) stretched[i] = stretched[i]! / norm[i]!;
  // Resample: read the stretched sound `ratio` times faster.
  const out = new Float32Array(Math.round(samples.length * stretch));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio, j = Math.floor(x), frac = x - j;
    out[i] = (stretched[j] ?? 0) * (1 - frac) + (stretched[j + 1] ?? 0) * frac;
  }
  // The "after" picture is the same frame, measured again on the output.
  const mid = Math.max(0, Math.min(out.length - N, Math.round((before ? Math.floor(frames / 2) * Ha : 0) * stretch)));
  for (let i = 0; i < N; i++) { re[i] = (out[mid + i] ?? 0) * window[i]!; im[i] = 0; }
  fftInPlace(re, im);
  const after = { binHz: rate / N, mags: Float64Array.from({ length: N / 2 }, (_, k) => Math.hypot(re[k]!, im[k]!)) };
  return { samples: out, before: before ?? after, after };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3 · Retune speed
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How quickly the correction grabs. Each 10 ms the desired shift is
 * (target − sung pitch); the applied shift moves toward it by a fraction set by
 * the time constant `speedMs`:
 *   0 ms   → hard snap: every wobble is flattened onto the note (the robot sound)
 *   ~100 ms → quick but you hear the slide into notes
 *   400 ms+ → slow glide: vibrato survives, it sounds human
 * Pitch Wreck's Rescue does a fourth thing: one fixed shift per note, which keeps
 * every wobble exactly as sung.
 */
export function retune(pitch: readonly (number | null)[], target: number, speedMs: number, hopMs = 10) {
  const keep = speedMs <= 0 ? 0 : Math.exp(-hopMs / speedMs);
  let shift = 0, started = false;
  return pitch.map(p => {
    if (p === null) return null;
    const wanted = target - p;
    shift = started ? keep * shift + (1 - keep) * wanted : (speedMs <= 0 ? wanted : 0);
    started = true;
    return { sung: p, shift, out: p + shift };
  });
}
