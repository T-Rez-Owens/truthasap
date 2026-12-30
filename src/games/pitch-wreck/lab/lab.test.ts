import { describe, expect, it } from 'vitest';
import { autocorrelation, harmonicProduct, yin } from './detect';
import { phaseVocoder, psola, retune } from './correct';

const rate = 16000;
// A voice-like tone: 220 Hz with falling harmonics.
function tone(hz: number, seconds = 0.6) {
  return new Float32Array(Math.round(rate * seconds)).map((_, i) => {
    let v = 0; for (let k = 1; k <= 8; k++) v += Math.sin(2 * Math.PI * hz * k * i / rate) / k; return 0.3 * v;
  });
}
const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);
const pitchOf = (s: Float32Array) => yin(s.subarray(Math.floor(s.length / 2) - 800, Math.floor(s.length / 2) + 800), rate).hz!;

describe('technique lab detectors', () => {
  const w = tone(220).subarray(2000, 2800);
  for (const [name, run] of [['mcleod', autocorrelation], ['yin', yin], ['hps', harmonicProduct]] as const) {
    it(`${name} finds 220 Hz within 10 cents`, () => {
      const d = run(w, rate);
      expect(d.hz).not.toBeNull();
      expect(Math.abs(midiOf(d.hz!) - midiOf(220))).toBeLessThan(0.1);
    });
  }
});

describe('technique lab correction', () => {
  it('PSOLA raises a tone two semitones and keeps its length', () => {
    const out = psola(tone(220), rate, () => 2);
    expect(out.samples.length).toBe(tone(220).length);
    expect(midiOf(pitchOf(out.samples)) - midiOf(220)).toBeCloseTo(2, 0);
    expect(out.grains.length).toBeGreaterThan(100);
  });
  it('phase vocoder lowers a tone three semitones and stretches it 1.5×', () => {
    const out = phaseVocoder(tone(220, 0.8), rate, -3, 1.5);
    expect(out.samples.length).toBe(Math.round(0.8 * rate * 1.5));
    expect(midiOf(pitchOf(out.samples)) - midiOf(220)).toBeCloseTo(-3, 0);
  });
  it('hard snap lands on the note; a slow retune keeps the wobble', () => {
    const sung = Array.from({ length: 100 }, (_, i) => 59.3 + 0.3 * Math.sin(i / 3));
    const snap = retune(sung, 60, 0), slow = retune(sung, 60, 400);
    expect(snap.every(p => Math.abs(p!.out - 60) < 1e-9)).toBe(true);
    const wobble = (xs: typeof slow) => Math.max(...xs.slice(50).map(p => p!.out)) - Math.min(...xs.slice(50).map(p => p!.out));
    expect(wobble(slow)).toBeGreaterThan(0.4);
  });
});
