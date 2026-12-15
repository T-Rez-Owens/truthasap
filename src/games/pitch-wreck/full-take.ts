import type { Pcm, RenderProgram, RenderSpan } from './types';

/** Note spans say what to correct, not what the listener is allowed to hear. */
export function fullTakeTimeline(pcm: Pcm, notes: readonly RenderSpan[], songDuration: number):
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
      preserveUntil(startFrame);
      const sourceFrames = endFrame - startFrame;
      const aimedFrames = frame(note.targetEnd) - frame(note.targetStart);
      // Rounding must not move an exact boundary outside the supported 0.5–2× rate.
      const correctedFrames = Math.min(2 * sourceFrames, Math.max(Math.ceil(sourceFrames / 2), aimedFrames));
      const start = keepOriginalTiming ? startFrame : Math.max(target, offset + frame(note.targetStart));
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
