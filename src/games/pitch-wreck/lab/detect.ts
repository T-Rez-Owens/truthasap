// Technique Lab · finding the pitch.
//
// Three classic ways to answer "what note is this slice of voice?", written to be
// read. Each returns its answer AND the curve it looked at, so the lab can draw
// how it decided. The game's real detector is Pitchy (McLeod's method, which is
// the first technique below); these lab versions never feed Rescue or scoring.
//
// Words used below:
//   window  a short slice of samples, here about 50–90 ms
//   lag     a shift, in samples, of the window against itself
//   period  the lag at which a voiced sound repeats; pitch Hz = sampleRate / period

export interface Detection {
  /** Detected pitch in Hz, or null when the method found no convincing pitch. */
  readonly hz: number | null;
  /** 0…1, how sure the method is (each method defines it differently). */
  readonly confidence: number;
  /** The curve the method searched, for drawing. x is lag in samples or frequency in Hz. */
  readonly trace: readonly { readonly x: number; readonly y: number }[];
  /** Where on the trace the answer was picked (same units as trace x). */
  readonly pick: number | null;
}

const MIN_HZ = 70, MAX_HZ = 1000;

/** Fits a parabola through three points around a peak or dip, for sub-sample precision. */
function refine(values: ArrayLike<number>, i: number): number {
  const a = values[i - 1] ?? values[i]!, b = values[i]!, c = values[i + 1] ?? values[i]!;
  const den = a - 2 * b + c;
  return den === 0 ? i : i + 0.5 * (a - c) / den;
}

/**
 * 1 · Autocorrelation, McLeod style (what Pitchy does).
 * Slide the window over itself. When the shift equals one period, the wave lines up
 * with itself and the "normalized square difference" (NSDF) peaks near 1.
 * NSDF(lag) = 2·Σ x[i]·x[i+lag] / Σ (x[i]² + x[i+lag]²)
 * Then take the first peak that is close to the tallest one: picking the very
 * tallest often lands on two or three periods, an octave-too-low mistake.
 */
export function autocorrelation(samples: Float32Array, rate: number): Detection {
  const maxLag = Math.min(samples.length - 1, Math.floor(rate / MIN_HZ)), minLag = Math.floor(rate / MAX_HZ);
  const nsdf = new Float64Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag++) {
    let acf = 0, energy = 0;
    for (let i = 0; i + lag < samples.length; i++) {
      const a = samples[i]!, b = samples[i + lag]!;
      acf += a * b; energy += a * a + b * b;
    }
    nsdf[lag] = energy > 0 ? 2 * acf / energy : 0;
  }
  // Collect the highest point of each positive lobe after the first zero crossing.
  const peaks: number[] = [];
  let i = 1;
  while (i <= maxLag && nsdf[i]! > 0) i++;
  for (let best = -1; i <= maxLag; i++) {
    if (nsdf[i]! > 0) { if (best < 0 || nsdf[i]! > nsdf[best]!) best = i; }
    else if (best >= 0) { peaks.push(best); best = -1; }
  }
  const usable = peaks.filter(p => p >= minLag);
  const tallest = Math.max(0, ...usable.map(p => nsdf[p]!));
  const chosen = usable.find(p => nsdf[p]! >= 0.9 * tallest);
  const trace = Array.from(nsdf, (y, x) => ({ x, y }));
  if (chosen === undefined || tallest < 0.5) return { hz: null, confidence: tallest, trace, pick: null };
  const period = refine(nsdf, chosen);
  return { hz: rate / period, confidence: nsdf[chosen]!, trace, pick: period };
}

/**
 * 2 · YIN (de Cheveigné & Kawahara, 2002).
 * Instead of how ALIKE the wave is to itself, measure how DIFFERENT it is:
 *   d(lag) = Σ (x[i] − x[i+lag])²
 * Divide each value by the running average of the ones before it, so the curve
 * starts at 1 and dips toward 0 at the period ("cumulative mean normalized difference").
 * Take the first dip below a threshold (0.12 here), then slide down to its bottom.
 */
export function yin(samples: Float32Array, rate: number, threshold = 0.12): Detection {
  const maxLag = Math.min(Math.floor(samples.length / 2), Math.floor(rate / MIN_HZ)), minLag = Math.floor(rate / MAX_HZ);
  const n = samples.length - maxLag;
  const d = new Float64Array(maxLag + 1), cmnd = new Float64Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < n; i++) { const diff = samples[i]! - samples[i + lag]!; sum += diff * diff; }
    d[lag] = sum;
  }
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag++) { running += d[lag]!; cmnd[lag] = running > 0 ? d[lag]! * lag / running : 1; }
  const trace = Array.from(cmnd, (y, x) => ({ x, y }));
  let lag = minLag;
  while (lag <= maxLag && cmnd[lag]! >= threshold) lag++;
  if (lag > maxLag) {
    // No dip under the threshold: fall back to the deepest point, but call it unsure.
    let best = minLag;
    for (let l = minLag; l <= maxLag; l++) if (cmnd[l]! < cmnd[best]!) best = l;
    return cmnd[best]! < 0.35 ? { hz: rate / refine(cmnd, best), confidence: 1 - cmnd[best]!, trace, pick: refine(cmnd, best) } : { hz: null, confidence: 1 - cmnd[best]!, trace, pick: null };
  }
  while (lag + 1 <= maxLag && cmnd[lag + 1]! < cmnd[lag]!) lag++;
  const period = refine(cmnd, lag);
  return { hz: rate / period, confidence: 1 - cmnd[lag]!, trace, pick: period };
}

