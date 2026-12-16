import { describe, expect, it } from "vitest";
import { planArea, planIsland } from "./blueprints";
import { restoreExpansion } from "./expansion";
import { ISLES, regionIndex } from "./geography";
import { connectGardens } from "./passages";
import { restorePaving } from "./paving";
import { loadWorld, newSave, parseSave, saveWorld } from "./save";
import { ship } from "./shipping";
import { indexOfTile, newWorld, plotAt, setLand, syncWalkers, terrainAt } from "./world";

const crew = [
  { id: 2, level: 1, kind: "piglet", home: "muddy" },
  { id: 3, level: 1, kind: "dwarf", home: "mountain" },
] as const;

describe("a farm planned before the supplies arrive", () => {
  it("keeps whole-island planning and erasing on the selected island", () => {
    const save = newSave();
    const world = newWorld();
    Object.assign(save.atlas.routes[0]!, { unlocked: true, trips: 1 });
    connectGardens(save.atlas, world);
    const home = { x: 16, y: 10 };
    const pine = { x: ISLES[0]!.x + 2, y: ISLES[0]!.y };
    planArea(save.expansion, world, [home, pine], "field");
    expect(save.expansion.plan).toEqual([{ ...home, terrain: "field" }]);
    world.activeIsland = 0;
    planIsland(save.expansion, world, "field");
    expect(save.expansion.plan.length).toBeGreaterThan(50);
    expect(save.expansion.plan.slice(1).every(p => regionIndex(p.x, p.y) === 0)).toBe(true);
    planArea(save.expansion, world, [...save.expansion.plan], null);
    expect(save.expansion.plan).toEqual([{ ...home, terrain: "field" }]);
  });

  it("lets a new garden mark thousands of tiles without spending mud or losing its source", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    const plan = save.expansion;
    const count = world.plots.size;
    planIsland(plan, world, "field");
    expect(plan.plan.length).toBeGreaterThan(2100);
    expect(world.planned.has(indexOfTile(2, 9))).toBe(false);
    expect(world.meadow).toMatchObject({ dirt: 0, mud: 0, flights: [] });
    expect(world.plots.size).toBe(count);
    plan.enabled = true;
    syncWalkers(world, crew, () => 0);
    ship(save, world, save, 10);
    expect(plan.built).toBe(0);
    world.meadow!.mud = 2;
    ship(save, world, save, 60);
    expect(plan.built).toBe(1);
    expect(world.plots.size).toBe(count + 1);
    expect(world.meadow!.mud).toBe(0);
    expect(plan.enabled).toBe(true);
  });

  it("keeps Emerald grass clear of roads and fields even when painting the whole island", () => {
    const world = newWorld();
    const plan = newSave().expansion;
    const turf = { x: 7, y: 9 };
    const dirt = { x: 8, y: 9 };
    setLand(world, { ...turf, terrain: "grass", height: 0 });
    setLand(world, { ...dirt, terrain: "dirt", height: 0 });
    planArea(plan, world, [turf], "road");
    expect(world.paving.plan).toHaveLength(0);
    planIsland(plan, world, "field");
    expect(world.planned.has(indexOfTile(turf.x, turf.y))).toBe(false);
    expect(world.planned.has(indexOfTile(dirt.x, dirt.y))).toBe(true);
  });

  it("retains a road through a whole-island field plan and erases both layers together", () => {
    const world = newWorld();
    const plan = newSave().expansion;
    const point = { x: 16, y: 10 };
    planArea(plan, world, [point], "field");
    planArea(plan, world, [point], "road");
    planIsland(plan, world, "field");
    expect(plan.plan.filter(p => p.x === 16 && p.y === 10)).toEqual([{ ...point, terrain: "grass" }]);
    expect(world.paving.plan).toHaveLength(1);
    planArea(plan, world, [point], null);
    expect(world.paving.plan).toHaveLength(0);
    expect(world.planned.has(indexOfTile(16, 10))).toBe(false);
    expect(terrainAt(world, 16, 10)).toBe("water");
  });

  it("waits for a road foundation, survives reload, then uses metal only after dwarf delivery", () => {
    const world = newWorld();
    const save = newSave();
    save.metal = 0;
    world.traffic.color = 1;
    save.circuits.rules[1]!.ground = save.circuits.ground = 10;
    const point = { x: 16, y: 10 };
    const index = indexOfTile(point.x, point.y);
    planArea(save.expansion, world, [point], "road");
    save.expansion.enabled = true;
    syncWalkers(world, crew, () => 0);
    ship(save, world, save, 10);
    expect(world.paths.has(index)).toBe(false);
    save.circuits.fill.grass = 1;
    ship(save, world, save, 60);
    expect(terrainAt(world, 16, 10)).toBe("dirt");
    expect(plotAt(world, 16, 10)).toBeUndefined();
    expect(world.paths.has(index)).toBe(false);
    save.metal = 1;
    ship(save, world, save, 0.1);
    expect(world.paving.job?.worker).toBe(3);
    expect(save.metal).toBe(1);
    save.world = saveWorld(world);
    const data = parseSave(JSON.stringify(save));
    const island = loadWorld(data.world);
    syncWalkers(island, crew, () => 0);
    restoreExpansion(data.expansion, island);
    restorePaving(island);
    expect(data.expansion.enabled).toBe(true);
    ship(data, island, data, 120);
    expect(island.traffic.colors.get(index)).toBe(1);
    expect(island.paving.built).toBe(1);
    expect(data.metal).toBe(0);
    expect(data.expansion.enabled).toBe(false);
  });
});
