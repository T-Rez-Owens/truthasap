import { useCallback, useEffect, useState } from "react";

import { createLevelOne } from "./level-one";
import type { ObjectiveResult } from "./objectives";
import type { WorldState } from "./types";

export interface FlowSyncRunner {
  world: WorldState;
  objective: ObjectiveResult;
  running: boolean;
  telemetry: ReturnType<typeof createLevelOne>["simulation"]["telemetry"];
  play(): void;
  pause(): void;
  step(): void;
  reset(): void;
}

export function useFlowSyncRunner(): FlowSyncRunner {
  const [session] = useState(createLevelOne);
  const [world, setWorld] = useState<WorldState>(session.simulation.state);
  const [objective, setObjective] = useState<ObjectiveResult>(() =>
    session.objective.evaluate(session.simulation.state),
  );
  const [running, setRunning] = useState(false);

  const step = useCallback(() => {
    const nextWorld = session.simulation.step();
    const nextObjective = session.objective.evaluate(nextWorld);

    setWorld(nextWorld);
    setObjective(nextObjective);

    if (nextObjective.status === "succeeded") {
      setRunning(false);
    }
  }, [session]);

  useEffect(() => {
    if (!running) {
      return;
    }

    const intervalId = window.setInterval(step, 100);
    return () => window.clearInterval(intervalId);
  }, [running, step]);

  const reset = useCallback(() => {
    setRunning(false);
    session.simulation.reset();
    session.objective.reset();

    const resetWorld = session.simulation.state;
    setWorld(resetWorld);
    setObjective(session.objective.evaluate(resetWorld));
  }, [session]);

  return {
    world,
    objective,
    running,
    telemetry: session.simulation.telemetry,
    play: () => setRunning(true),
    pause: () => setRunning(false),
    step,
    reset,
  };
}
