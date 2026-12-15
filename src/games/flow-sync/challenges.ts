import { createSimulation } from "./simulation";
import type { AttemptSettings, JobDefinition, SimulationConfig, FactoryWorld } from "./types";

export interface Challenge {
  id: string; name: string; brief: string; hint: string;
  band: readonly [number, number]; holdMs: number; limitMs: number;
  products: number; synchronize: boolean; initialTank: number;
  lag: number; drain: number; jobs: JobDefinition[];
  disturbances: NonNullable<SimulationConfig["disturbances"]>;
}
const line = (id: string, prep: number, fill = 10000): JobDefinition[] => [
  { id: `${id}-prep`, label: `${id} Prep`, dependencies: [], durationMs: prep },
  { id: `${id}-check`, label: `${id} Check`, dependencies: [`${id}-prep`], durationMs: 2000 },
  { id: `${id}-fill`, label: `${id} Fill`, dependencies: [`${id}-check`], durationMs: fill, drawPerSecond: 2 },
  { id: `${id}-pack`, label: `${id} Pack`, dependencies: [`${id}-fill`], durationMs: 2000, product: true },
];
export const challenges: readonly Challenge[] = [
  { id: "steady", name: "01 / Find your balance", brief: "Deliver one batch, then hold the tank at 45-55% for 20 seconds. The continuous outlet never stops.",
    hint: "A tiny Kp leaves the tank below target under constant demand. Try raising it, then use a little Ki to remove persistent error.",
    band: [45, 55], holdMs: 20000, limitMs: 70000, products: 1, synchronize: false,
    initialTank: 35, lag: 1, drain: 1.5, jobs: line("A", 2000), disturbances: [] },
  { id: "dispatch", name: "02 / Break the barrier", brief: "Deliver two batches and hold 45-55% for 12 seconds. Compare DAG backfill with batch barriers using the same controller.",
    hint: "A ready node is not necessarily running. Watch idle workers while the slow preparation job holds up a batch wave. Feed drops at 20s for 8s.",
    band: [45, 55], holdMs: 12000, limitMs: 70000, products: 2, synchronize: false,
    initialTank: 50, lag: 1.5, drain: 1.5, jobs: [...line("A", 2000, 18000), ...line("B", 10000, 8000)],
    disturbances: [{ atMs: 20000, durationMs: 8000, inflowMultiplier: 0.55 }] },
  { id: "handoff", name: "03 / Right on time", brief: "Deliver the second batch with the tank at 49-51%. You have 0.5 seconds after final delivery to align both systems.",
    hint: "This is a timing challenge, not a long stability hold. Tune the controller against the batch finish event; compare attempts with the timeline.",
    band: [49, 51], holdMs: 0, limitMs: 60000, products: 2, synchronize: true,
    initialTank: 50, lag: 1, drain: 1.5, jobs: [...line("A", 2000), ...line("B", 7000)], disturbances: [] },
];
export const referenceSettings: AttemptSettings = { kp: 2, ki: 0.12, kd: 0.15, setpoint: 50, workers: 2, policy: "dag" };
export const starterSettings: AttemptSettings = { kp: 0.15, ki: 0, kd: 0, setpoint: 50, workers: 2, policy: "dag" };
export interface ChallengeFrame {
  world: FactoryWorld; status: "running" | "won" | "lost";
  inBand: boolean; heldMs: number; progress: number; reason: string;
}

/** Evaluates every simulation tick, not every React render or animation frame. */
export function createChallenge(id: string, input: AttemptSettings = starterSettings) {
  const level = challenges.find(c => c.id === id);
  if (!level) throw new Error(`Unknown level: ${id}`);
  const settings = { ...input };
  const config: SimulationConfig = {
    tickMs: 100, tankCapacity: 100, initialTankLevel: level.initialTank,
    pid: { setpoint: settings.setpoint, kp: settings.kp, ki: settings.ki, kd: settings.kd, minOutput: 0, maxOutput: 10 },
    batch: { startAtMs: 2000, requiredVolume: level.jobs.reduce((n, j) => n + (j.drawPerSecond ?? 0) * j.durationMs / 1000, 0), consumptionRatePerSecond: 2 },
    baseDrainPerSecond: level.drain, producerLagSeconds: level.lag,
    dag: { jobs: level.jobs, workers: settings.workers, policy: settings.policy }, disturbances: level.disturbances,
  };
  const simulation = createSimulation(config);
  let startedHolding: number | null = null;
  let frame = evaluate(simulation.state);
  let frames: ChallengeFrame[] = [frame];
  function evaluate(world: FactoryWorld): ChallengeFrame {
    const inBand = world.tankLevel >= level!.band[0] && world.tankLevel <= level!.band[1];
    const delivered = world.completedBatches >= level!.products;
    if (inBand && delivered) startedHolding ??= world.timeMs;
    else startedHolding = null;
    const heldMs = startedHolding === null ? 0 : world.timeMs - startedHolding;
    const completedAt = world.batch.completedAtMs;
    const windowOpen = completedAt !== null && world.timeMs - completedAt <= 500;
    const succeeded = level!.synchronize ? delivered && inBand && windowOpen : delivered && inBand && heldMs >= level!.holdMs;
    const missedHandoff = level!.synchronize && completedAt !== null && world.timeMs - completedAt > 500;
    const spilled = world.spilledVolume > 0.1;
    const timedOut = world.timeMs >= level!.limitMs;
    const status = spilled ? "lost" : succeeded ? "won" : timedOut || missedHandoff ? "lost" : "running";
    const reason = spilled ? "Tank overflowed. Reduce aggressive tuning or lower the setpoint."
      : succeeded ? level!.synchronize ? "Final batch and tank aligned inside the handoff window." : "Delivery target and continuous stability hold both proven."
      : missedHandoff ? "Handoff window missed: the final batch arrived outside the tank target band."
      : timedOut ? "Time expired. Inspect tank error, fluid starvation, and ready queues, then tune and retry."
      : !inBand ? `Tank outside ${level!.band[0]}-${level!.band[1]}%. Stability timer resets.`
      : !delivered ? `Tank in band; waiting for ${level!.products - world.completedBatches} more delivery.`
      : level!.synchronize ? "Final delivery window is open." : "Both conditions hold. Keep the tank in band.";
    return { world, inBand, heldMs, status, reason,
      progress: status === "won" ? 1 : level!.synchronize ? (delivered ? 0.5 : 0) : Math.min(1, heldMs / level!.holdMs) };
  }
  return { level, settings, config,
    get frame() { return frame; }, get frames(): readonly ChallengeFrame[] { return frames; },
    step() {
      if (frame.status !== "running") return frame;
      frame = evaluate(simulation.step()); frames = [...frames, frame]; return frame;
    },
  };
}