/** Magnitude spectrum of a Hann-tapered, zero-padded window. Returns Hz per bin and the magnitudes. */
export function magnitudeSpectrum(samples: Float32Array, rate: number, size = 8192) {
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < Math.min(size, samples.length); i++) re[i] = samples[i]! * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (samples.length - 1)));
  fftInPlace(re, im);
  const mags = new Float64Array(size / 2);
  for (let k = 0; k < size / 2; k++) mags[k] = Math.hypot(re[k]!, im[k]!);
  return { binHz: rate / size, mags };
}

/**
 * 3 · Spectrum peaks, by harmonic product spectrum (HPS).
 * A sung note is a stack of harmonics at f, 2f, 3f, 4f… Squash the spectrum to
 * 1/2, 1/3 and 1/4 of its width and multiply the copies together: only at the
 * true f do all the harmonics land on top of each other, so that bin towers.
 */
export function harmonicProduct(samples: Float32Array, rate: number, harmonics = 4, fftSize = 8192): Detection {
  const { binHz, mags } = magnitudeSpectrum(samples, rate, fftSize);
  const top = Math.floor(MAX_HZ / binHz), bottom = Math.ceil(MIN_HZ / binHz);
  const product = new Float64Array(top + 1);
  for (let k = 0; k <= top; k++) {
    let p = 1;
    for (let h = 1; h <= harmonics; h++) p *= (mags[k * h] ?? 0) + 1e-9;
    product[k] = Math.pow(p, 1 / harmonics); // geometric mean keeps the numbers readable
  }
  let best = bottom;
  for (let k = bottom; k <= top; k++) if (product[k]! > product[best]!) best = k;
  // Guard against the classic octave-up slip: prefer half the frequency if it is nearly as strong.
  const half = Math.round(best / 2);
  if (half >= bottom && product[half]! > 0.6 * product[best]!) best = half;
  const peak = product[best]!, mean = product.slice(bottom).reduce((a, b) => a + b, 0) / Math.max(1, top - bottom);
  const trace = Array.from(product, (y, k) => ({ x: k * binHz, y })).filter(p => p.x >= MIN_HZ);
  const confidence = Math.min(1, Math.log10(peak / (mean + 1e-12)) / 2);
  if (confidence < 0.3) return { hz: null, confidence, trace, pick: null };
  const hz = refine(product, best) * binHz;
  return { hz, confidence, trace, pick: hz };
}

/** A quicker setting for sweeping a whole take (coarser FFT bins, refined by the parabola fit). */
export const fastTrackRun = (id: DetectorId) => id === 'hps' ? (s: Float32Array, rate: number) => harmonicProduct(s, rate, 4, 2048) : DETECTORS.find(d => d.id === id)!.run;

export type DetectorId = 'mcleod' | 'yin' | 'hps';
export const DETECTORS: readonly { id: DetectorId; name: string; run: (s: Float32Array, rate: number) => Detection }[] = [
  { id: 'mcleod', name: 'Autocorrelation (McLeod, like Pitchy)', run: autocorrelation },
  { id: 'yin', name: 'YIN difference', run: yin },
  { id: 'hps', name: 'Harmonic product spectrum', run: (s, rate) => harmonicProduct(s, rate) },
];

/** Runs one detector across a whole take, one window every `hop` seconds. Quiet windows give null. */
export function track(samples: Float32Array, rate: number, run: (s: Float32Array, rate: number) => Detection, hop = 0.01, windowSeconds = 0.05, gate = 0.01) {
  const size = Math.round(rate * windowSeconds), step = Math.round(rate * hop), out: { t: number; midi: number | null }[] = [];
  for (let at = 0; at + size <= samples.length; at += step) {
    const w = samples.subarray(at, at + size);
    let energy = 0;
    for (let i = 0; i < w.length; i++) energy += w[i]! * w[i]!;
    const t = (at + size / 2) / rate;
    if (Math.sqrt(energy / w.length) < gate) { out.push({ t, midi: null }); continue; }
    const d = run(w, rate);
    out.push({ t, midi: d.hz === null ? null : 69 + 12 * Math.log2(d.hz / 440) });
  }
  return out;
}

/** In-place radix-2 FFT (same as the spectrogram's; kept here so this file reads on its own). */
export function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = -2 * Math.PI / size;
    for (let start = 0; start < n; start += size) for (let k = 0; k < half; k++) {
      const a = start + k, b = a + half, cr = Math.cos(step * k), ci = Math.sin(step * k);
      const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
      re[b] = re[a]! - xr; im[b] = im[a]! - xi; re[a] = re[a]! + xr; im[a] = im[a]! + xi;
    }
  }
}
