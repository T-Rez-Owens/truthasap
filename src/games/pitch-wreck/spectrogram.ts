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

const twiddles = new Map<number, { cos: Float64Array; sin: Float64Array }>();
/** In-place iterative radix-2 FFT. Sines and cosines come from a table made once per size. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  let table = twiddles.get(n);
  if (!table) {
    table = { cos: new Float64Array(n / 2), sin: new Float64Array(n / 2) };
    for (let k = 0; k < n / 2; k++) { table.cos[k] = Math.cos(-2 * Math.PI * k / n); table.sin[k] = Math.sin(-2 * Math.PI * k / n); }
    twiddles.set(n, table);
  }
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]!; re[i] = re[j]!; re[j] = t; const u = im[i]!; im[i] = im[j]!; im[j] = u; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, stride = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const a = start + k, b = a + half, cr = table.cos[k * stride]!, ci = table.sin[k * stride]!;
        const xr = re[b]! * cr - im[b]! * ci, xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi;
        re[a] = re[a]! + xr; im[a] = im[a]! + xi;
      }
    }
  }
}

/** Averages every n samples: a quick downsample. A voice's pitch picture needs nothing above ~4 kHz. */
function decimate(samples: Float32Array, n: number): Float32Array {
  if (n <= 1) return samples;
  const out = new Float32Array(Math.floor(samples.length / n));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += samples[i * n + j]!; out[i] = s / n; }
  return out;
}

export function pitchSpectrogram(source: Pcm, options: { lowMidi: number; highMidi: number; rowsPerSemitone?: number; hopSeconds?: number; rangeDb?: number }): Spectrogram {
  // Work near 16 kHz: a quarter of the FFT work of 48 kHz for the same picture.
  const factor = Math.max(1, Math.floor(source.sampleRate / 16000));
  const pcm = { samples: decimate(source.samples, factor), sampleRate: source.sampleRate / factor };
  const rate = pcm.sampleRate, rowsPerSemitone = options.rowsPerSemitone ?? 4;
  const hop = Math.max(1, Math.round(rate * (options.hopSeconds ?? 0.01)));
  // A long window (~85 ms) resolves low notes, whose semitones are only ~15 Hz apart;
  // zero-padding 4× then samples that finer picture between the FFT's bins.
  const win = 1 << Math.ceil(Math.log2(rate * 0.085));
  const size = win * 4;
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
