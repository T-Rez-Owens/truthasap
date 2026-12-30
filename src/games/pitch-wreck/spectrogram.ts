// A pitch-axis spectrogram for the Transformation visuals. Rows are spaced in
// semitones, so a pitch shift is a straight vertical move and the picture lines
// up with the piano roll. Display only: nothing here feeds Rescue or scoring.
import type { Pcm } from './types';

export interface Spectrogram {
  /** Seconds of the first column's centre and the spacing between columns. */
  readonly t0: number;
  readonly dt: number;
  readonly cols: number;
  /** MIDI of row 0 (bottom) and rows per semitone. */
  readonly lowMidi: number;
  readonly rowsPerSemitone: number;
  readonly rows: number;
  /** cols × rows, column-major, 0 (quiet) … 1 (loudest in this take). */
  readonly level: Float32Array;
}

/** In-place iterative radix-2 FFT on interleaved real/imaginary arrays. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = -2 * Math.PI / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const a = start + k, b = a + half, w = step * k;
        const cr = Math.cos(w), ci = Math.sin(w);
        const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi;
        re[a] = re[a]! + xr; im[a] = im[a]! + xi;
      }
    }
  }
}

export function pitchSpectrogram(pcm: Pcm, options: { lowMidi: number; highMidi: number; rowsPerSemitone?: number; hopSeconds?: number; rangeDb?: number }): Spectrogram {
  const rate = pcm.sampleRate, rowsPerSemitone = options.rowsPerSemitone ?? 4;
  const hop = Math.max(1, Math.round(rate * (options.hopSeconds ?? 0.01)));
  const win = 1 << Math.round(Math.log2(rate * 0.06)); // ~60 ms window
  const size = win * 2;                                  // zero-padded for finer bins
  const rows = Math.max(1, Math.round((options.highMidi - options.lowMidi) * rowsPerSemitone));
  const cols = Math.max(1, Math.floor((pcm.samples.length - win) / hop) + 1);
  const hann = new Float64Array(win).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (win - 1)));
  // Precompute where each row samples the FFT bins.
  const binOf = new Float64Array(rows).map((_, r) => {
    const midi = options.lowMidi + (r + 0.5) / rowsPerSemitone;
    return 440 * 2 ** ((midi - 69) / 12) / rate * size;
  });
  const level = new Float32Array(cols * rows);
  const re = new Float64Array(size), im = new Float64Array(size);
  let peak = -Infinity;
  for (let c = 0; c < cols; c++) {
    re.fill(0); im.fill(0);
    const at = c * hop;
    for (let i = 0; i < win; i++) re[i] = (pcm.samples[at + i] ?? 0) * hann[i]!;
    fft(re, im);
    for (let r = 0; r < rows; r++) {
      const b = binOf[r]!, lo = Math.floor(b), f = b - lo;
      const m0 = Math.hypot(re[lo]!, im[lo]!), m1 = Math.hypot(re[lo + 1]!, im[lo + 1]!);
      const db = 20 * Math.log10(m0 + (m1 - m0) * f + 1e-9);
      level[c * rows + r] = db;
      if (db > peak) peak = db;
    }
  }
  const range = options.rangeDb ?? 62;
  for (let i = 0; i < level.length; i++) level[i] = Math.max(0, Math.min(1, (level[i]! - (peak - range)) / range));
  return { t0: win / 2 / rate, dt: hop / rate, cols, lowMidi: options.lowMidi, rowsPerSemitone, rows, level };
}
