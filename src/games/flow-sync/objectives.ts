import type { WorldState } from "./types";

export interface PredicateResult {
  satisfied: boolean;
  evidence: string;
}

export type WorldPredicate = (world: WorldState) => PredicateResult;

export type ObjectiveStatus = "running" | "succeeded";

export interface ObjectiveResult {
  status: ObjectiveStatus;
  satisfiedNow: boolean;
  progress: number;
  satisfiedForMs: number;
  transitionAtMs: number | null;
  evidence: string[];
}

export interface ObjectiveEvaluator {
  evaluate(world: WorldState): ObjectiveResult;
  reset(): void;
}

export function metricBand(
  label: string,
  select: (world: WorldState) => number,
  min: number,
  max: number,
): WorldPredicate {
  return (world) => {
    const value = select(world);
    return {
      satisfied: value >= min && value <= max,
      evidence: `${label}=${value.toFixed(2)} target=[${min}, ${max}]`,
    };
  };
}

export function minimumMetric(
  label: string,
  select: (world: WorldState) => number,
  minimum: number,
): WorldPredicate {
  return (world) => {
    const value = select(world);
    return {
      satisfied: value >= minimum,
      evidence: `${label}=${value.toFixed(2)} minimum=${minimum}`,
    };
  };
}

export class ReachObjective implements ObjectiveEvaluator {
  private succeededAtMs: number | null = null;

  constructor(private readonly predicate: WorldPredicate) {}

  evaluate(world: WorldState): ObjectiveResult {
    const result = this.predicate(world);

    if (result.satisfied && this.succeededAtMs === null) {
      this.succeededAtMs = world.timeMs;
    }

    const succeeded = this.succeededAtMs !== null;

    return {
      status: succeeded ? "succeeded" : "running",
      satisfiedNow: result.satisfied,
      progress: succeeded ? 1 : 0,
      satisfiedForMs: 0,
      transitionAtMs: this.succeededAtMs,
      evidence: [result.evidence],
    };
  }

  reset(): void {
    this.succeededAtMs = null;
  }
}

export class HoldObjective implements ObjectiveEvaluator {
  private holdStartedAtMs: number | null = null;
  private succeededAtMs: number | null = null;

  constructor(
    private readonly predicates: readonly WorldPredicate[],
    private readonly durationMs: number,
  ) {
    if (durationMs <= 0) {
      throw new Error("HoldObjective durationMs must be greater than zero.");
    }
  }

  evaluate(world: WorldState): ObjectiveResult {
    const results = this.predicates.map((predicate) => predicate(world));
    const satisfiedNow = results.every((result) => result.satisfied);

    if (this.succeededAtMs === null) {
      if (satisfiedNow) {
        this.holdStartedAtMs ??= world.timeMs;
        if (world.timeMs - this.holdStartedAtMs >= this.durationMs) {
          this.succeededAtMs = world.timeMs;
        }
      } else {
        this.holdStartedAtMs = null;
      }
    }

    const satisfiedForMs =
      this.holdStartedAtMs === null ? 0 : world.timeMs - this.holdStartedAtMs;

    return {
      status: this.succeededAtMs === null ? "running" : "succeeded",
      satisfiedNow,
      progress: Math.min(1, satisfiedForMs / this.durationMs),
      satisfiedForMs,
      transitionAtMs: this.succeededAtMs,
      evidence: results.map((result) => result.evidence),
    };
  }

  reset(): void {
    this.holdStartedAtMs = null;
    this.succeededAtMs = null;
  }
}

export class SynchronizeObjective implements ObjectiveEvaluator {
  private firstSatisfiedAtMs: number | null = null;
  private succeededAtMs: number | null = null;

  constructor(
    private readonly predicates: readonly WorldPredicate[],
    private readonly toleranceMs: number,
  ) {
    if (predicates.length < 2) {
      throw new Error("SynchronizeObjective requires at least two predicates.");
    }
    if (toleranceMs < 0) {
      throw new Error("SynchronizeObjective toleranceMs cannot be negative.");
    }
  }

  evaluate(world: WorldState): ObjectiveResult {
    const results = this.predicates.map((predicate) => predicate(world));
    const satisfiedCount = results.filter((result) => result.satisfied).length;

    if (this.succeededAtMs === null) {
      if (satisfiedCount === 0) {
        this.firstSatisfiedAtMs = null;
      } else {
        this.firstSatisfiedAtMs ??= world.timeMs;
        const withinWindow = world.timeMs - this.firstSatisfiedAtMs <= this.toleranceMs;

        if (satisfiedCount === results.length && withinWindow) {
          this.succeededAtMs = world.timeMs;
        } else if (!withinWindow) {
          this.firstSatisfiedAtMs = world.timeMs;
        }
      }
    }

    return {
      status: this.succeededAtMs === null ? "running" : "succeeded",
      satisfiedNow: satisfiedCount === results.length,
      progress: satisfiedCount / results.length,
      satisfiedForMs:
        this.firstSatisfiedAtMs === null ? 0 : world.timeMs - this.firstSatisfiedAtMs,
      transitionAtMs: this.succeededAtMs,
      evidence: results.map((result) => result.evidence),
    };
  }

  reset(): void {
    this.firstSatisfiedAtMs = null;
    this.succeededAtMs = null;
  }
}
