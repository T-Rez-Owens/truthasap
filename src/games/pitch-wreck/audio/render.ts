import SignalsmithStretch, { type StretchNode } from 'signalsmith-stretch';
import type { Pcm, RenderProgram, RenderSpan, RenderedTake, Result } from '../types';
import { failure } from '../types';
import { abortable, collectWindow, prepareCollector } from './collect';

export function validateProgram(source: Pcm, program: RenderProgram): Result<true> {
  const bad = (reason: string) => failure('RENDER_FAILED', 'repair program', reason,
    'Record again or inspect the rejected note mapping.', { sourceId: source.id, programId: program.id });
  if (source.id !== program.sourcePcmId) return bad('Source identity does not match the repair program.');
  if (!Number.isFinite(source.sampleRate) || source.sampleRate < 8000 || source.sampleRate > 192000 ||
    !source.samples.length || source.samples.length > source.sampleRate * 75 ||
    source.samples.some(value => !Number.isFinite(value))) return bad('Invalid or oversized PCM.');
  if (!Number.isFinite(program.durationSeconds) || program.durationSeconds <= 0 ||
    program.durationSeconds > 75 || !program.spans.length) return bad('No bounded, recoverable output.');
  let lastSource = 0, lastTarget = 0;
  for (const span of program.spans) {
    const values = [span.sourceStart, span.sourceEnd, span.targetStart, span.targetEnd, span.semitones];
    const rate = (span.sourceEnd - span.sourceStart) / (span.targetEnd - span.targetStart);
    if (!values.every(Number.isFinite) || span.sourceStart < lastSource - 1e-6 ||
      span.targetStart < lastTarget - 1e-6 || span.sourceEnd <= span.sourceStart ||
      span.targetEnd <= span.targetStart || span.sourceEnd > source.samples.length / source.sampleRate + 1e-6 ||
      span.targetEnd > program.durationSeconds + 1e-6 || Math.abs(span.semitones) > 24 ||
      (span.preserve && (span.semitones !== 0 || Math.abs(rate - 1) > 1e-6)) ||
      rate < 0.5 - 1e-6 || rate > 2 + 1e-6) return bad(`Unrecoverable or nonmonotonic span: ${span.id}.`);
    lastSource = span.sourceEnd;
    lastTarget = span.targetEnd;
  }
  return { ok: true, value: true };
}

// A preservation span is unmodified PCM, not a synthesized or detected note.
export function copyPreservedSpan(source: Pcm, output: Float32Array, span: RenderSpan): boolean {
  if (!span.preserve) return false;
  const frame = (t: number) => Math.round(t * source.sampleRate);
  const samples = source.samples.subarray(frame(span.sourceStart), frame(span.sourceEnd));
  output.set(samples, frame(span.targetStart));
  return true;
}

function applySpanFade(gain: GainNode, start: number, duration: number): void {
  const fade = Math.min(0.004, duration / 4);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(1, start + fade);
  gain.gain.setValueAtTime(1, start + duration - fade);
  gain.gain.linearRampToValueAtTime(0, start + duration);
}

function segmentSchedule(span: RenderSpan, start: number) {
  return {
    output: start, active: true, input: span.sourceStart,
    rate: (span.sourceEnd - span.sourceStart) / (span.targetEnd - span.targetStart),
    semitones: span.semitones, formantCompensation: true,
  };
}

// One offline graph per span bounds the number of full source copies and mirrors the realtime
// processor reset. Each rendered span is inserted at its original target sample index.
async function renderOffline(source: Pcm, program: RenderProgram, signal: AbortSignal): Promise<RenderedTake> {
  const rate = source.sampleRate;
  const output = new Float32Array(Math.round(program.durationSeconds * rate));
  const deadline = performance.now() + 5000;
  const wait = async <T>(promise: Promise<T>, limit = 1500) => {
    const remaining = Math.min(limit, deadline - performance.now());
    return abortable(promise, signal, Math.max(0, remaining));
  };
  let latencySeconds = 0;
  for (const span of program.spans) {
    if (signal.aborted || performance.now() >= deadline) throw new Error('Offline rendering interrupted.');
    if (copyPreservedSpan(source, output, span)) continue;
    const duration = span.targetEnd - span.targetStart;
    const spanFrames = Math.round(duration * rate);
    // Leave one second of graph space ahead of the target; normal compensated lead is 300 ms.
    const context = new OfflineAudioContext(1, spanFrames + rate, rate);
    const gain = context.createGain();
    let node: StretchNode | undefined, closed = false, processorFailed = false;
    try {
      const pending = SignalsmithStretch(context, {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
      });
      void pending.then(late => {
        if (closed) { late.disconnect(); late.port.close(); }
      }, () => undefined);
      node = await wait(pending);
      node.addEventListener('processorerror', () => { processorFailed = true; });
      await wait(node.addBuffers([source.samples.slice()]));
      latencySeconds = Math.max(latencySeconds, await wait(node.latency()));
      const startFrame = Math.round(Math.max(0.3, latencySeconds + 0.1) * rate);
      if (!Number.isSafeInteger(startFrame) || startFrame >= rate) throw new Error('Unsupported offline lead.');
      const start = startFrame / rate;
      gain.gain.value = 0;
      node.connect(gain);
      gain.connect(context.destination);
      await wait(node.schedule(segmentSchedule(span, start)));
      applySpanFade(gain, start, duration);
      const rendered = await wait(context.startRendering(), 5000);
      const samples = rendered.getChannelData(0).subarray(startFrame, startFrame + spanFrames);
      if (processorFailed || samples.length !== spanFrames || samples.some(value => !Number.isFinite(value))) {
        throw new Error('Offline processor returned invalid samples.');
      }
      if (!samples.some(value => value !== 0) &&
        source.samples.subarray(Math.round(span.sourceStart * rate), Math.round(span.sourceEnd * rate)).some(value => value !== 0)) {
        throw new Error('Offline processor returned silence from non-silent input.');
      }
      const offset = Math.round(span.targetStart * rate);
      output.set(samples.subarray(0, output.length - offset), offset);
    } finally {
      closed = true;
      node?.disconnect();
      node?.port.close();
      gain.disconnect();
    }
  }
  if (signal.aborted) throw new Error('Offline rendering cancelled.');
  return {
    pcm: { id: `${program.id}:pcm`, samples: output, sampleRate: rate },
    programId: program.id, sourcePcmId: source.id, mode: 'offline', latencySeconds,
  };
}

