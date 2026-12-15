export type BatchState = "waiting" | "running" | "complete";
export type SchedulerPolicy = "dag" | "batch";
export interface PidTuning { setpoint: number; kp: number; ki: number; kd: number }
export interface AttemptSettings extends PidTuning { workers: number; policy: SchedulerPolicy }
export interface JobDefinition {
  id: string;
  label: string;
  dependencies: string[];
  durationMs: number;
  drawPerSecond?: number;
  product?: boolean;
}
export interface JobState extends JobDefinition {
  status: "blocked" | "ready" | "running" | "complete";
  elapsedMs: number;
  startedAtMs: number | null;
  completedAtMs: number | null;
  workerId: number | null;
  starved: boolean;
  reason: string;
}
export interface BatchJobState {
  state: BatchState;
  requiredVolume: number;
  consumedVolume: number;
  consumptionRatePerSecond: number;
  startAtMs: number;
  startedAtMs: number | null;
  completedAtMs: number | null;
}
export interface PidState { integral: number; previousError: number; output: number }
export interface WorldState {
  timeMs: number;
  tankLevel: number;
  tankCapacity: number;
  pid: PidState;
  batch: BatchJobState;
  completedBatches: number;
  starvationVolume: number;
}
export interface FactoryWorld extends WorldState {
  jobs: JobState[];
  inflowPerSecond: number;
  outflowPerSecond: number;
  totalInflow: number;
  totalOutflow: number;
  spilledVolume: number;
}
export interface TelemetrySample {
  timeMs: number;
  tankLevel: number;
  pidOutput: number;
  batchState: BatchState;
  batchConsumedVolume: number;
  completedBatches: number;
  starvationVolume: number;
}
export interface SimulationConfig {
  tickMs: number;
  tankCapacity: number;
  initialTankLevel: number;
  pid: PidTuning & { minOutput: number; maxOutput: number };
  batch: { startAtMs: number; requiredVolume: number; consumptionRatePerSecond: number };
  baseDrainPerSecond?: number;
  producerLagSeconds?: number;
  dag?: { jobs: JobDefinition[]; workers: number; policy: SchedulerPolicy };
  disturbances?: { atMs: number; durationMs: number; inflowMultiplier: number }[];
}
