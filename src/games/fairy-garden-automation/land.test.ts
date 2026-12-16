import { describe, expect, it } from "vitest";

import { placeBelt } from "./belts";
import { isDarkOcean } from "./geography";
import { pickTile, tileToScreen } from "./iso";
import { loadWorld, newSave, parseSave, parseWorld, saveWorld } from "./save";
import {
  COLS, ROWS, MAX_TILE, MIN_TILE, NO_BOOSTS, canDropRock, canPickUpRock, canShapeLand, catchUpWorld, driveStep, facingTile,
  handWork, heightAt, inMap, indexOfTile, machineCanEnter, makeMachine, moveRock, newWorld, orderMachine, plotAt, reachable,
  shapeLand, shoreRoute, spotAt, stepWorld, syncWalkers, terrainAt, tileAtIndex, useTool, walkerCanEnter,
} from "./world";

const crew = { drivers: [], dwarfs: 0 };
const foal = { id: 7, kind: { id: "unicorn" } };

function atShore() {
  const world = newWorld();
  const machine = makeMachine(world, "tiller", 15, 10);
  machine.auto = false;
  return { world, machine };
}

describe("manual landscaping", () => {
  it("assigns unique tile ids across the equator, the origin and all four edges", () => {
    for (let i = 0; i < COLS * ROWS; i++) {
      const { x, y } = tileAtIndex(i);
      expect(inMap(x, y)).toBe(true);
      expect(indexOfTile(x, y)).toBe(i);
    }
    expect(tileAtIndex(0)).toEqual({ x: MIN_TILE, y: MIN_TILE });
    expect(tileAtIndex(COLS * ROWS - 1)).toEqual({ x: MAX_TILE, y: MAX_TILE });
  });

  it.each([
    ["north", 8, 0, 0, -1], ["west", 0, 7, -1, 0],
    ["south", 7, 15, 0, 1], ["east", 15, 10, 1, 0],
  ] as const)("can drive and extend %s all the way to the new shore", (_, x, y, dx, dy) => {
    const world = newWorld();
    const machine = makeMachine(world, "tiller", x, y);
    machine.auto = false;
    for (let i = 1; i <= 16; i++) {
      const tx = x + dx * i, ty = y + dy * i;
      expect(shapeLand(world, machine, "extend", tx, ty)).toBeNull();
      expect(terrainAt(world, tx, ty)).toBe("dirt");
      expect(driveStep(world, machine, machine.facing)).toBe(true);
      stepWorld(world, crew, NO_BOOSTS, 1, 10);
      expect([machine.x, machine.y]).toEqual([tx, ty]);
    }
    expect(world.land.size).toBe(16);
    const edgeX = machine.x + dx, edgeY = machine.y + dy;
    expect(inMap(edgeX, edgeY)).toBe(true);
    expect(isDarkOcean(edgeX, edgeY)).toBe(true);
    expect(shapeLand(world, machine, "extend", edgeX, edgeY)).toMatch(/dark ocean/i);
    expect(terrainAt(world, edgeX, edgeY)).toBe("water");
    expect(driveStep(world, machine, machine.facing)).toBe(false);
    expect(world.land.size).toBe(16);
    const loaded = loadWorld(parseWorld(saveWorld(world)));
    expect(orderMachine(loaded, loaded.machines[0]!, x, y, 10)).toBe(true);
    expect(loaded.machines[0]!.path).toHaveLength(16);
  });

  it("lets a dwarf wire a northern field and return the harvest to the original portal after reload", () => {
    const world = newWorld();
    const machine = makeMachine(world, "tiller", 8, 0);
    machine.auto = false;
    expect(shapeLand(world, machine, "extend", 8, -1)).toBeNull();
    expect(shapeLand(world, machine, "field", 8, -1)).toBeNull();
    expect(placeBelt(world, "gem", 8, -1)).toBeNull();
    const plot = plotAt(world, 8, -1)!;
    plot.stage = "ripe";
    plot.soil = 4;
    syncWalkers(world, [{ id: 22, home: "mountain", level: 1 }], () => 0);
    for (let i = 0; i < 60 && world.belts[0]!.loads.length === 0; i++) {
      stepWorld(world, { drivers: [], dwarfs: 1 }, NO_BOOSTS, 0.5, 10, () => 0);
    }
    expect(world.belts[0]!.build).toBe(1);
    expect(world.belts[0]!.loads[0]?.from).toEqual({ x: 8, y: -1 });
    const loaded = loadWorld(parseWorld(saveWorld(world)));
    const food = loaded.picnic.food;
    const drops = stepWorld(loaded, crew, NO_BOOSTS, 12, 0).filter(e => e.kind === "harvest");
    expect(drops).toMatchObject([{ x: 9, y: 9, gems: [], food: 5 }]);
    expect(loaded.picnic.food).toBe(food + 5);
    expect(loaded.belts[0]!.loads).toHaveLength(0);
  });

  it("never aliases a missing coordinate with the valid −1 row or column", () => {
    const tile = { x: -1, y: -1, height: 0, terrain: "field" };
    const loaded = loadWorld(parseWorld({
      land: [tile, { y: 0, height: 0, terrain: "grass" }, { ...tile, x: 0, y: null }],
      plots: [{ stage: "ripe", grow: 1 }],
    }));
    expect(loaded.land.size).toBe(1);
    expect(plotAt(loaded, -1, -1)?.stage).toBe("wild");
  });

  it("points out the shortest route to water without moving the player or adding land", () => {
    const world = newWorld();
    const machine = makeMachine(world, "digger", 13, 10);
    machine.auto = false;
    expect(shoreRoute(world, machine)).toEqual([{ x: 14, y: 10 }, { x: 15, y: 10 }]);
    expect(machine.path).toEqual([]);
    expect(world.land.size).toBe(0);
    machine.x = 15;
    expect(shoreRoute(world, machine)).toEqual([]);
    expect(shapeLand(world, machine, "extend", 16, 10)).toBeNull();
    expect(shoreRoute(world, machine)?.length).toBe(1);
    const byPond = makeMachine(world, "tiller", 2, 10);
    expect(shoreRoute(world, byPond)?.at(-1)).toEqual({ x: 0, y: 10 });
  });

  it("extends the shore step by step, then farms and revisits a new plot", () => {
    const { world, machine } = atShore();
    expect([COLS, ROWS, MIN_TILE, MAX_TILE]).toEqual([160, 160, -72, 87]);
    expect(terrainAt(world, 16, 10)).toBe("water");
    expect(driveStep(world, machine, "se")).toBe(false);
    expect(facingTile(machine)).toEqual({ x: 16, y: 10 });
    expect(canShapeLand(world, machine, "extend", 17, 10)).toBe(false);
    expect(shapeLand(world, machine, "extend", 16, 10)).toBeNull();
    expect(walkerCanEnter(world, 16, 10)).toBe(true);
    expect(reachable(world, machine, 1)).toContainEqual({ x: 16, y: 10 });
    expect(driveStep(world, machine, "se")).toBe(true);
    expect(shapeLand(world, machine, "field", 16, 10)).toBeTruthy();
    stepWorld(world, crew, NO_BOOSTS, 1, 10);
    expect(machine.x).toBe(16);
    expect(shapeLand(world, machine, "extend", 17, 10)).toBeNull();
    expect(shapeLand(world, machine, "field", 17, 10)).toBeNull();
    expect(orderMachine(world, machine, 17, 10, 10)).toBe(true);
    stepWorld(world, crew, NO_BOOSTS, 1, 10);
    expect(useTool(world, machine, 10)[0]?.kind).toBe("till");
    expect(handWork(world, 17, 10, 10).result).toBe("plant");
    const loaded = loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
    expect(loaded.machines[0]?.x).toBe(17);
    expect(terrainAt(loaded, 16, 10)).toBe("dirt");
    expect(plotAt(loaded, 17, 10)?.stage).toBe("growing");
    stepWorld(loaded, crew, NO_BOOSTS, 40, 10);
    expect(handWork(loaded, 17, 10, 10).result).toBe("harvest");
  });

  it("restores raised land, projects it for clicks and supports lowering and reshaping", () => {
    const { world, machine } = atShore();
    shapeLand(world, machine, "extend", 16, 10);
    expect(shapeLand(world, machine, "raise", 16, 10)).toBeNull();
    expect(shapeLand(world, machine, "raise", 16, 10)).toBeTruthy();
    const loaded = loadWorld(parseWorld(saveWorld(world)));
    expect(heightAt(loaded, 16, 10)).toBe(1);
    const view = { ox: 90, oy: 50 };
    const point = tileToScreen(view, 16, 10, 1);
    expect(pickTile(view, point.x, point.y, COLS, ROWS, (x, y) => heightAt(loaded, x, y))).toEqual({ x: 16, y: 10 });
    expect(shapeLand(world, machine, "lower", 16, 10)).toBeNull();
    expect(shapeLand(world, machine, "field", 16, 10)).toBeNull();
    expect(shapeLand(world, machine, "dirt", 16, 10)).toBeNull();
    expect(terrainAt(world, 16, 10)).toBe("dirt");
    expect(handWork(world, 16, 10, 10).result).toBe("none");
    expect(plotAt(world, 16, 10)).toBeUndefined();
    expect(shapeLand(world, machine, "mud", 16, 10)).toBeNull();
    world.spots.push({ id: 3, x: 16, y: 10, size: 2, dug: 0.75 });
    expect(shapeLand(world, machine, "dirt", 16, 10)).toBeTruthy();
    expect(spotAt(loadWorld(parseWorld(saveWorld(world))), 16, 10)?.dug).toBe(0.75);
  });

  it("lets Meadows friends reach fresh mud outside town", () => {
    const { world, machine } = atShore();
    shapeLand(world, machine, "extend", 16, 10);
    shapeLand(world, machine, "mud", 16, 10);
    world.spots = [{ id: 3, x: 16, y: 10, size: 1, dug: 0 }];
    world.nextSpotId = 4;
    syncWalkers(world, [{ id: 1, home: "muddy", level: 1 }], () => 0);
    const events = Array.from({ length: 40 }, () => stepWorld(world, crew, NO_BOOSTS, 1, 10, () => 0)).flat();
    expect(events.some((event) => event.kind === "dig" && event.x === 16 && event.y === 10)).toBe(true);
  });

  it("rejects Auto, occupied tiles, growing crops, posts, buildings and roads", () => {
    const { world, machine } = atShore();
    machine.auto = true;
    expect(shapeLand(world, machine, "extend", 16, 10)).toBeTruthy();
    catchUpWorld(world, { drivers: [1], dwarfs: 0 }, NO_BOOSTS, 12, 10);
    expect(world.land.size).toBe(0);
    const driver = makeMachine(world, "truck", 10, 6);
    driver.auto = false;
    makeMachine(world, "digger", 11, 6);
    expect(shapeLand(world, driver, "mud", 11, 6)).toBeTruthy();
    expect(shapeLand(world, driver, "mud", 10, 5)).toBeTruthy();
    driver.y = 0;
    expect(shapeLand(world, driver, "dirt", 10, 1)).toBeTruthy();
    driver.x = 14;
    driver.y = 8;
    expect(shapeLand(world, driver, "field", 14, 7)).toBeTruthy();
    driver.x = 6;
    driver.y = 6;
    expect(shapeLand(world, driver, "field", 6, 5)).toBeTruthy();
    expect(world.land.size).toBe(0);
  });

  it("keeps player-grown turf on a legacy terrace until cut for food", () => {
    const old = { pathWidth: 48, land: [{ x: 16, y: 10, terrain: "grass", height: 1 }] };
    const world = loadWorld(parseWorld(old));
    const machine = makeMachine(world, "tiller", 15, 10);
    machine.auto = false;
    expect(shapeLand(world, machine, "dirt", 16, 10)).toMatch(/clip the grass/i);
    const loaded = loadWorld(parseWorld(saveWorld(world)));
    expect(terrainAt(loaded, 16, 10)).toBe("grass");
    const food = loaded.picnic.food;
    expect(handWork(loaded, 16, 10, 0).events).toEqual([{ kind: "harvest", x: 16, y: 10, food: 2 }]);
    expect(terrainAt(loaded, 16, 10)).toBe("dirt");
    expect(heightAt(loaded, 16, 10)).toBe(1);
    expect(handWork(loaded, 16, 10, 1).result).toBe("none");
    expect(loaded.picnic.food).toBe(food + 2);
  });

  it("migrates original v2 clearings without losing crops or allowing forged road changes", () => {
    const old = { cleared: ["12,0", "3,14"], plots: [{ x: 12, y: 0, stage: "ripe", grow: 1, fed: true }] };
    const island = loadWorld(parseWorld(old));
    expect(terrainAt(island, 3, 14)).toBe("mud");
    expect(plotAt(island, 12, 0)?.stage).toBe("ripe");
    expect(handWork(island, 12, 0, 10).result).toBe("harvest");
    const tampered = parseWorld({ land: [
      { x: 5, y: 4, height: 1, terrain: "boulder" },
      { x: 16, y: 10, height: 9, terrain: "field" },
      { x: 11, y: 11, height: 1, terrain: "mud" },
      { x: 32, y: 1, height: 0, terrain: "grass" },
    ] });
    expect(tampered.land).toEqual([]);
  });
});

