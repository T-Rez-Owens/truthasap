import { describe, expect, it } from 'vitest';
import { buildTransformation, midiName, morphAt, warpSourceTime } from './transformation';
import { parseSong } from './song';
import type { Analysis, PitchFrame, RenderSpan, RepairResult } from './types';

const song = (() => { const s = parseSong('tempo: 120\nmeter: 2/4\nkey: C\n\nC4:1 E4:1'); if (!s.ok) throw new Error('song'); return s.value; })();
const [c, e] = song.events;
// Sung: C4 at 0.10-0.45 s, 50 cents flat. E4 at 0.55-0.95 s, a whole tone flat (D4).
const spans: RenderSpan[] = [
  { id: 'preserve:0', sourceStart: 0, sourceEnd: 0.1, targetStart: 0, targetEnd: 0.1, semitones: 0, naturalBoundary: false, preserve: true },
  { id: c!.id, sourceStart: 0.1, sourceEnd: 0.45, targetStart: 0.1, targetEnd: 0.6, semitones: 0.5, naturalBoundary: true },
  { id: e!.id, sourceStart: 0.55, sourceEnd: 0.95, targetStart: 0.6, targetEnd: 1.1, semitones: 2, naturalBoundary: true },
];
function frames(pieces: [number, number, number][]): PitchFrame[] {
  const out: PitchFrame[] = [];
  for (let t = 0; t < 1.2; t += 0.01) {
    const hit = pieces.find(([a, b]) => t >= a && t < b);
    out.push({ start: t, end: t + 0.01, midi: hit ? hit[2] : null, clarity: 0.95, rms: 0.1, clipped: false });
  }
  return out;
}
const analysis = (pcmId: string, f: PitchFrame[]): Analysis => ({ pcmId, frames: f, events: [], voicedFraction: 0.5, clippedFraction: 0, noiseRms: 0.001, duration: 1.2 });
const result = {
  take: { song },
  original: analysis('a', frames([[0.1, 0.45, 59.5], [0.55, 0.95, 62]])),
  output: analysis('b', frames([[0.1, 0.6, 60.02], [0.6, 1.1, 63.97]])),
  alignment: { program: { id: 'p', sourcePcmId: 'a', durationSeconds: 1.2, spans, songOffsetSeconds: 0.1 }, mappings: [], missing: [], extras: [], warnings: [] },
  verification: { rhythm: [] },
} as unknown as RepairResult;

describe('transformation model', () => {
  const model = buildTransformation(result);
  it('reads each note before and after, in cents', () => {
    expect(model.notes.map(n => Math.round(n.beforeCents!))).toEqual([-50, -200]);
    expect(model.notes.map(n => Math.round(n.afterCents!))).toEqual([2, -3]);
    expect(model.notes.map(n => n.shift)).toEqual([0.5, 2]);
  });
  it('measures onsets on the song clock, with the lead-in removed after repair', () => {
    expect(model.notes.map(n => Math.round(n.beforeMs!))).toEqual([100, 50]);
    expect(model.notes.map(n => Math.round(n.afterMs!))).toEqual([0, 0]);
    expect(model.notes.every(n => !n.afterMsMeasured)).toBe(true);
  });
  it('weights the average miss by note length', () => {
    expect(Math.round(model.kpis.pitchBefore!)).toBe(125);
    expect(model.kpis.matched).toBe(2);
    expect(model.kpis.biggestShift).toBe(2);
  });
  it('warps sung time through the repair program and morphs end to end', () => {
    expect(warpSourceTime(spans, 0.275)!.t).toBeCloseTo(0.35, 6);
    const start = morphAt(model, 0), end = morphAt(model, 1);
    expect(start[0]![0]!.midi).toBeCloseTo(59.5);
    expect(end[0]![0]!.midi).toBeCloseTo(60);
    expect(end[1]![0]!.t).toBeCloseTo(0.5, 1);
  });
  it('names notes', () => { expect(midiName(60)).toBe('C4'); expect(midiName(61)).toBe('C#4'); });
});
