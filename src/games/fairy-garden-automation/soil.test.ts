import { describe, expect, it } from "vitest";
import { placeBelt } from "./belts";
import { GRASS, MAX_CROP } from "./cargo";
import { GEM_LADDER, TOP_GEM } from "./palette";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, NO_BOOSTS, cropColor, handWork, makeMachine, newWorld, plotAt, stepWorld, useTool, type World,
} from "./world";

const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
const tick = (world: World, dt: number, room = 40) =>
  stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, dt, room);

describe("Colored soil", () => {
  it("adds soil level to grass yield and lets hand harvests feed the pantry with a full tray", () => {
    const world = newWorld();
    const plot = plotAt(world, 10, 1)!;
    for (const soil of [undefined, ...GEM_LADDER.keys()]) {
      for (const fed of [false, true]) {
        Object.assign(plot, { soil, fed, stage: "ripe" });
        const color = soil ?? (fed ? 1 : 0);
        expect(cropColor(plot)).toBe(color);
        const food = (fed ? 2 : 1) + (soil ?? 0);
        const before = world.picnic.food;
        const harvest = handWork(world, plot.x, plot.y, 0);
        expect(harvest.events[0]?.food).toBe(food);
        expect(harvest.events[0]?.gems).toBeUndefined();
        expect(world.picnic.food).toBe(before + food);
        expect(plot.soil).toBe(soil);
        expect(plot.stage).toBe("wild");
      }
    }
  });

  it("seeds, grows, ships and reseeds a rainbow crop with permanent soil and a wired arm", () => {
    const world = newWorld();
    for (const plot of world.plots.values()) plot.stage = "wild";
    const plot = plotAt(world, 11, 1)!;
    Object.assign(plot, { soil: TOP_GEM, stage: "tilled" });
    world.upgrades.soil = world.upgrades.seeders = 1;
    expect(placeBelt(world, "gem", 11, 1)).toBeNull();
    world.belts[0]!.build = 1;
    tick(world, 0.1);
    expect(plot).toMatchObject({ stage: "growing", fed: true });
    tick(world, 20);
    expect(plot).toMatchObject({ stage: "tilled", soil: TOP_GEM });
    expect(world.belts[0]?.loads[0]?.gems).toEqual(Array(TOP_GEM + 2).fill(GRASS));
    const restored = reload(world);
    const before = restored.picnic.food;
    expect(tick(restored, 10, 0).flatMap(e => e.gems ?? [])).toEqual([]);
    expect(restored.picnic.food).toBe(before + TOP_GEM + 2);
    expect(restored.belts[0]?.loads).toEqual([]);
    tick(restored, 1);
    expect(restored.picnic.food).toBe(before + TOP_GEM + 2);
    expect(plotAt(restored, 11, 1)).toMatchObject({ stage: "growing", soil: TOP_GEM, fed: true });
  });

  it("preserves a full twin grass harvest across piles, trucks and partial belt shipments after reload", () => {
    let world = newWorld();
    const before = world.picnic.food;
    world.upgrades.beds = 1;
    for (const plot of world.plots.values()) plot.stage = "wild";
    const crop = plotAt(world, 10, 1)!;
    Object.assign(crop, { soil: TOP_GEM, stage: "ripe", fed: true });
    const harvester = makeMachine(world, "harvester", 10, 1);
    useTool(world, harvester, 40, { ...NO_BOOSTS, twinGems: true }, () => 0);
    world = reload(world);
    expect(world.piles[0]?.gems).toEqual(Array(MAX_CROP).fill(GRASS));
    const truck = makeMachine(world, "truck", 10, 1);
    truck.auto = false;
    useTool(world, truck, 40);
    world = reload(world);
    expect(world.machines[1]!.gems).toEqual(Array(MAX_CROP).fill(GRASS));
    expect(world.picnic.food).toBe(before);
    expect(world.piles).toHaveLength(0);
    expect(placeBelt(world, "gem", 10, 1)).toBeNull();
    world.belts[0]!.build = 1;
    for (const delivered of [6, 12, 18]) {
      useTool(world, world.machines[1]!, 0);
      world = reload(world);
      expect(world.machines[1]!.gems).toHaveLength(MAX_CROP - delivered);
      expect(world.belts[0]!.loads[0]?.gems).toEqual(Array(6).fill(GRASS));
      expect(tick(world, 10, 0).flatMap(e => e.gems ?? [])).toEqual([]);
      expect(world.picnic.food).toBe(before + delivered);
    }
    tick(world, 1);
    expect(world.picnic.food).toBe(before + MAX_CROP);
    expect(plotAt(world, 10, 1)?.soil).toBe(TOP_GEM);
  });

  it("ignores invalid imported soil and freight without discarding valid exotic colors", () => {
    const world = newWorld();
    const bad = [-2, 1.5, TOP_GEM + 1, NaN, Infinity, GRASS];
    [...world.plots.values()].forEach((plot, index) => { plot.soil = bad[index]; });
    const mixed = [...bad, 0, 2, 3, 4, 5, 6];
    makeMachine(world, "truck", BUILDINGS.pit.x, BUILDINGS.pit.y - 1).gems = mixed;
    world.piles.push({ x: 10, y: 1, gems: mixed });
    expect(placeBelt(world, "gem", 10, 1)).toBeNull();
    Object.assign(world.belts[0]!, { build: 1, loads: [{ from: { x: 10, y: 1 }, t: 0.5, gems: mixed }] });
    const clean = reload(world);
    expect([...clean.plots.values()].every(plot => plot.soil === undefined)).toBe(true);
    const valid = [0, 2, 3, 4, 5, 6];
    expect(clean.belts[0]?.loads[0]?.gems).toEqual([GRASS, ...valid]);
    expect(clean.piles[0]?.gems).toEqual([GRASS, ...valid]);
    expect(useTool(clean, clean.machines[0]!, 40)[0]).toMatchObject({ gems: valid, food: 1 });
  });
});