describe("Unicorn Foal rock carrying", () => {
  it("lets a Foal, and no other animal, lift, save, place and lift again", () => {
    const world = newWorld();
    expect(canPickUpRock(world, { id: 2, kind: { id: "fawn" } }, 16, 12)).toBe(false);
    expect(canPickUpRock(world, foal, 16, 12)).toBe(true);
    expect(moveRock(world, foal, 16, 12)).toBeNull();
    expect(terrainAt(world, 16, 12)).toBe("dirt");
    const save = newSave();
    save.residents.push({ id: foal.id, kind: "unicorn", level: 1 });
    save.world = saveWorld(world);
    const loaded = loadWorld(parseSave(JSON.stringify(save)).world);
    expect(loaded.rockCarrier).toBe(foal.id);
    expect(canPickUpRock(loaded, foal, 9, 16)).toBe(false);
    expect(moveRock(loaded, foal, 16, 10)).toBeTruthy();
    expect(moveRock(loaded, foal, 10, 1)).toBeTruthy();
    expect(moveRock(loaded, foal, 13, 8)).toBeNull();
    expect(loaded.rockCarrier).toBeNull();
    expect(machineCanEnter(loaded, 13, 8)).toBe(false);
    const reloaded = loadWorld(parseWorld(saveWorld(loaded)));
    expect(moveRock(reloaded, foal, 13, 8)).toBeNull();
    expect(machineCanEnter(reloaded, 13, 8)).toBe(true);
  });

  it("leaves placed decorations alone while Auto machines keep farming and clearing wild obstacles", () => {
    const world = newWorld();
    moveRock(world, foal, 16, 12);
    expect(moveRock(world, foal, 13, 8)).toBeNull();
    for (const kind of ["tiller", "spreader", "harvester", "dozer", "unicorn", "truck", "digger"] as const) {
      makeMachine(world, kind, 5, 4);
    }
    const food = world.picnic.food;
    const away = catchUpWorld(world, { drivers: [1, 1, 1, 1, 1], excavators: [1, 1], dwarfs: 1 }, NO_BOOSTS, 300, 500, () => 0.7);
    expect(away.gems).toEqual([]);
    expect(world.picnic.food).toBeGreaterThan(food);
    expect(away.pieces).toBe(0);
    expect(away.plans).toBeGreaterThan(0);
    expect(terrainAt(world, 13, 8)).toBe("boulder");
    expect(terrainAt(world, 12, 0)).toBe("field");
    expect(terrainAt(world, 16, 10)).toBe("water");
  });

  it("keeps machines, assigned routes and the only path onto new land clear", () => {
    const { world, machine } = atShore();
    shapeLand(world, machine, "extend", 16, 10);
    driveStep(world, machine, "se");
    stepWorld(world, crew, NO_BOOSTS, 1, 10);
    shapeLand(world, machine, "extend", 17, 10);
    moveRock(world, foal, 9, 16);
    expect(canDropRock(world, foal, 16, 10)).toBe(false);
    orderMachine(world, machine, 14, 10, 10);
    expect(canDropRock(world, foal, 15, 10)).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 2, 10);
    expect(canDropRock(world, foal, 16, 10)).toBe(false);
    expect(canDropRock(world, foal, 17, 10)).toBe(true);
  });
});
