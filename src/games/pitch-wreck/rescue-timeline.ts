import { songSeconds, tickSeconds } from './song';
import type { Pcm, RenderProgram, RenderSpan, Song } from './types';

export function envelope(samples: Float32Array, columns: number) {
  const count = Math.min(samples.length, Math.max(0, Math.floor(columns)));
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor(i * samples.length / count), end = Math.floor((i + 1) * samples.length / count);
    let min = Infinity, max = -Infinity;
    for (let at = start; at < end; at++) {
      min = Math.min(min, samples[at]!); max = Math.max(max, samples[at]!);
    }
    return { min, max };
  });
}

export function sampleWindow(pcm: Pcm, seconds: number, clip = { start: 0, end: Infinity }) {
  const low = Math.max(0, Math.min(pcm.samples.length, Math.round(clip.start * pcm.sampleRate)));
  const high = Math.max(low, Math.min(pcm.samples.length, Math.round(clip.end * pcm.sampleRate)));
  const length = Math.min(high - low, Math.round(.09 * pcm.sampleRate));
  const startSample = Math.max(low, Math.min(high - length, Math.round(seconds * pcm.sampleRate) - Math.floor(length / 2)));
  return { startSample, samples: pcm.samples.subarray(startSample, startSample + length) };
}

export function spanChange(span: RenderSpan) {
  const sourceSeconds = span.sourceEnd - span.sourceStart;
  const outputSeconds = span.targetEnd - span.targetStart;
  return {
    sourceSeconds, outputSeconds,
    movedSeconds: span.targetStart - span.sourceStart,
    stretchRatio: outputSeconds / sourceSeconds,
    shiftSemitones: span.semitones,
  };
}

export function buildRescueTimeline(source: Pcm, output: Pcm | undefined, song: Song, program: RenderProgram | undefined) {
  const songOffset = program?.songOffsetSeconds ?? 0;
  const sourceSeconds = source.samples.length / source.sampleRate;
  const outputSeconds = output ? output.samples.length / output.sampleRate : 0;
  const duration = Math.max(songSeconds(song) + songOffset, sourceSeconds, outputSeconds);
  const notes = song.events.filter(n => n.midi !== null).map(n => ({
    ...n, start: songOffset + tickSeconds(song, n.startTick),
    end: songOffset + tickSeconds(song, n.startTick + n.durationTicks),
  }));
  const spans = program?.spans ?? [];
  const slices = spans.map((span, index) => ({
    span, label: span.preserve ? index === 0 ? 'Lead-in kept' : index === spans.length - 1 ? 'Tail kept' : 'Gap kept'
      : notes.find(n => n.id === span.id)?.spelling ?? 'Note processed',
  }));
  const outputGaps: { start: number; end: number }[] = [];
  const halfSample = output ? .5 / output.sampleRate : 0;
  let end = 0;
  if (output) {
    for (const span of spans) {
      if (span.targetStart - end > halfSample) outputGaps.push({ start: end, end: span.targetStart });
      end = span.targetEnd;
    }
    if (outputSeconds - end > halfSample) outputGaps.push({ start: end, end: outputSeconds });
  }
  return { duration, sourceSeconds, outputSeconds, notes, slices, outputGaps };
}
