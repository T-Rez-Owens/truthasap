export const RULES = Object.freeze({ version: 'pitch-wreck-v3', ticksPerBeat: 4,
  maxNotes: 64, maxSeconds: 60, minMidi: 36, maxMidi: 96,
  windowSeconds: 0.09, hopSeconds: 0.01, minHz: 60, maxHz: 2000, minClarity: 0.85,
  noiseMarginDb: 10, clippingFraction: 0.01, coverageThreshold: 0.6,
  pitchDeadband: 0.5, pitchCap: 12, pitchTolerance: 0.5,
  rhythmDeadband: 0.05, rhythmCap: 1, onsetWeight: 0.7, durationWeight: 0.3 });
export const clamp = (x: number, min = 0, max = 1): number => Math.max(min, Math.min(max, x));
export const midiHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const hzMidi = (hz: number): number => 69 + 12 * Math.log2(hz / 440);
export function median(values: readonly number[]): number {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a,b) => a-b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle-1]! + sorted[middle]!) / 2;
}