function cancelled(): Result<RenderedTake> {
  return failure('CANCELLED', 'renderer', 'Repair cancelled.', 'Try another take.');
}

/** The canonical renderer for scored takes; auditions cannot change its rendering mode. */
export async function renderRecordedPcm(source: Pcm, program: RenderProgram,
  signal: AbortSignal): Promise<Result<RenderedTake>> {
  if (signal.aborted) return cancelled();
  const valid = validateProgram(source, program);
  if (!valid.ok) return valid;
  const result = await renderRealtime(source, program, signal);
  // Cancellation may arrive while the realtime graph is closing, after it produced samples.
  return signal.aborted ? cancelled() : result;
}

/** Fast preview for the player's explicit intermediate-strength audition, never used for scoring. */
export async function renderAuditionPcm(source: Pcm, program: RenderProgram,
  signal: AbortSignal): Promise<Result<RenderedTake>> {
  if (signal.aborted) return cancelled();
  const valid = validateProgram(source, program);
  if (!valid.ok) return valid;
  if (typeof OfflineAudioContext === 'function') {
    try {
      const value = await renderOffline(source, program, signal);
      return signal.aborted ? cancelled() : { ok: true, value };
    } catch {
      // Discard all offline output on failure. Cancellation never starts the fallback.
      if (signal.aborted) return cancelled();
    }
  }
  const result = await renderRealtime(source, program, signal);
  return signal.aborted ? cancelled() : result;
}

async function renderRealtime(source: Pcm, program: RenderProgram,
  signal: AbortSignal): Promise<Result<RenderedTake>> {
  let context: AudioContext | undefined;
  let stage = 'audio context';
  try {
    context = new AudioContext({ sampleRate: source.sampleRate });
    await abortable(context.resume(), signal);
    stage = 'capture worklet';
    await abortable(prepareCollector(context), signal);
    const output = new Float32Array(Math.round(program.durationSeconds * context.sampleRate));
    let latencySeconds = 0;

    // One scheduled segment per processor avoids the library's future-schedule replacement
    // semantics. Every output span is rendered from its corresponding recorded source span.
    // A disconnected input is deliberate: this is buffer processing, not live monitoring.
    for (const span of program.spans) {
      if (signal.aborted) return cancelled();
      if (copyPreservedSpan(source, output, span)) continue;
      stage = `processor setup: ${span.id}`;
      const pending = SignalsmithStretch(context, {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
      });
      void pending.then(node => {
        if (signal.aborted || context?.state === 'closed') { node.disconnect(); node.port.close(); }
      }, () => undefined);
      const stretch = await abortable(pending, signal);
      const gain = context.createGain();
      let processorFailed = false;
      stretch.addEventListener('processorerror', () => { processorFailed = true; });
      try {
        await abortable(stretch.addBuffers([source.samples.slice()]), signal);
        latencySeconds = Math.max(latencySeconds, await abortable(stretch.latency(), signal));
        const start = context.currentTime + Math.max(0.3, latencySeconds + 0.1);
        const duration = span.targetEnd - span.targetStart;
        gain.gain.value = 0;
        stretch.connect(gain);
        await abortable(stretch.schedule(segmentSchedule(span, start)), signal);
        applySpanFade(gain, start, duration);
        stage = `recorded output: ${span.id}`;
        const samples = await collectWindow(context, gain, start, duration, signal);
        if (processorFailed || samples.some(value => !Number.isFinite(value))) {
          throw new Error('The audio processor failed or returned invalid samples.');
        }
        const offset = Math.round(span.targetStart * context.sampleRate);
        output.set(samples.subarray(0, output.length - offset), offset);
      } finally {
        stretch.disconnect(); stretch.port.close(); gain.disconnect();
      }
    }
    return { ok: true, value: {
      pcm: { id: `${program.id}:pcm`, samples: output, sampleRate: context.sampleRate },
      programId: program.id, sourcePcmId: source.id, mode: 'realtime', latencySeconds,
    } };
  } catch (error) {
    return failure(signal.aborted ? 'CANCELLED' : 'RENDER_FAILED', stage,
      error instanceof Error ? error.message : String(error),
      'Keep the original recording; retry repair in a supported browser.',
      { sourceId: source.id, programId: program.id });
  } finally {
    if (context && context.state !== 'closed') await abortable(context.close(), signal, 1000).catch(() => undefined);
  }
}
