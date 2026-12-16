import { describe, expect, it } from "vitest";
import { createDefense, keyDefense, stepDefense, tapDefense, type DefenseState } from "./defense";
import { TOP_GEM } from "./palette";
import { MAX_HEAT, siegeKit } from "./siege";
import { newWorld } from "./world";

function firstVolley(state: DefenseState) {
  for (let i = 0; i < 180 && !state.shots.length; i++) stepDefense(state, 1 / 60);
  expect(state.shots.length).toBeGreaterThan(0);
}

// Revisit the build order every two seconds. Give the queen priority for rain,
// otherwise slow the bug closest to the gate once it crosses the midpoint.
function play(state: DefenseState, plan = "1234567".repeat(3), rain = true) {
  let next = 0;
  for (let tick = 0; tick < 300; tick++) {
    if (tick % 4 === 0) {
      while (next < plan.length) {
        const before = state.dew;
        keyDefense(state, plan[next]!);
        if (state.dew === before) break;
        next++;
      }
    }
    if (tick === 0) keyDefense(state, "Enter");
    if (rain && !state.rainCooldown) {
      const target = state.bugs.find(b => b.kind === "queen" && b.x <= 830)
        ?? state.bugs.filter(b => b.x <= 490).sort((a, b) => a.x - b.x)[0];
      if (target) keyDefense(state, target.lower ? "e" : "q");
    }
    stepDefense(state, 0.5);
    if (state.phase !== "play") break;
  }
  return state;
}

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
    firstVolley(state);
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

  it("makes three maxed flowers insufficient even with Peach gems", () => {
    const state = play(createDefense(1), "127771122", false);
    expect(state.beds.map(b => b.level)).toEqual([3, 3, 0, 0, 0, 0, 3]);
    expect(state.phase).toBe("lost");
  });

  it("lets Pink win all four waves by covering both trails and timing rain", () => {
    const state = play(createDefense(0));
    expect(state.wave).toBe(3);
    expect(state.bugs).toHaveLength(0);
    expect(state.phase).toBe("won");
    const result = structuredClone(state);
    keyDefense(state, "4");
    stepDefense(state, 4);
    expect(state).toEqual(result);
  });

  it("requires more than Rainbow gems to survive the highest Heat", () => {
    const world = newWorld();
    Object.assign(world.upgrades, { seeders: 1, soil: 1, sunroot: 3 });
    [...world.plots.values()].slice(0, TOP_GEM).forEach((plot, i) => plot.soil = i + 1);
    expect(play(createDefense(TOP_GEM, MAX_HEAT)).phase).toBe("lost");
    const geared = () => createDefense(TOP_GEM, MAX_HEAT, siegeKit(world));
    expect(play(geared(), "127771122").phase).toBe("lost");
    expect(play(geared()).phase).toBe("won");
  });

  it("applies each planted color once and puts farm upgrades to work in battle", () => {
    const world = newWorld();
    const plain = createDefense(1, 1, siegeKit(world));
    const plots = [...world.plots.values()];
    [0, 1, 2, 2].forEach((color, i) => plots[i]!.soil = color);
    Object.assign(world.upgrades, { seeders: 1, soil: 1, sunroot: 3 });
    const boosted = createDefense(1, 1, siegeKit(world));
    expect(boosted.dew).toBe(plain.dew + 2);
    for (const state of [plain, boosted]) {
      keyDefense(state, "1");
      keyDefense(state, "Enter");
      firstVolley(state);
      keyDefense(state, "q");
    }
    expect(boosted.shots[0]!.damage).toBeCloseTo(plain.shots[0]!.damage * 1.08);
    expect(boosted.beds[0]!.cooldown).toBeLessThan(plain.beds[0]!.cooldown);
    expect(boosted.rainCooldown).toBe(8);
  });

  it("slows just one trail, shares the cooldown and freezes both timers on pause", () => {
    const state = createDefense(1);
    keyDefense(state, "5");
    keyDefense(state, "Enter");
    stepDefense(state, 0.5);
    keyDefense(state, "e"); // No bugs on the lower trail yet.
    expect(state.rainCooldown).toBe(0);
    stepDefense(state, 1.5);
    const upper = state.bugs.find(b => !b.lower)!;
    const lower = state.bugs.find(b => b.lower)!;
    const [upperX, lowerX] = [upper.x, lower.x];
    keyDefense(state, "Q");
    tapDefense(state, 690, 550);
    expect(state).toMatchObject({ rainLower: false, rainTime: 3, rainCooldown: 10 });
    keyDefense(state, "Enter");
    stepDefense(state, 12);
    expect(state).toMatchObject({ rainTime: 3, rainCooldown: 10 });
    keyDefense(state, "Enter");
    stepDefense(state, 1);
    expect(upperX - upper.x).toBeCloseTo((lowerX - lower.x) / 4);
    stepDefense(state, 3);
    expect(state.rainTime).toBe(0);
    expect(state.rainCooldown).toBeCloseTo(6);
    stepDefense(state, 6.1);
    tapDefense(state, 690, 550);
    expect(state).toMatchObject({ rainLower: true, rainCooldown: 10 });
  });

  it("sends escorts on both sides of a tougher, faster queen at higher Heat", () => {
    function queen(heat: number) {
      const state = createDefense(1, heat);
      state.wave = 3;
      keyDefense(state, "5");
      keyDefense(state, "Enter");
      stepDefense(state, 6);
      const index = state.bugs.findIndex(b => b.kind === "queen");
      expect(index).toBeGreaterThan(0);
      expect(index).toBeLessThan(state.bugs.length - 1);
      return state.bugs[index]!;
    }
    const first = queen(1);
    const rematch = queen(2);
    expect(rematch.maxHealth).toBeGreaterThan(first.maxHealth);
    expect(rematch.x).toBeLessThan(first.x);
    expect(rematch.lower).not.toBe(first.lower);
  });
});
