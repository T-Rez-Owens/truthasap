import { describe, expect, it } from "vitest";
import { driverLevels } from "./abilities";
import { loadWorld, parseWorld, saveWorld } from "./save";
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
  it("awards one plan for a scoop while blueprints still need pieces", () => {
    const world = newWorld();
    const digger = makeMachine(world, "digger", 1, 10);
    const scoop = useTool(world, digger, 40, NO_BOOSTS, () => 0.5);
    expect(digger.cargo.tiller).toBe(2);
    expect(world.plans).toBe(1);
    expect(scoop.reduce((sum, e) => sum + (e.plans ?? 0), 0)).toBe(1);
    expect(nextDesign(world)?.kind).toBe("spreader");
    expect(loadWorld(parseWorld(saveWorld(world))).plans).toBe(1);
  });

  it("turns each surplus piece into a plan plus metal and keeps both in offline rewards", () => {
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
