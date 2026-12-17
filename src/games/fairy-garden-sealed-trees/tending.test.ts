import { planArea } from "./blueprints";
import { stepExpansion } from "./expansion";
import { describe, expect, it } from "vitest";
import { PORTS } from "./atlas";
import { TRAY_MAX } from "./economy";
import { freshMeadow, PEACH_GOAL, peachRate } from "./meadow";
import { loadWorld, newSave, parseSave, saveWorld } from "./save";
import { stepTending } from "./tending";
import { NO_BOOSTS, makeMachine, newWorld, stepWorld, syncWalkers, type WorldEvent } from "./world";

const crew = { drivers: [], dwarfs: 0 };
const fixed = () => 0.5;
const bunny = { id: 1, kind: "bunny", home: "emerald" as const, level: 1 };

function byField() {
  const world = newWorld(freshMeadow());
  const plot = [...world.plots.values()][0]!;
  syncWalkers(world, [bunny], fixed);
  const friend = world.walkers[0]!;
  Object.assign(friend, { x: plot.x, y: plot.y, wait: 0 });
  return { world, plot, friend };
}

describe("Emerald gardeners", () => {
  it("walks to the crop, feeds it and replants on the same visit as the harvest", () => {
    const { world, plot, friend } = byField();
    friend.x--;
    plot.stage = "wild";
    const events: WorldEvent[] = [];
    stepTending(world, 0.1, TRAY_MAX, events);
    expect(friend.path).toHaveLength(1);
    expect(events).toHaveLength(0);
    stepTending(world, 0.5, TRAY_MAX, events);
    expect(events.map(e => e.kind)).toEqual(["till", "plant"]);
    expect(events.every(e => e.walker === friend.id)).toBe(true);
    expect(plot).toMatchObject({ stage: "growing", fed: true });
    const food = world.picnic.food;
    const harvest = stepWorld(world, crew, NO_BOOSTS, 20, 0, fixed);
    expect(harvest.find(e => e.kind === "harvest")).toMatchObject({ walker: friend.id, food: 2 });
    expect(harvest.flatMap(e => e.gems ?? [])).toEqual([]);
    expect(world.picnic.food).toBe(food + 2);
    expect(plot).toMatchObject({ stage: "growing", grow: 0, fed: true });
  });

  it.each([20, Infinity])("reaches the grass goal with a pig, 3 gardeners and a %s-plot limit", limit => {
    const save = newSave();
    const world = loadWorld(save.world);
    syncWalkers(world, [bunny, { ...bunny, id: 4 }, { ...bunny, id: 5 },
      { id: 2, kind: "piglet", home: "muddy", level: 1 }], fixed);
    const sites = Array.from({ length: 32 }, (_, i) => ({ x: 6 + i % 5, y: 8 + Math.floor(i / 5) }));
    world.meadow!.dirt = 64;
    planArea(save.expansion, world, sites, "field");
    save.expansion.enabled = true;
    const initialFood = world.picnic.food;
    let food = 0;
    for (let i = 0; i < 3800 && !world.meadow!.peachReady; i++) {
      for (const event of stepWorld(world, crew, NO_BOOSTS, 0.1, 0, fixed)) {
        food += event.food ?? 0;
        expect(event.gems).toBeUndefined();
      }
      if (world.plots.size < limit) stepExpansion(save.expansion, save.circuits, world, .1);
    }
    expect(world.meadow!.peachReady).toBe(true);
    expect(peachRate(world.meadow!)).toBeGreaterThanOrEqual(PEACH_GOAL);
    expect(world.meadow!.basket.every(n => n === 0)).toBe(true);
    expect(food).toBeGreaterThanOrEqual(PEACH_GOAL);
    expect(world.picnic.food).toBe(initialFood + food);
    expect(world.plots.size).toBeGreaterThan(6);
    expect(world.plots.size).toBeLessThanOrEqual(limit);
    expect(world.machines).toHaveLength(0);
  });

  it("stores fresh grass separately from legacy basket gems, even across a reload", () => {
    const { world, plot } = byField();
    plot.stage = "ripe";
    plot.fed = true;
    const events: WorldEvent[] = [];
    const reserve = PORTS[0]!.load;
    world.meadow!.basket[1] = 2;
    const food = world.picnic.food;
    expect(stepTending(world, 1, reserve + 1, events)).toBe(reserve);
    expect(events[0]!.gems).toEqual([1]);
    expect(events[1]!.food).toBe(2);
    expect(world.picnic.food).toBe(food + 2);
    expect(world.meadow!.basket[1]).toBe(1);
    expect(peachRate(world.meadow!)).toBe(2);
    const save = { ...newSave(), world: saveWorld(world) };
    const loaded = loadWorld(parseSave(JSON.stringify(save)).world);
    expect(loaded.meadow!.basket[1]).toBe(1);
    const oldRate = peachRate(loaded.meadow!);
    expect(stepTending(loaded, 1, TRAY_MAX, events)).toBe(TRAY_MAX - 1);
    expect(loaded.meadow!.basket[1]).toBe(0);
    expect(events.at(-1)!.gems).toEqual([1]);
    expect(loaded.picnic.food).toBe(food + 2);
    expect(peachRate(loaded.meadow!)).toBe(oldRate);
  });

  it("helps a busy tiller without taking the tile assigned to its driver", () => {
    const { world, plot, friend } = byField();
    world.meadow!.blue = true;
    const second = [...world.plots.values()][1]!;
    plot.stage = second.stage = "wild";
    const tiller = makeMachine(world, "tiller", 10, 5);
    tiller.driver = 1;
    tiller.job = { kind: "till", tx: plot.x, ty: plot.y, manual: false, done: 0 };
    const events: WorldEvent[] = [];
    stepTending(world, 1, 0, events);
    expect(plot.stage).toBe("wild");
    expect(second).toMatchObject({ stage: "growing", fed: true });
    expect(events.map(e => [e.kind, e.walker])).toEqual([["till", friend.id], ["plant", friend.id]]);
  });

  it("leaves ripe plots to staffed harvesters and wired inserters, including when the tray fills", () => {
    const { world, plot, friend } = byField();
    world.meadow!.blue = true;
    plot.stage = "ripe";
    const machine = makeMachine(world, "harvester", 10, 5);
    machine.driver = 1;
    stepTending(world, 1, 0, []);
    expect(plot.stage).toBe("ripe");
    machine.driver = 0;
    friend.path = [];
    friend.x = plot.x;
    friend.y = plot.y;
    world.belts.push({ x: plot.x, y: plot.y, kind: "gem", path: [], loads: [], draining: false, cooldown: 1 });
    stepTending(world, 1, 0, []);
    expect(plot.stage).toBe("ripe");
  });

  it("doesn't change established gardens", () => {
    const world = newWorld();
    syncWalkers(world, [bunny], fixed);
    const events: WorldEvent[] = [];
    expect(stepTending(world, 60, TRAY_MAX, events)).toBe(TRAY_MAX);
    expect(events).toHaveLength(0);
    expect(world.walkers[0]!.path).toHaveLength(0);
  });
});
