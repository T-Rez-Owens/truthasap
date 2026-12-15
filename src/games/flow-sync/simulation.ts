import type { JobState, SimulationConfig, TelemetrySample, FactoryWorld } from "./types";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export interface Simulation {
  readonly state: FactoryWorld;
  readonly telemetry: readonly TelemetrySample[];
  step(): FactoryWorld;
  runFor(durationMs: number): FactoryWorld;
  reset(): void;
}

/** One fixed clock owns both discrete jobs and continuous material balance. */
export function createSimulation(input: SimulationConfig): Simulation {
  const config = structuredClone(input);
  validateConfig(config);
  const dt = config.tickMs / 1000;
  const workers = config.dag?.workers ?? 1;
  const definitions = config.dag?.jobs ?? [{
    id: "batch", label: "Batch", dependencies: [], product: true,
    durationMs: config.batch.requiredVolume / config.batch.consumptionRatePerSecond * 1000,
    drawPerSecond: config.batch.consumptionRatePerSecond,
  }];
  const initial = (): FactoryWorld => ({
    timeMs: 0, tankLevel: config.initialTankLevel, tankCapacity: config.tankCapacity,
    pid: { integral: 0, previousError: config.pid.setpoint - config.initialTankLevel, output: 0 },
    batch: { state: "waiting", ...config.batch, consumedVolume: 0, startedAtMs: null, completedAtMs: null },
    completedBatches: 0, starvationVolume: 0,
    jobs: definitions.map(job => ({ ...job, dependencies: [...job.dependencies],
      status: "blocked", elapsedMs: 0, startedAtMs: null, completedAtMs: null,
      workerId: null, starved: false, reason: "Waiting for release" })),
    inflowPerSecond: 0, outflowPerSecond: 0, totalInflow: 0, totalOutflow: 0, spilledVolume: 0,
  });
  let state = initial();
  let telemetry: TelemetrySample[] = [sample(state)];

  function explain(jobs: JobState[], time: number): void {
    const busy = jobs.filter(j => j.status === "running").length;
    for (const job of jobs) {
      if (job.status === "complete" || job.status === "running") continue;
      const missing = job.dependencies.filter(id => jobs.find(j => j.id === id)?.status !== "complete");
      if (time < config.batch.startAtMs) {
        job.status = "blocked"; job.reason = `Released at ${config.batch.startAtMs / 1000}s`;
      } else if (missing.length) {
        job.status = "blocked"; job.reason = `Waiting for ${missing.join(", ")}`;
      } else {
        job.status = "ready";
        job.reason = config.dag?.policy === "batch" && busy > 0
          ? "Ready; batch barrier waits for the running wave"
          : busy >= workers ? "Ready; waiting for a free worker" : "Ready; dispatch on next tick";
      }
    }
  }
  explain(state.jobs, 0);
  freezeWorld(state);

  function step(): FactoryWorld {
    const jobs = state.jobs.map(j => ({ ...j, dependencies: [...j.dependencies] }));
    explain(jobs, state.timeMs);
    const active = jobs.filter(j => j.status === "running");
    const barrier = config.dag?.policy === "batch" && active.length > 0;
    if (!barrier) {
      const occupied = new Set(active.map(j => j.workerId));
      for (const job of jobs.filter(j => j.status === "ready")) {
        const worker = Array.from({ length: workers }, (_, i) => i + 1).find(id => !occupied.has(id));
        if (worker === undefined) break;
        occupied.add(worker);
        Object.assign(job, { status: "running", startedAtMs: state.timeMs, workerId: worker, reason: "Processing" });
      }
    }
    const error = config.pid.setpoint - state.tankLevel;
    const derivative = (error - state.pid.previousError) / dt;
    const proposedIntegral = state.pid.integral + error * dt;
    const raw = (integral: number) => config.pid.kp * error + config.pid.ki * integral + config.pid.kd * derivative;
    // Conditional integration: do not accumulate error into an already saturated actuator.
    const proposedOutput = raw(proposedIntegral);
    const windsUp = (proposedOutput > config.pid.maxOutput && error > 0)
      || (proposedOutput < config.pid.minOutput && error < 0);
    const integral = windsUp ? state.pid.integral : proposedIntegral;
    const output = clamp(raw(integral), config.pid.minOutput, config.pid.maxOutput);
    const multiplier = (config.disturbances ?? []).reduce((m, d) =>
      state.timeMs >= d.atMs && state.timeMs < d.atMs + d.durationMs ? m * d.inflowMultiplier : m, 1);
    const lag = config.producerLagSeconds ?? 0;
    const alpha = lag === 0 ? 1 : 1 - Math.exp(-dt / lag);
    const inflowPerSecond = state.inflowPerSecond + (output * multiplier - state.inflowPerSecond) * alpha;
    const inflow = inflowPerSecond * dt;
    const running = jobs.filter(j => j.status === "running");
    const demand = (j: JobState) => (j.drawPerSecond ?? 0) * Math.min(dt, (j.durationMs - j.elapsedMs) / 1000);
    const batchRequest = running.reduce((n, j) => n + demand(j), 0);
    const drain = (config.baseDrainPerSecond ?? 0) * dt;
    const request = batchRequest + drain;
    // Incoming fluid can be used within this tick. Overflow is explicit, never silently discarded.
    const available = state.tankLevel + inflow;
    const ratio = request > 0 ? Math.min(1, available / request) : 1;
    const outflow = request * ratio;
    const spilled = Math.max(0, available - outflow - state.tankCapacity);
    const nextTime = state.timeMs + config.tickMs;
    for (const job of running) {
      const fraction = (job.drawPerSecond ?? 0) > 0 ? ratio : 1;
      job.elapsedMs = Math.min(job.durationMs, job.elapsedMs + Math.min(config.tickMs, job.durationMs - job.elapsedMs) * fraction);
      job.starved = fraction < 1 - 1e-9;
      job.reason = job.starved ? "Running; insufficient fluid, progress slowed" : "Processing";
      if (job.durationMs - job.elapsedMs < 1e-7) {
        job.elapsedMs = job.durationMs; job.status = "complete";
        job.completedAtMs = nextTime; job.workerId = null; job.starved = false; job.reason = "Complete";
      }
    }
    const completedBatches = jobs.filter(j => j.product && j.status === "complete").length;
    const productCount = definitions.filter(j => j.product).length;
    const draws = jobs.filter(j => (j.drawPerSecond ?? 0) > 0);
    const consumedVolume = draws.reduce((n, j) => n + j.elapsedMs / 1000 * (j.drawPerSecond ?? 0), 0);
    const firstStart = draws.map(j => j.startedAtMs).filter((t): t is number => t !== null);
    const done = productCount > 0 && completedBatches === productCount;
    explain(jobs, nextTime);
    state = {
      timeMs: nextTime, tankCapacity: config.tankCapacity,
      tankLevel: clamp(available - outflow - spilled, 0, config.tankCapacity),
      pid: { integral, previousError: error, output }, jobs,
      batch: { ...state.batch, consumedVolume,
        state: done ? "complete" : firstStart.length ? "running" : "waiting",
        startedAtMs: firstStart.length ? Math.min(...firstStart) : null,
        completedAtMs: done ? state.batch.completedAtMs ?? nextTime : null },
      completedBatches, starvationVolume: state.starvationVolume + request - outflow,
      inflowPerSecond, outflowPerSecond: outflow / dt,
      totalInflow: state.totalInflow + inflow, totalOutflow: state.totalOutflow + outflow,
      spilledVolume: state.spilledVolume + spilled,
    };
    freezeWorld(state);
    telemetry = [...telemetry, sample(state)];
    return state;
  }
  return {
    get state() { return state; }, get telemetry() { return Object.freeze(telemetry); }, step,
    runFor(durationMs) {
      if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs % config.tickMs !== 0) {
        throw new Error("runFor requires a finite non-negative multiple of tickMs");
      }
      for (let i = 0; i < durationMs / config.tickMs; i++) step();
      return state;
    },
    reset() { state = initial(); explain(state.jobs, 0); freezeWorld(state); telemetry = [sample(state)]; },
  };
}
function sample(s: FactoryWorld): TelemetrySample {
  return { timeMs: s.timeMs, tankLevel: s.tankLevel, pidOutput: s.pid.output,
    batchState: s.batch.state, batchConsumedVolume: s.batch.consumedVolume,
    completedBatches: s.completedBatches, starvationVolume: s.starvationVolume };
}
function validateConfig(c: SimulationConfig): void {
  const finite = (key: string, value: number, min = 0) => {
    if (!Number.isFinite(value) || value < min) throw new Error(`${key} must be finite and >= ${min}`);
  };
  finite("tickMs", c.tickMs, 1);
  if (!Number.isInteger(c.tickMs)) throw new Error("tickMs must be an integer");
  finite("tankCapacity", c.tankCapacity, Number.MIN_VALUE);
  finite("initialTankLevel", c.initialTankLevel);
  if (c.initialTankLevel > c.tankCapacity) throw new Error("initialTankLevel exceeds capacity");
  for (const key of ["setpoint", "kp", "ki", "kd", "minOutput", "maxOutput"] as const) finite(`pid.${key}`, c.pid[key]);
  if (c.pid.setpoint > c.tankCapacity || c.pid.minOutput > c.pid.maxOutput) throw new Error("Invalid PID range");
  finite("batch.startAtMs", c.batch.startAtMs);
  finite("batch.requiredVolume", c.batch.requiredVolume, Number.MIN_VALUE);
  finite("batch.consumptionRatePerSecond", c.batch.consumptionRatePerSecond, Number.MIN_VALUE);
  finite("baseDrainPerSecond", c.baseDrainPerSecond ?? 0);
  finite("producerLagSeconds", c.producerLagSeconds ?? 0);
  for (const d of c.disturbances ?? []) {
    finite("disturbance.atMs", d.atMs); finite("disturbance.durationMs", d.durationMs, 1);
    finite("disturbance.inflowMultiplier", d.inflowMultiplier);
  }
  if (!c.dag) return;
  if (!Number.isInteger(c.dag.workers) || c.dag.workers < 1 || c.dag.workers > 8) throw new Error("workers must be 1..8");
  if (!["dag", "batch"].includes(c.dag.policy)) throw new Error("Unknown scheduling policy");
  const jobs = c.dag.jobs;
  if (!jobs.length) throw new Error("DAG cannot be empty");
  if (new Set(jobs.map(j => j.id)).size !== jobs.length) throw new Error("Duplicate job ID");
  const visited = new Set<string>(); const visiting = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) throw new Error(`Dependency cycle at ${id}`);
    if (visited.has(id)) return;
    const job = jobs.find(j => j.id === id);
    if (!job) throw new Error(`Missing dependency ${id}`);
    if (!job.id.trim()) throw new Error("Empty job ID");
    finite(`${id}.durationMs`, job.durationMs, 1); finite(`${id}.drawPerSecond`, job.drawPerSecond ?? 0);
    visiting.add(id); job.dependencies.forEach(visit); visiting.delete(id); visited.add(id);
  };
  jobs.forEach(j => visit(j.id));
}

function freezeWorld(s: FactoryWorld): void {
  for (const job of s.jobs) { Object.freeze(job.dependencies); Object.freeze(job); }
  Object.freeze(s.jobs); Object.freeze(s.pid); Object.freeze(s.batch); Object.freeze(s);
}
