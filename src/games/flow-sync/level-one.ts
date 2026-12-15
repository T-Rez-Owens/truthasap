import {
  HoldObjective,
  metricBand,
  minimumMetric,
} from "./objectives";
import { createSimulation } from "./simulation";
import type { SimulationConfig } from "./types";

export const levelOneConfig: SimulationConfig = {
  tickMs: 100,
  tankCapacity: 100,
  initialTankLevel: 50,
  pid: {
    setpoint: 50,
    kp: 2,
    ki: 0.15,
    kd: 0.05,
    minOutput: 0,
    maxOutput: 8,
  },
  batch: {
    startAtMs: 5_000,
    requiredVolume: 10,
    consumptionRatePerSecond: 2,
  },
};

export function createLevelOne() {
  const simulation = createSimulation(levelOneConfig);
  const objective = new HoldObjective(
    [
      metricBand("tankLevel", (world) => world.tankLevel, 45, 55),
      minimumMetric(
        "completedBatches",
        (world) => world.completedBatches,
        1,
      ),
    ],
    20_000,
  );

  return { simulation, objective };
}
