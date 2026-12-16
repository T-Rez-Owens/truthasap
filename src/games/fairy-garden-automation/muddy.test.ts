import { describe, expect, it } from "vitest";
import { driverLevels } from "./abilities";
import { freshMeadow } from "./meadow";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { spyClue } from "./spy";
import {
  DESIGNS, NO_BOOSTS, catchUpWorld, makeMachine, newWorld, nextDesign, spotRoom,
  stepWorld, syncWalkers, useTool,
} from "./world";

describe("Muddy Meadows drivers", () => {
  it("seats each town's drivers independently and releases abandoned work when a driver moves", () => {
    const world = newWorld();
    const friends = [
      { home: "muddy", level: 1 }, { home: "emerald", level: 3 }, { home: "muddy", level: 4 },
    ] as const;
    const drivers = driverLevels(friends);
    const excavators = driverLevels(friends, "muddy");
    const digger = makeMachine(world, "digger", 1, 10);
    const tiller = makeMachine(world, "tiller", 10, 2);
    const unicorn = makeMachine(world, "unicorn", 4, 13);
    const truck = makeMachine(world, "truck", 9, 8);
    stepWorld(world, { drivers, excavators, dwarfs: 0 }, NO_BOOSTS, 0.1, 40);
    expect([digger.driver, tiller.driver, unicorn.driver, truck.driver]).toEqual([4, 3, 1, 0]);
    expect(digger.job?.kind).toBe("dig");
    expect(unicorn.job?.kind).toBe("dig");
    stepWorld(world, { drivers: [3, 2, 1], excavators: [], dwarfs: 0 }, NO_BOOSTS, 0.1, 40);
    expect([digger.driver, tiller.driver, unicorn.driver, truck.driver]).toEqual([0, 3, 0, 2]);
    expect(digger.job).toBeNull();
    expect(unicorn.job).toBeNull();
  });

  it("lets a staffed excavator claim fresh mud before a walker and uncovers the next site faster", () => {
    const world = newWorld();
    world.spots = [];
    syncWalkers(world, [{ id: 5, home: "muddy", level: 1 }], () => 0.5);
    const digger = makeMachine(world, "digger", 1, 10);
    const crew = { drivers: [], excavators: [1], dwarfs: 0 };
    const events = stepWorld(world, crew, NO_BOOSTS, 6, 40, () => 0.5);
    expect(events.some(e => e.kind === "spot")).toBe(true);
    expect(digger.job?.kind).toBe("dig");
    expect(world.walkers[0]?.spot).toBeNull();
    expect(spotRoom(8, 2)).toBe(6);
  });

  it("removes a seated worker from foot duty when an excavator finishes printing offline", () => {
    const world = newWorld();
    syncWalkers(world, [
      { id: 1, home: "muddy", level: 1 }, { id: 2, home: "muddy", level: 2 },
    ], () => 0.5);
    world.printing = { kind: "digger", t: 0.999 };
    const crew = { drivers: [], excavators: [2, 1], dwarfs: 1 };
    const away = catchUpWorld(world, crew, NO_BOOSTS, 1, 40, () => 0.5);
    expect(away.printed).toEqual(["digger"]);
    expect(world.machines[0]?.driver).toBe(2);
    expect(world.walkers.map(w => w.id)).toEqual([1]);
  });
});

describe("Construction plans", () => {
  it("recovers supplies from mined dirt without advancing the spy trail", () => {
    const meadow = freshMeadow();
    meadow.blue = true;
    const world = newWorld(meadow);
    const digger = makeMachine(world, "digger", 1, 10);
    const first = spyClue(world, 1)!;
    expect(first.step).toBe(1);
    expect(useTool(world, digger, 40, NO_BOOSTS)).toEqual([]);
    expect(world.plans).toBe(0);
    meadow.dirt = 2;
    const scoop = useTool(world, digger, 40, NO_BOOSTS, () => 0.5);
    expect(Object.values(digger.cargo).every(n => n === 0)).toBe(true);
    expect(scoop.reduce((sum, e) => sum + (e.metal ?? 0), 0)).toBe(2);
    expect(scoop.reduce((sum, e) => sum + (e.plans ?? 0), 0)).toBe(2);
    const restored = loadWorld(parseWorld(saveWorld(world)));
    expect(restored.plans).toBe(2);
    expect(restored.meadow).toMatchObject({ dirt: 0, mud: 2 });
    expect(nextDesign(restored)?.kind).toBe("tiller");
    expect(spyClue(restored, 1)).toEqual(first);
  });

  it("keeps metal and plans in offline rewards after every blueprint is complete", () => {
    const world = newWorld();
    for (const d of DESIGNS) world.pieces[d.kind] = d.pieces;
    expect(nextDesign(world)).toBeNull();
    const digger = makeMachine(world, "digger", 1, 10);
    const crew = { drivers: [], excavators: [1], dwarfs: 0 };
    const away = catchUpWorld(world, crew, NO_BOOSTS, 6, 40, () => 0.5);
    expect(away).toMatchObject({ pieces: 0, metal: 2, plans: 2 });
    expect(world.plans).toBe(2);
    expect(Object.values(digger.cargo).every(count => count === 0)).toBe(true);
  });
});
