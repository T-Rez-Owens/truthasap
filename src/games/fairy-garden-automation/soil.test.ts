import { describe, expect, it } from "vitest";
import { placeBelt } from "./belts";
import { GEM_LADDER, TOP_GEM } from "./palette";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, NO_BOOSTS, cropColor, handWork, makeMachine, newWorld, plotAt, stepWorld, useTool, type World,
} from "./world";

const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
const tick = (world: World, dt: number, room = 40) =>
  stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, dt, room);

describe("Colored soil", () => {
  it("fixes each harvest color, including pink, while feeding still boosts yield", () => {
    const world = newWorld();
    const plot = plotAt(world, 10, 1)!;
    for (const soil of [undefined, ...GEM_LADDER.keys()]) {
      for (const fed of [false, true]) {
        Object.assign(plot, { soil, fed, stage: "ripe" });
        const color = soil ?? (fed ? 1 : 0);
        expect(cropColor(plot)).toBe(color);
        const harvest = handWork(world, plot.x, plot.y, 40);
        expect(harvest.events[0]?.gems).toEqual(fed ? [color, color] : [color]);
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
    expect(world.belts[0]?.loads[0]?.gems).toEqual([TOP_GEM, TOP_GEM]);
    const restored = reload(world);
    expect(tick(restored, 10, 1).flatMap(e => e.gems ?? [])).toEqual([TOP_GEM]);
    expect(tick(restored, 1).flatMap(e => e.gems ?? [])).toEqual([TOP_GEM]);
    expect(plotAt(restored, 11, 1)).toMatchObject({ stage: "growing", soil: TOP_GEM, fed: true });
  });

  it("preserves twin harvests in piles, trucks and belts, including partial deliveries after reload", () => {
    let world = newWorld();
    const crop = plotAt(world, 10, 1)!;
    Object.assign(crop, { soil: 5, stage: "ripe", fed: true });
    const harvester = makeMachine(world, "harvester", 10, 1);
    useTool(world, harvester, 40, { ...NO_BOOSTS, twinGems: true }, () => 0);
    world = reload(world);
    expect(world.piles[0]?.gems).toEqual(Array(6).fill(5));
    const truck = makeMachine(world, "truck", 10, 1);
    truck.auto = false;
    useTool(world, truck, 40);
    world = reload(world);
    const loaded = world.machines[1]!;
    expect(loaded.gems).toEqual(Array(6).fill(5));
    expect(world.piles).toHaveLength(0);
    expect(placeBelt(world, "gem", 10, 1)).toBeNull();
    world.belts[0]!.build = 1;
    useTool(world, loaded, 40);
    expect(loaded.gems).toHaveLength(0);
    expect(tick(world, 10, 2).flatMap(e => e.gems ?? [])).toEqual([5, 5]);
    world = reload(world);
    expect(world.belts[0]!.loads[0]?.gems).toEqual([5, 5, 5, 5]);
    expect(tick(world, 1).flatMap(e => e.gems ?? [])).toEqual([5, 5, 5, 5]);
    expect(tick(world, 1).flatMap(e => e.gems ?? [])).toEqual([]);
    expect(plotAt(world, 10, 1)?.soil).toBe(5);
  });

  it("ignores invalid imported soil and freight without discarding valid exotic colors", () => {
    const world = newWorld();
    const bad = [-1, 1.5, TOP_GEM + 1, NaN, Infinity];
    [...world.plots.values()].forEach((plot, index) => { plot.soil = bad[index]; });
    const mixed = [...bad, 0, 2, 3, 4, 5, 6];
    makeMachine(world, "truck", BUILDINGS.pit.x, BUILDINGS.pit.y - 1).gems = mixed;
    world.piles.push({ x: 10, y: 1, gems: mixed });
    expect(placeBelt(world, "gem", 10, 1)).toBeNull();
    Object.assign(world.belts[0]!, { build: 1, loads: [{ from: { x: 10, y: 1 }, t: 0.5, gems: mixed }] });
    const clean = reload(world);
    expect([...clean.plots.values()].every(plot => plot.soil === undefined)).toBe(true);
    const valid = [0, 2, 3, 4, 5, 6];
    expect(clean.belts[0]?.loads[0]?.gems).toEqual(valid);
    expect(clean.piles[0]?.gems).toEqual(valid);
    expect(useTool(clean, clean.machines[0]!, 40)[0]?.gems).toEqual(valid);
  });
});
