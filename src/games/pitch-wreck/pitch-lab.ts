export interface PitchLabReading {
  readonly spectrum: readonly { hz: number; magnitude: number }[];
  readonly repetition: readonly { lag: number; periodicity: number }[];
  readonly frequencyHz: number | null;
  readonly periodSamples: number | null;
  readonly periodicity: number;
}

// Radix-2 Cooley–Tukey: reorder, then combine even/odd contributions at each scale.
function fft(real: Float64Array, imag: Float64Array, inverse = false) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j]!, real[i]!];
      [imag[i], imag[j]] = [imag[j]!, imag[i]!];
    }
  }
  for (let length = 2; length <= n; length *= 2) {
    const angle = (inverse ? 2 : -2) * Math.PI / length;
    const stepRe = Math.cos(angle), stepIm = Math.sin(angle), half = length / 2;
    for (let begin = 0; begin < n; begin += length) {
      let re = 1, im = 0;
      for (let k = 0; k < half; k++) {
        const a = begin + k, b = a + half;
        const otherRe = real[b]! * re - imag[b]! * im;
        const otherIm = real[b]! * im + imag[b]! * re;
        real[b] = real[a]! - otherRe; imag[b] = imag[a]! - otherIm;
        real[a] = real[a]! + otherRe; imag[a] = imag[a]! + otherIm;
        [re, im] = [re * stepRe - im * stepIm, re * stepIm + im * stepRe];
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) {
    real[i] = real[i]! / n; imag[i] = imag[i]! / n;
  }
}

const pow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(1, n)));

export function linearCorrelation(samples: Float32Array | Float64Array): Float64Array {
  if (!samples.length) return new Float64Array();
  // At least 2N−1 prevents samples wrapping around and becoming false pairs.
  const size = pow2(samples.length * 2 - 1);
  const real = new Float64Array(size), imag = new Float64Array(size);
  real.set(samples);
  fft(real, imag);
  for (let i = 0; i < size; i++) {
    real[i] = real[i]! ** 2 + imag[i]! ** 2;
    imag[i] = 0;
  }
  fft(real, imag, true);
  return real.slice(0, samples.length);
}

const empty = (): PitchLabReading => ({
  spectrum: [], repetition: [], frequencyHz: null, periodSamples: null, periodicity: 0,
});

export function analyzePitchWindow(samples: Float32Array, sampleRate: number): PitchLabReading {
  if (samples.length < 32 || !Number.isFinite(sampleRate) || sampleRate < 8000 ||
      sampleRate > 192000 || samples.length > sampleRate * .1 || samples.some(s => !Number.isFinite(s))) return empty();
  const mean = samples.reduce((sum, s) => sum + s, 0) / samples.length;
  const centered = Float64Array.from(samples, s => s - mean);
  const prefix = new Float64Array(samples.length + 1);
  for (let i = 0; i < samples.length; i++) prefix[i + 1] = prefix[i]! + centered[i]! ** 2;
  const energy = prefix[samples.length]!;
  if (energy / samples.length < .000001) return empty();

  // Taper only the display spectrum to reduce edges leaking across frequency bins.
  const bins = pow2(samples.length);
  const spectralRe = new Float64Array(bins), spectralIm = new Float64Array(bins);
  let windowWeight = 0;
  for (let i = 0; i < samples.length; i++) {
    const weight = .5 - .5 * Math.cos(2 * Math.PI * i / (samples.length - 1));
    spectralRe[i] = weight * centered[i]!;
    windowWeight += weight;
  }
  fft(spectralRe, spectralIm);
  const spectrum = Array.from({ length: Math.min(bins / 2, Math.ceil(2400 * bins / sampleRate)) + 1 },
    (_, i) => ({ hz: i * sampleRate / bins, magnitude: 2 * Math.hypot(spectralRe[i]!, spectralIm[i]!) / windowWeight }));

  const raw = linearCorrelation(centered), maxLag = Math.min(Math.floor(samples.length / 2), Math.ceil(sampleRate / 60) + 1);
  const score = (lag: number) => {
    // Divide by same-overlap signal energy on both sides, not by the entire clip.
    const den = prefix[samples.length - lag]! + energy - prefix[lag]!;
    return den > 0 ? Math.max(-1, Math.min(1, 2 * raw[lag]! / den)) : 0;
  };
  const repetition = Array.from({ length: maxLag + 1 }, (_, lag) => ({ lag, periodicity: score(lag) }));
  const candidates: { lag: number; height: number }[] = [];
  const low = Math.floor(sampleRate / 2000);
  for (let lag = Math.max(1, low); lag < maxLag; lag++) {
    const height = score(lag);
    if (height >= .72 && height > score(lag - 1) && height >= score(lag + 1)) candidates.push({ lag, height });
  }
  const strongest = Math.max(0, ...candidates.map(peak => peak.height));
  // Earliest near-best repeat avoids both later multiples and weaker octave subdivisions.
  const peak = candidates.find(candidate => candidate.height >= .98 * strongest);
  if (!peak) return { ...empty(), spectrum, repetition };
  const before = score(peak.lag - 1), after = score(peak.lag + 1);
  const curvature = before - 2 * peak.height + after;
  const periodSamples = peak.lag + (curvature === 0 ? 0 : .5 * (before - after) / curvature);
  const frequencyHz = sampleRate / periodSamples;
  if (frequencyHz < 60 || frequencyHz > 2000) return { ...empty(), spectrum, repetition };
  return { spectrum, repetition, frequencyHz, periodSamples, periodicity: peak.height };
}
