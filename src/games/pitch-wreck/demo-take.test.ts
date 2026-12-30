import { describe, expect, it } from 'vitest';
import { alignTake } from './alignment';
import { analyzePcm } from './analysis';
import { DEMO_MISSES, DEMO_PRESET_ID, synthDemoTake } from './demo-take';
import { PRESETS } from './presets';
import { parseSong } from './song';

const preset = PRESETS.find(p => p.id === DEMO_PRESET_ID)!;
const song = (() => { const s = parseSong(preset.text); if (!s.ok) throw new Error('preset'); return s.value; })();

describe('demo singer', () => {
  const take = synthDemoTake(song);
  it('is a bounded, finite take with a quiet noise floor', () => {
    expect(take.id.startsWith('demo-')).toBe(true);
    expect(take.pcm.samples.length).toBe(Math.round(6 * 48000));
    expect(take.pcm.samples.every(Number.isFinite)).toBe(true);
    expect(take.pcm.samples.reduce((peak, x) => Math.max(peak, Math.abs(x)), 0)).toBeLessThan(0.9);
    expect(take.calibration.status).toBe('unavailable');
  });
  it('is detected as six separate off-key notes and aligns one-to-one', () => {
    const analysis = analyzePcm(take.pcm, take.noise);
    expect(analysis.ok).toBe(true);
    if (!analysis.ok) return;
    expect(analysis.value.events.filter(e => e.confident)).toHaveLength(6);
    const alignment = alignTake(song, take, analysis.value);
    expect(alignment.ok).toBe(true);
    if (!alignment.ok) return;
    expect(alignment.value.mappings).toHaveLength(6);
    expect(alignment.value.mappings.every(m => m.naturalBoundary)).toBe(true);
    const notes = alignment.value.program.spans.filter(s => !s.preserve);
    // The repair shift undoes the scripted miss to within a third of a semitone.
    notes.forEach((s, i) => expect(Math.abs(s.semitones + DEMO_MISSES[i]!.cents / 100)).toBeLessThan(0.35));
  });
});
