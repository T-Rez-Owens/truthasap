export type FailureCode = 'INVALID_SONG' | 'MIC_PERMISSION_PENDING' | 'MIC_DENIED' |
  'MIC_NOT_FOUND' | 'AUDIO_UNSUPPORTED' | 'CAPTURE_INTERRUPTED' | 'TIMING_UNCALIBRATED' |
  'NO_USABLE_VOICE' | 'CLIPPED_AUDIO' | 'ALIGNMENT_UNPROVEN' | 'RENDER_FAILED' |
  'VERIFICATION_FAILED' | 'CANCELLED';
export interface Pcm { readonly id: string; readonly samples: Float32Array; readonly sampleRate: number }
export interface Failure {
  readonly code: FailureCode; readonly boundary: string; readonly reason: string;
  readonly evidence: Readonly<Record<string, unknown>>; readonly owner: string;
  readonly nextAction: string; readonly partialAudio?: Pcm;
}
export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: Failure };
export interface RenderSpan {
  readonly id: string; readonly sourceStart: number; readonly sourceEnd: number;
  readonly targetStart: number; readonly targetEnd: number; readonly semitones: number;
  readonly naturalBoundary: boolean;
  readonly preserve?: true;
}
export interface RenderProgram {
  readonly id: string; readonly sourcePcmId: string; readonly durationSeconds: number;
  readonly spans: readonly RenderSpan[];
  readonly songOffsetSeconds?: number;
}
export interface RenderedTake {
  readonly pcm: Pcm; readonly programId: string; readonly sourcePcmId: string;
  readonly mode: 'offline' | 'realtime'; readonly latencySeconds: number;
}
export function failure(code: FailureCode, boundary: string, reason: string,
  nextAction: string, evidence: Readonly<Record<string, unknown>> = {}): { ok: false; error: Failure } {
  return { ok: false, error: { code, boundary, reason, evidence, owner: 'Pitch Wreck', nextAction } };
}
export interface SongEvent {
  readonly id: string; readonly spelling: string; readonly midi: number | null;
  readonly startTick: number; readonly durationTicks: number;
  readonly source: { readonly line: number; readonly column: number; readonly token: string };
}
export interface Song {
  readonly schemaVersion: 1; readonly id: string; readonly tempo: number;
  readonly meter: 2 | 3 | 4; readonly events: readonly SongEvent[];
  readonly totalTicks: number; readonly soundingTicks: number;
}
export interface AudioIdentity { readonly input: string; readonly output: string; readonly sampleRate: number; readonly processing: string; readonly cue: 'audible'|'visual' }
export type Calibration = { readonly status: 'calibrated'; readonly identity: AudioIdentity; readonly delaySeconds: number; readonly uncertaintySeconds: number; readonly pulseCount: number } |
  { readonly status: 'unavailable'; readonly reason: string };
export interface CapturedTake { readonly id: string; readonly song: Song; readonly rulesVersion: string; readonly pcm: Pcm; readonly noise: Pcm; readonly identity: AudioIdentity; readonly calibration: Calibration }
export interface PitchFrame { readonly start: number; readonly end: number; readonly midi: number|null; readonly clarity: number; readonly rms: number; readonly clipped: boolean }
export interface ObservedEvent { readonly id: string; readonly start: number; readonly end: number; readonly midi: number; readonly confident: boolean }
export interface Analysis { readonly pcmId: string; readonly frames: readonly PitchFrame[]; readonly events: readonly ObservedEvent[]; readonly voicedFraction: number; readonly clippedFraction: number; readonly noiseRms: number; readonly duration: number }
export interface NoteMapping { readonly noteId: string; readonly eventId: string; readonly sourceStart: number; readonly sourceEnd: number; readonly targetStart: number; readonly targetEnd: number; readonly naturalBoundary: boolean }
export interface Alignment { readonly program: RenderProgram; readonly mappings: readonly NoteMapping[]; readonly missing: readonly string[]; readonly extras: readonly string[]; readonly warnings: readonly string[] }
export interface PitchEvidence { readonly start: number; readonly duration: number; readonly sourceMidi: number; readonly targetMidi: number; readonly outputMidi: number; readonly qualified: boolean }
export interface RhythmEvidence { readonly noteId: string; readonly weight: number; readonly sourceStart: number; readonly targetStart: number; readonly outputStart: number; readonly sourceDuration: number; readonly targetDuration: number; readonly outputDuration: number; readonly naturalBoundary: boolean; readonly qualified: boolean }
export interface Verification { readonly takeId: string; readonly songId: string; readonly rulesVersion: string; readonly wholeDuration: number; readonly beatSeconds: number; readonly pitch: readonly PitchEvidence[]; readonly rhythm: readonly RhythmEvidence[]; readonly calibration: Calibration }
export interface MetricScore { readonly points: number|null; readonly coverage: number; readonly status: 'scored'|'partial'|'practice'|'not-scored'; readonly eligible: boolean; readonly explanation: string }
export interface RepairBill { readonly pitch: MetricScore; readonly rhythm: MetricScore }
export interface RepairResult { readonly take: CapturedTake; readonly original: Analysis; readonly output: Analysis; readonly alignment: Alignment; readonly rendered: RenderedTake; readonly verification: Verification; readonly bill: RepairBill }
export interface Progress { readonly takeId: string; readonly stage: 'analyze'|'align'|'render'|'verify'|'score'; readonly fraction: number }
