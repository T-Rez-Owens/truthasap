// Read-only view model for the Transformation charts.
// Everything here is derived from a finished RepairResult. It never changes
// detection, alignment, rendering or scoring; it only re-plots what they made.
import { tickSeconds } from './song';
import { median } from './rules';
import type { PitchFrame, RenderSpan, RepairResult } from './types';

export interface CurvePoint { readonly t: number; readonly midi: number }
/** A traced pitch line, already split wherever the voice stops. */
export type Curve = readonly (readonly CurvePoint[])[];

export interface MorphPoint {
  /** Where the sample sits in the raw take (song clock = take clock). */
  readonly rawT: number;
  /** Where the repair program puts it, on the song clock. */
  readonly songT: number;
  readonly midi: number;
  /** Pitch shift the program applies to this moment, in semitones. */
  readonly shift: number;
}

export interface NoteStory {
  readonly id: string;
  readonly index: number;
  readonly spelling: string;
  readonly targetMidi: number;
  readonly start: number;
  readonly end: number;
  /** Median cents off the target note, before and after. null = not measured. */
  readonly beforeCents: number | null;
  readonly afterCents: number | null;
  /** Onset early (-) or late (+) against the song clock, in milliseconds. */
  readonly beforeMs: number | null;
  readonly afterMs: number | null;
  /** true when afterMs comes from the measured output, false when it is where the program aimed. */
  readonly afterMsMeasured: boolean;
  readonly shift: number | null;
  readonly stretch: number | null;
  readonly matched: boolean;
  /** Middle of where the rescue placed this note, on the song clock (may differ from the written note). */
  readonly landT: number;
}

export interface TransformationModel {
  readonly duration: number;
  readonly songOffset: number;
  readonly lowMidi: number;
  readonly highMidi: number;
  readonly notes: readonly NoteStory[];
  /** Raw take, plotted where it was sung. */
  readonly sungRaw: Curve;
  /** Same sung pitches, moved onto the song clock by the repair program (timing fixed, pitch not). */
  readonly sungAligned: Curve;
  /** The measured repaired output on the song clock. */
  readonly repaired: Curve;
  /** Every voiced sung frame with its program move, for the before/after morph. */
  readonly morph: readonly (readonly MorphPoint[])[];
  readonly kpis: {
    readonly pitchBefore: number | null;
    readonly pitchAfter: number | null;
    readonly timingBefore: number | null;
    readonly timingAfter: number | null;
    readonly matched: number;
    readonly total: number;
    readonly biggestShift: number | null;
  };
}

const GAP_SECONDS = 0.035;

function spanAt(spans: readonly RenderSpan[], t: number, side: 'source' | 'target'): RenderSpan | undefined {
  let lo = 0, hi = spans.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1, s = spans[mid]!;
    const a = side === 'source' ? s.sourceStart : s.targetStart, b = side === 'source' ? s.sourceEnd : s.targetEnd;
    if (t < a) hi = mid - 1; else if (t >= b) lo = mid + 1; else return s;
  }
  return undefined;
}

/** Maps a moment in the raw take to the output clock, using the repair program's own spans. */
export function warpSourceTime(spans: readonly RenderSpan[], t: number): { t: number; shift: number } | undefined {
  const s = spanAt(spans, t, 'source');
  if (!s) return undefined;
  const rate = (s.targetEnd - s.targetStart) / (s.sourceEnd - s.sourceStart);
  return { t: s.targetStart + (t - s.sourceStart) * rate, shift: s.semitones };
}

function splitCurve(points: readonly CurvePoint[]): Curve {
  const out: CurvePoint[][] = [];
  let line: CurvePoint[] = [];
  for (const p of points) {
    const last = line.at(-1);
    if (last && (p.t - last.t > GAP_SECONDS || Math.abs(p.midi - last.midi) > 2.5)) { if (line.length > 1) out.push(line); line = []; }
    line.push(p);
  }
  if (line.length > 1) out.push(line);
  return out;
}

const center = (f: PitchFrame) => (f.start + f.end) / 2;
const voiced = (frames: readonly PitchFrame[]) => frames.filter((f): f is PitchFrame & { midi: number } => f.midi !== null);

function innerMedian(frames: readonly (PitchFrame & { midi: number })[], from: number, to: number): number | null {
  // Ignore the first and last 15% of a note: that is where scoops and consonants live.
  const pad = (to - from) * 0.15, a = from + pad, b = to - pad;
  const inside = frames.filter(f => center(f) >= a && center(f) < b).map(f => f.midi);
  return inside.length >= 3 ? median(inside) : null;
}

const mean = (xs: readonly number[]) => xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : null;

