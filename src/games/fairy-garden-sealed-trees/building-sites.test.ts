import { describe, expect, it } from "vitest";
import { ISLES, STATIONS, townPoint } from "./geography";
import { freshMeadow } from "./meadow";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, buildingSite, heightAt, indexOfTile, machineCanEnter, makeMachine, newWorld, orderMachine,
  protectedTile, serviceSite, setBuildingSite, setLand, structureAt, terrainAt, walkerCanEnter, type Building, type World,
} from "./world";

const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
const site = { x: 8, y: 8 };

describe("Dragonling building sites", () => {
  it.each(Object.keys(BUILDINGS) as Building[])("moves, burns and restores the %s across saves", kind => {
    const world = newWorld(freshMeadow());
    const home = { ...BUILDINGS[kind] };
    expect(setBuildingSite(world, kind, site)).toBe(true);
    const moved = reload(world);
    expect(buildingSite(moved, kind)).toEqual(site);
    expect(serviceSite(moved, kind)).toEqual(site);
    expect(structureAt(moved, site.x, site.y)).toBe(kind);
    expect(machineCanEnter(moved, site.x, site.y)).toBe(false);
    expect(walkerCanEnter(moved, site.x, site.y)).toBe(false);
    expect(protectedTile(site.x, site.y, moved)).toBe(true);
    expect(terrainAt(moved, home.x, home.y)).toBe("dirt");
    expect(heightAt(moved, home.x, home.y)).toBe(0);
    expect(protectedTile(home.x, home.y, moved)).toBe(false);
    expect(machineCanEnter(moved, home.x, home.y)).toBe(true);
    expect(setBuildingSite(moved, kind, null)).toBe(true);
    const burned = reload(moved);
    expect(buildingSite(burned, kind)).toBeNull();
    expect(serviceSite(burned, kind)).toEqual(home);
    expect(terrainAt(burned, site.x, site.y)).toBe("dirt");
    expect(setBuildingSite(burned, kind, home)).toBe(true);
    expect(buildingSite(reload(burned), kind)).toEqual(home);
    expect(BUILDINGS[kind]).toEqual(home);
    expect(buildingSite(newWorld(), kind)).toEqual(home);
  });

  it("keeps a field on the former mountain and the moved workshop on reclaimed land on each shore", () => {
    const world = newWorld(freshMeadow());
    world.opened = 31;
    for (let i = 0; i < ISLES.length; i++) {
      const target = townPoint(i, { x: 8, y: 9 });
      setLand(world, { ...target, terrain: "dirt", height: 0 });
      expect(setBuildingSite(world, "workshop", target, i)).toBe(true);
      setLand(world, { ...townPoint(i, BUILDINGS.workshop), terrain: "field", height: 0 });
    }
    const restored = reload(world);
    expect(buildingSite(restored, "workshop")).toEqual(BUILDINGS.workshop);
    for (let i = 0; i < ISLES.length; i++) {
      const old = townPoint(i, BUILDINGS.workshop);
      expect(terrainAt(restored, old.x, old.y)).toBe("field");
      expect(restored.plots.has(indexOfTile(old.x, old.y))).toBe(true);
      expect(buildingSite(restored, "workshop", i)).toEqual(townPoint(i, { x: 8, y: 9 }));
    }
  });

  it("keeps exchanged plots, grass and reclaimed dig sites independent of loading order", () => {
    const world = newWorld();
    world.spots = [];
    const formerDigSite = { x: 4, y: 13 };
    setLand(world, { ...formerDigSite, terrain: "dirt", height: 0 });
    expect(setBuildingSite(world, "shop", { x: 8, y: 1 })).toBe(true);
    expect(setBuildingSite(world, "garage", BUILDINGS.shop)).toBe(true);
    expect(setBuildingSite(world, "shop", BUILDINGS.garage)).toBe(true);
    expect(setBuildingSite(world, "pit", formerDigSite)).toBe(true);
    const restored = reload(world);
    expect(buildingSite(restored, "garage")).toEqual(BUILDINGS.shop);
    expect(buildingSite(restored, "shop")).toEqual(BUILDINGS.garage);
    expect(buildingSite(restored, "pit")).toEqual(formerDigSite);
    expect(terrainAt(restored, 8, 1)).toBe("dirt");
  });

  it("rejects illegal landings and discards conflicting saves without deleting a service", () => {
    const world = newWorld();
    const legacy = saveWorld(world);
    delete legacy.buildingSites;
    expect(buildingSite(loadWorld(parseWorld(legacy)), "shop")).toEqual(BUILDINGS.shop);
    for (const target of [BUILDINGS.garage, ...STATIONS, ISLES[0]!, { x: 1, y: 0 }, { x: 7, y: 2 }, { x: 4.1, y: 5 }]) {
      expect(setBuildingSite(world, "shop", target)).toBe(false);
    }
    const move = { kind: "shop", island: -1, site };
    for (const other of [move, { ...move, kind: "mine" }, { ...move, island: 1 }, { ...move, kind: "pit", site: false }]) {
      const restored = loadWorld(parseWorld({ ...legacy, buildingSites: [move, other] }));
      expect(buildingSite(restored, "shop")).toEqual(BUILDINGS.shop);
      expect(structureAt(restored, site.x, site.y)).toBeNull();
    }
  });

  it("reroutes the logger without losing cargo when its target moves", () => {
    const world = newWorld();
    const logger = makeMachine(world, "logger", 5, 7);
    logger.logs = 1;
    expect(orderMachine(world, logger, BUILDINGS.workshop.x, BUILDINGS.workshop.y, 0)).toBe(true);
    expect(setBuildingSite(world, "workshop", site)).toBe(true);
    expect(logger.job).toMatchObject({ kind: "deliver", tx: site.x, ty: site.y });
    expect(logger.logs).toBe(1);
    expect(reload(world).machines[0]?.job).toMatchObject({ kind: "deliver", tx: site.x, ty: site.y });
  });
});
