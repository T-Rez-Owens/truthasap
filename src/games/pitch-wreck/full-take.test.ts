import { describe, expect, it } from 'vitest';
import { fullTakeTimeline } from './full-take';
import type { Pcm, RenderSpan } from './types';

const rate = 8000;
// Sung notes: short, with breaths between them. Written: four 0.5 s notes back to back.
const sung: [number, number][] = [[0.0, 0.4], [0.5, 0.9], [1.0, 1.4], [1.5, 1.9]];
function take(extra?: [number, number]): Pcm {
  const samples = new Float32Array(rate * 2.4);
  const on = (t: number) => sung.some(([a, b]) => t >= a && t < b) || (extra && t >= extra[0] && t < extra[1]);
  for (let i = 0; i < samples.length; i++) samples[i] = on(i / rate) ? 0.3 * Math.sin(2 * Math.PI * 220 * i / rate) : 0.0005 * Math.sin(i);
  return { id: 't', samples, sampleRate: rate };
}
const notes: RenderSpan[] = sung.map(([a, b], i) => ({ id: `n${i}`, sourceStart: a, sourceEnd: b, targetStart: i * 0.5, targetEnd: (i + 1) * 0.5, semitones: 1, naturalBoundary: true }));
const noteStarts = (spans: readonly RenderSpan[]) => spans.filter(s => !s.preserve).map(s => +s.targetStart.toFixed(3));
const quiet = 0.01;

describe('full-take timeline', () => {
  it('used to push each note later by the breath before it (the old behaviour, no quiet level)', () => {
    expect(noteStarts(fullTakeTimeline(take(), notes, 2).spans)).toEqual([0, 0.6, 1.2, 1.8]);
  });
  it('drops silence between notes so every note starts on time and ends on its written end', () => {
    const plan = fullTakeTimeline(take(), notes, 2, quiet);
    // Starts may trail by the 20 ms of breath edges kept, but that never adds up.
    noteStarts(plan.spans).forEach((t, i) => expect(Math.abs(t - i * 0.5)).toBeLessThanOrEqual(0.0201));
    expect(plan.spans.filter(s => !s.preserve).map(s => +s.targetEnd.toFixed(3))).toEqual([0.5, 1, 1.5, 2]);
    // Spans still walk forward through the take and the output, with no overlaps.
    for (let i = 1; i < plan.spans.length; i++) {
      expect(plan.spans[i]!.sourceStart).toBeGreaterThanOrEqual(plan.spans[i - 1]!.sourceEnd - 1e-9);
      expect(plan.spans[i]!.targetStart).toBeGreaterThanOrEqual(plan.spans[i - 1]!.targetEnd - 1e-9);
    }
  });
  it('never cuts a sound in a gap; the note waits for it instead', () => {
    // Something audible fills the whole breath before note 3.
    const plan = fullTakeTimeline(take([1.4, 1.5]), notes, 2, quiet);
    const kept = plan.spans.filter(s => s.preserve).reduce((n, s) => n + Math.max(0, Math.min(s.sourceEnd, 1.5) - Math.max(s.sourceStart, 1.4)), 0);
    expect(kept).toBeCloseTo(0.1, 3);
    expect(noteStarts(plan.spans)[3]).toBeCloseTo(1.6, 2);
  });
  it('keeps one 10 ms block of each breath, so onsets are not clipped', () => {
    const plan = fullTakeTimeline(take(), notes, 2, quiet);
    const gaps = plan.spans.filter(s => s.preserve && s.sourceStart > 0.3 && s.sourceEnd < 1.6);
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.min(...gaps.map(s => s.sourceEnd - s.sourceStart))).toBeGreaterThanOrEqual(0.01 - 1e-9);
  });
});