export function buildTransformation(result: RepairResult): TransformationModel {
  const song = result.take.song, program = result.alignment.program;
  const spans = program.spans, songOffset = program.songOffsetSeconds ?? 0;
  const sungFrames = voiced(result.original.frames), outFrames = voiced(result.output.frames);

  const sungRaw = splitCurve(sungFrames.map(f => ({ t: center(f), midi: f.midi })));
  const morphPoints: MorphPoint[] = [];
  for (const f of sungFrames) {
    const w = warpSourceTime(spans, center(f));
    if (w) morphPoints.push({ rawT: center(f), songT: w.t - songOffset, midi: f.midi, shift: w.shift });
  }
  const sungAligned = splitCurve(morphPoints.map(p => ({ t: p.songT, midi: p.midi })));
  // Morph lines break exactly where the aligned line breaks.
  const morph: MorphPoint[][] = [];
  let line: MorphPoint[] = [];
  for (const p of morphPoints) {
    const last = line.at(-1);
    if (last && (p.songT - last.songT > GAP_SECONDS || p.rawT - last.rawT > GAP_SECONDS || Math.abs(p.midi + p.shift - last.midi - last.shift) > 2.5)) {
      if (line.length > 1) morph.push(line); line = [];
    }
    line.push(p);
  }
  if (line.length > 1) morph.push(line);
  const repaired = splitCurve(outFrames.map(f => ({ t: center(f) - songOffset, midi: f.midi })));

  const rhythm = new Map(result.verification.rhythm.map(r => [r.noteId, r]));
  let index = 0;
  const notes: NoteStory[] = song.events.flatMap((n): NoteStory[] => {
    if (n.midi === null) return [];
    const start = tickSeconds(song, n.startTick), end = tickSeconds(song, n.startTick + n.durationTicks);
    const span = spans.find(s => s.id === n.id && !s.preserve);
    const base = { id: n.id, index: ++index, spelling: n.spelling, targetMidi: n.midi, start, end, landT: (start + end) / 2 };
    if (!span) return [{ ...base, beforeCents: null, afterCents: null, beforeMs: null, afterMs: null, afterMsMeasured: false, shift: null, stretch: null, matched: false }];
    const before = innerMedian(sungFrames, span.sourceStart, span.sourceEnd);
    const after = innerMedian(outFrames, span.targetStart, span.targetEnd);
    const r = rhythm.get(n.id);
    const measuredAfter = r?.qualified ? (r.outputStart - r.targetStart) * 1000 : null;
    return [{ ...base,
      beforeCents: before === null ? null : (before - n.midi) * 100,
      afterCents: after === null ? null : (after - n.midi) * 100,
      beforeMs: (span.sourceStart - start) * 1000,
      afterMs: measuredAfter ?? (span.targetStart - songOffset - start) * 1000,
      afterMsMeasured: measuredAfter !== null,
      shift: span.semitones,
      stretch: (span.targetEnd - span.targetStart) / (span.sourceEnd - span.sourceStart),
      matched: true, landT: (span.targetStart + span.targetEnd) / 2 - songOffset }];
  });

  // Duration-weighted, so a long held miss counts more than a blip.
  const weighted = (pick: (n: NoteStory) => number | null) => {
    let sum = 0, weight = 0;
    for (const n of notes) { const v = pick(n); if (v === null) continue; sum += Math.abs(v) * (n.end - n.start); weight += n.end - n.start; }
    return weight > 0 ? sum / weight : null;
  };
  const both = notes.filter(n => n.beforeCents !== null && n.afterCents !== null);
  const timed = notes.filter(n => n.beforeMs !== null && n.afterMs !== null);
  const shifts = notes.flatMap(n => n.shift === null ? [] : [n.shift]);
  // Frame the roll on the song: ignore stray detections (octave slips) far from every written note.
  const targetsMidi = notes.map(n => n.targetMidi);
  const near = (m: number) => targetsMidi.some(t => Math.abs(m - t) <= 6);
  const pitches = [...targetsMidi, ...sungFrames.map(f => f.midi).filter(near), ...outFrames.map(f => f.midi).filter(near)];
  const lastNote = notes.at(-1)?.end ?? 0;
  const lastSung = Math.max(0, ...morphPoints.map(p => Math.max(p.songT, p.rawT)));
  return {
    duration: Math.max(lastNote, Math.min(lastSung, lastNote + 2)) + 0.15,
    songOffset,
    lowMidi: Math.floor(Math.min(...pitches)) - 1,
    highMidi: Math.max(Math.ceil(Math.max(...pitches)) + 1, Math.floor(Math.min(...pitches)) - 1 + 8),
    notes, sungRaw, sungAligned, repaired, morph,
    kpis: {
      pitchBefore: weighted(n => both.includes(n) ? n.beforeCents : null),
      pitchAfter: weighted(n => both.includes(n) ? n.afterCents : null),
      timingBefore: mean(timed.map(n => Math.abs(n.beforeMs!))),
      timingAfter: mean(timed.map(n => Math.abs(n.afterMs!))),
      matched: notes.filter(n => n.matched).length,
      total: notes.length,
      biggestShift: shifts.length ? shifts.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a) : null,
    },
  };
}

/** One frame of the before/after morph: the raw take moved `amount` of the way to its repair. */
export function morphAt(model: TransformationModel, amount: number): Curve {
  const s = Math.max(0, Math.min(1, amount));
  return model.morph.map(line => line.map(p => ({ t: p.rawT + (p.songT - p.rawT) * s, midi: p.midi + p.shift * s })));
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const midiName = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
export const signedText = (v: number, digits = 0) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(digits)}`;
