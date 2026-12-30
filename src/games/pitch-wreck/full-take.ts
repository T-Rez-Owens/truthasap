import type { Pcm, RenderProgram, RenderSpan } from './types';

/**
 * Finds quiet stretches inside [from, to) that may be dropped to win back `need` frames.
 *
 * Quiet means a 10 ms block whose RMS is under `quietBelow` (the same "nothing is
 * being sung here" level the analysis uses). One block is kept at each edge of a
 * quiet run, so a breath, a consonant or the start of the next note is never clipped.
 * Longest runs are used first; the cuts come back in time order.
 */
function quietCuts(pcm: Pcm, from: number, to: number, need: number, quietBelow: number): [number, number][] {
  const block = Math.max(1, Math.round(pcm.sampleRate * 0.01));
  const runs: [number, number][] = [];
  let runStart = -1;
  for (let at = from; at + block <= to; at += block) {
    let energy = 0;
    for (let i = at; i < at + block; i++) energy += pcm.samples[i]! * pcm.samples[i]!;
    const quiet = Math.sqrt(energy / block) < quietBelow;
    if (quiet && runStart < 0) runStart = at;
    if (!quiet && runStart >= 0) { runs.push([runStart, at]); runStart = -1; }
  }
  if (runStart >= 0) runs.push([runStart, from + Math.floor((to - from) / block) * block]);
  const cuts: [number, number][] = [];
  let left = need;
  for (const [a, b] of runs.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))) {
    if (left <= 0) break;
    const inner = [a + block, b - block] as const;            // keep one block at each edge
    const take = Math.min(left, inner[1] - inner[0]);
    if (take <= 0) continue;
    cuts.push([inner[0], inner[0] + take]);
    left -= take;
  }
  return cuts.sort((x, y) => x[0] - y[0]);
}

/**
 * Note spans say what to correct, not what the listener is allowed to hear.
 *
 * `quietBelow` (optional): an RMS level under which audio between notes counts as
 * silence. When given, silence between notes may be shortened so the next note can
 * start on time (see the timing note in the loop below). Audible sound is always kept.
 */
export function fullTakeTimeline(pcm: Pcm, notes: readonly RenderSpan[], songDuration: number, quietBelow?: number):
  Pick<RenderProgram, 'spans' | 'durationSeconds' | 'songOffsetSeconds'> {
  const rate = pcm.sampleRate;
  const frame = (seconds: number) => Math.round(seconds * rate);
  const seconds = (frameIndex: number) => frameIndex / rate;
  function place(keepOriginalTiming: boolean) {
    const first = notes[0]!;
    // Audible pre-roll is outside the comparison clock, like a count-in.
    const offset = keepOriginalTiming ? 0 : Math.max(0, frame(first.sourceStart) - frame(first.targetStart));
    const spans: RenderSpan[] = [];
    let source = 0, target = 0;
    function preserveUntil(end: number) {
      if (end <= source) return;
      const next = target + (end - source);
      spans.push({ id: `preserve:${spans.length}`, sourceStart: seconds(source), sourceEnd: seconds(end),
        targetStart: seconds(target), targetEnd: seconds(next), semitones: 0, naturalBoundary: false, preserve: true });
      source = end;
      target = next;
    }
    for (const note of notes) {
      const startFrame = frame(note.sourceStart), endFrame = frame(note.sourceEnd);
      if (endFrame <= startFrame) continue; // No sampled audio in this interval.
      if (!keepOriginalTiming && quietBelow !== undefined) {
        // Timing fix (Dec 2026). Each corrected note is stretched to its full written
        // length, but the gap after it was copied at its sung length too. A singer who
        // leaves 80 ms of breath between notes then pushes every later note 80 ms
        // further back: on the demo take the last note landed 750 ms late. When the
        // gap would make this note start after its written start, drop just enough of
        // the gap's SILENCE to start on time. Sounds in the gap are never cut; if the
        // gap holds more sound than fits, the note still waits, as before.
        const overflow = target + (startFrame - source) - (offset + frame(note.targetStart));
        if (overflow > 0) {
          for (const [a, b] of quietCuts(pcm, source, startFrame, overflow, quietBelow)) {
            preserveUntil(a);
            source = b; // skip these silent samples: they never reach the output
          }
        }
      }
      preserveUntil(startFrame);
      const sourceFrames = endFrame - startFrame;
      const start = keepOriginalTiming ? startFrame : Math.max(target, offset + frame(note.targetStart));
      // Second half of the timing fix: if the note still starts a little late (the
      // breath edges we keep, or a sound in the gap), end it on its written end anyway
      // by making it that much shorter. Lateness then never carries into the next note.
      const late = !keepOriginalTiming && quietBelow !== undefined ? start - (offset + frame(note.targetStart)) : 0;
      const aimedFrames = frame(note.targetEnd) - frame(note.targetStart) - late;
      // Rounding must not move an exact boundary outside the supported 0.5–2× rate.
      const correctedFrames = Math.min(2 * sourceFrames, Math.max(Math.ceil(sourceFrames / 2), aimedFrames));
      const end = keepOriginalTiming ? endFrame : start + correctedFrames;
      spans.push({ ...note, sourceStart: seconds(startFrame), sourceEnd: seconds(endFrame),
        targetStart: seconds(start), targetEnd: seconds(end) });
      source = endFrame;
      target = end;
    }
    preserveUntil(pcm.samples.length);
    return { spans, songOffsetSeconds: seconds(offset), durationSeconds: seconds(Math.max(target, frame(songDuration) + offset)) };
  }
  const retimed = place(false);
  // Don't drop the end to fit the renderer cap. Pitch can still be corrected in place.
  return retimed.durationSeconds <= 75 ? retimed : place(true);
}
