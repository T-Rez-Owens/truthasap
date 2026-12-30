import { describe, expect, it } from 'vitest';
import { fft, pitchSpectrogram } from './spectrogram';

describe('pitch spectrogram', () => {
  it('fft finds a pure tone in its bin', () => {
    const n = 64, re = new Float64Array(n).map((_, i) => Math.cos(2 * Math.PI * 5 * i / n)), im = new Float64Array(n);
    fft(re, im);
    const mags = Array.from(re, (r, i) => Math.hypot(r, im[i]!));
    expect(mags.indexOf(Math.max(...mags.slice(0, n / 2)))).toBe(5);
  });
  it('puts A4 on the A4 row, a semitone per four rows', () => {
    const rate = 16000, samples = new Float32Array(rate).map((_, i) => Math.sin(2 * Math.PI * 440 * i / rate));
    const spec = pitchSpectrogram({ id: 't', samples, sampleRate: rate }, { lowMidi: 60, highMidi: 80 });
    const c = Math.floor(spec.cols / 2), column = Array.from(spec.level.subarray(c * spec.rows, (c + 1) * spec.rows));
    const row = column.indexOf(Math.max(...column));
    expect(spec.lowMidi + (row + 0.5) / spec.rowsPerSemitone).toBeCloseTo(69, 0);
  });
});
