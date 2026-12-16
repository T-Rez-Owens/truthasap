import { describe, expect, it } from "vitest";
import { createDefense, keyDefense, stepDefense, tapDefense } from "./defense";
import { TOP_GEM } from "./palette";

describe("Scorch Bug Siege", () => {
  it("lets players plan before starting and spend only earned dew", () => {
    const state = createDefense(TOP_GEM);
    tapDefense(state, 880, 555);
    stepDefense(state, 5);
    expect(state.phase).toBe("ready");
    expect(state.dew).toBe(9);
    tapDefense(state, 742, 220);
    tapDefense(state, 742, 220);
    tapDefense(state, 742, 220);
    expect(state.beds[0]?.level).toBe(2);
    expect(state.dew).toBe(2);
    tapDefense(state, 880, 555);
    stepDefense(state, 1.5);
    expect(state.phase).toBe("play");
    expect(state.shots).toHaveLength(2);
    expect(state.gem).toBe(TOP_GEM);
    expect(state.shots[0]?.damage).toBeGreaterThan(1);
  });

  it("pauses play and purchases, and ends on defeat if a trail is left undefended", () => {
    const state = createDefense(0);
    keyDefense(state, "1");
    keyDefense(state, "Enter");
    stepDefense(state, 1);
    keyDefense(state, "Enter");
    const before = structuredClone(state);
    stepDefense(state, 50);
    keyDefense(state, "2");
    expect(state).toEqual(before);
    keyDefense(state, "Enter");
    stepDefense(state, 50);
    expect(state.hearts).toBe(0);
    expect(state.phase).toBe("lost");
  });

  it("can clear three waves with starter pink gems by evolving flowers on both trails", () => {
    const state = createDefense(0);
    for (const key of ["1", "2", "7", "Enter"]) keyDefense(state, key);
    for (let i = 0; i < 50 && state.phase === "play"; i++) {
      stepDefense(state, 2);
      for (const key of "771122") keyDefense(state, key);
      expect(state.dew).toBeGreaterThanOrEqual(0);
    }
    expect(state.beds[6]?.level).toBe(3);
    expect(state.wave).toBe(2);
    expect(state.bugs).toHaveLength(0);
    expect(state.phase).toBe("won");
    const result = structuredClone(state);
    keyDefense(state, "4");
    stepDefense(state, 4);
    expect(state).toEqual(result);
  });
});
