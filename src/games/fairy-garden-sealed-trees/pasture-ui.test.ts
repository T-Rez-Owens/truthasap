import { describe, expect, it } from "vitest";
import { ISLES } from "./geography";
import { freshMeadow } from "./meadow";
import { pastureState } from "./pasture-ui";
import { HIRE_FOOD, placeBlanket } from "./picnic";
import { newWorld, plotAt, setLand } from "./world";

describe("Emerald Valley guidance", () => {
  it("keeps every missing requirement visible until all three are ready", () => {
    const world = newWorld(freshMeadow());
    world.picnic.food = 0;
    expect(pastureState(world, 6)).toMatchObject({ plots: 1, blankets: 1, food: HIRE_FOOD, capacity: 6 });
    expect(placeBlanket(world, { x: 8, y: 2 })).toBeNull();
    expect(pastureState(world, 6)).toMatchObject({ plots: 1, blankets: 0, food: HIRE_FOOD, capacity: 6 });
    setLand(world, { x: 9, y: 1, height: 0, terrain: "field" });
    world.picnic.food = HIRE_FOOD;
    expect(pastureState(world, 6)).toMatchObject({ plots: 0, blankets: 0, food: 0, capacity: 7 });
  });

  it("counts only the current island for plot navigation and shares its support with the town", () => {
    const world = newWorld(freshMeadow());
    world.opened = 1;
    world.activeIsland = 0;
    const { x, y } = ISLES[0]!;
    expect(pastureState(world, 6).plots).toBe(1);
    setLand(world, { x: x + 1, y: y + 1, terrain: "field", height: 0 });
    plotAt(world, x + 1, y + 1)!.stage = "ripe";
    expect(pastureState(world, 6)).toMatchObject({
      plots: 0, blankets: 1, counts: { wild: 0, tilled: 0, growing: 0, ripe: 1 },
    });
    world.activeIsland = -1;
    expect(pastureState(world, 6).counts.ripe).toBe(0);
  });
});
