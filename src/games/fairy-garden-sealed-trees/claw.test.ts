import { describe, expect, it } from "vitest";
import { createClaw, getClawTarget, keyClaw, stepClaw, tapClaw } from "./claw";

const prizes = ["golden", "jolly", "candy", "moonlight", "santa"].map((itemId) => ({ kindId: "piglet", itemId }));

describe("Costume Claw", () => {
  it("locks the lit prize on tap and only awards it after delivery", () => {
    const state = createClaw(prizes);
    stepClaw(state, 50);
    expect(state.phase).toBe("ready");
    tapClaw(state, 820, 550);
    stepClaw(state, 2.7);
    expect(getClawTarget(state)).toBe(1);
    tapClaw(state, 650, 388);
    stepClaw(state, 1);
    keyClaw(state, " ");
    expect(state.triesLeft).toBe(2);
    expect(state.prize).toBeNull();
    expect(state.phase).toBe("play");
    stepClaw(state, 1.8);
    expect(state.prize).toEqual(prizes[1]);
    expect(state.phase).toBe("won");
    tapClaw(state, 0, 0);
    stepClaw(state, 5);
    expect(state.triesLeft).toBe(2);
  });

  it("allows three misses and never awards a costume for an empty claw", () => {
    const state = createClaw(prizes);
    keyClaw(state, " ");
    for (let i = 1; i <= 3; i += 1) {
      expect(state.phase).toBe("play");
      expect(getClawTarget(state)).toBeNull();
      keyClaw(state, " ");
      stepClaw(state, 1.4);
      expect(state.triesLeft).toBe(3 - i);
    }
    expect(state.phase).toBe("lost");
    expect(state.prize).toBeNull();
  });

  it("slows the belt after a miss and still offers the last remaining costume", () => {
    const state = createClaw(prizes.slice(-1));
    keyClaw(state, "Enter");
    keyClaw(state, " ");
    stepClaw(state, 1.4 + 1.1);
    expect(getClawTarget(state)).toBe(0);
    keyClaw(state, " ");
    stepClaw(state, 3);
    expect(state.prize).toEqual(prizes.at(-1));
    expect(state.phase).toBe("won");
  });

  it("uses a wish star win after the costume collection is complete", () => {
    const state = createClaw([]);
    keyClaw(state, " ");
    stepClaw(state, 0.9);
    keyClaw(state, " ");
    stepClaw(state, 3);
    expect(state.phase).toBe("won");
    expect(state.prize).toBeNull();
  });

  it("keeps every prize catchable across multiple circuits", () => {
    const state = createClaw(prizes);
    keyClaw(state, " ");
    stepClaw(state, 0.9);
    for (let i = 0; i < prizes.length * 3; i += 1) {
      expect(getClawTarget(state)).toBe(i % prizes.length);
      stepClaw(state, 1.8);
    }
  });
});
