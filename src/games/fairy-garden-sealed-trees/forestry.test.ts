import { describe, expect, it } from "vitest";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { collectPrint, spyClue } from "./spy";
import {
  BUILDINGS, NO_BOOSTS, TREE_SECONDS, canPlantTree, catchUpWorld, cutTree, designFound, driveStep,
  handWork, heightAt, machineCanEnter, makeMachine, newWorld, nextDesign, orderMachine, piecesFound, plantTree,
  plotAt, setLand, shapeLand, startPrint, stepWorld, terrainAt, treeAt, useTool, type World,
} from "./world";

const idle = { drivers: [], dwarfs: 0 };
const crew = { drivers: [1], dwarfs: 1 };
const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));

describe("forestry", () => {
  it("preserves valuable grass until clipped, then allows a sapling on the dirt", () => {
    const world = newWorld();
    setLand(world, { x: 11, y: 8, height: 0, terrain: "grass" });
    expect(canPlantTree(world, 11, 8)).toBe(false);
    expect(plantTree(world, 11, 8)).toBeTruthy();
    const before = world.picnic.food;
    expect(terrainAt(world, 11, 8)).toBe("grass");
    expect(handWork(world, 11, 8, 0)).toMatchObject({ result: "harvest", events: [{ food: 2 }] });
    const loaded = reload(world);
    expect(loaded.picnic.food).toBe(before + 2);
    expect(terrainAt(loaded, 11, 8)).toBe("dirt");
    expect(handWork(loaded, 11, 8, 1).events).toEqual([]);
    expect(loaded.picnic.food).toBe(before + 2);
    expect(canPlantTree(loaded, 11, 8)).toBe(true);
    expect(plantTree(loaded, 11, 8)).toBeNull();
  });

  it("harvests an original scenery tree once and leaves buildable soil", () => {
    const world = newWorld();
    const machine = makeMachine(world, "tiller", 13, 9);
    machine.auto = false;
    expect(treeAt(world, 14, 9)).toBe(1);
    expect(shapeLand(world, machine, "field", 14, 9)).toBeTruthy();
    expect(cutTree(world, 14, 9)).toBeNull();
    expect(cutTree(world, 14, 9)).toBeTruthy();
    expect(world.wood).toBe(1);
    expect(machineCanEnter(world, 14, 9)).toBe(true);
    expect(terrainAt(reload(world), 14, 9)).toBe("dirt");
    expect(canPlantTree(world, 14, 9)).toBe(true);
    expect(shapeLand(world, machine, "field", 14, 9)).toBeNull();
    const loaded = reload(world);
    expect(plotAt(loaded, 14, 9)?.stage).toBe("wild");
    expect(loaded.wood).toBe(1);
    expect(treeAt(loaded, 14, 9)).toBeNull();
  });

  it("keeps growth, elevation and soil through a save and replant", () => {
    const world = newWorld();
    const machine = makeMachine(world, "tiller", 15, 10);
    machine.auto = false;
    expect(shapeLand(world, machine, "extend", 16, 10)).toBeNull();
    expect(shapeLand(world, machine, "raise", 16, 10)).toBeNull();
    expect(plantTree(world, 16, 10)).toBeNull();
    expect(cutTree(world, 16, 10)).toBeTruthy();
    expect(world.wood).toBe(0);
    stepWorld(world, idle, NO_BOOSTS, TREE_SECONDS / 2, 0);
    const loaded = reload(world);
    expect(treeAt(loaded, 16, 10)).toBe(0.5);
    catchUpWorld(loaded, idle, NO_BOOSTS, TREE_SECONDS / 2, 0);
    expect(cutTree(loaded, 16, 10)).toBeNull();
    expect(heightAt(loaded, 16, 10)).toBe(1);
    expect(terrainAt(loaded, 16, 10)).toBe("dirt");
    expect(plantTree(loaded, 16, 10)).toBeNull();
    expect(plantTree(loaded, 16, 10)).toBeTruthy();
  });

  it("leaves occupied tiles, paths and single-tile bridges clear", () => {
    const world = newWorld();
    const machine = makeMachine(world, "tiller", 15, 10);
    machine.auto = false;
    for (const [x, y] of [[5, 4], [10, 1], [14, 7], [15, 10], [1, 10], [10, 5], [16, 10]] as const) {
      expect(canPlantTree(world, x, y)).toBe(false);
    }
    shapeLand(world, machine, "extend", 16, 10);
    driveStep(world, machine, "se");
    expect(canPlantTree(world, 16, 10)).toBe(false);
    stepWorld(world, idle, NO_BOOSTS, 1, 0);
    shapeLand(world, machine, "extend", 17, 10);
    driveStep(world, machine, "nw");
    stepWorld(world, idle, NO_BOOSTS, 1, 0);
    expect(canPlantTree(world, 16, 10)).toBe(false);
  });

  it("unlocks with the first spy trail and harvests only planted trees on Auto, even offline", () => {
    const world = newWorld();
    expect(startPrint(world, "logger", 6, 1)).toBeNull();
    for (let i = 1; i <= 3; i++) {
      const clue = spyClue(world, 1)!;
      expect(clue.design.kind).toBe("tiller");
      expect(collectPrint(world, 1, clue.x, clue.y)?.complete).toBe(i === 3);
    }
    expect(designFound(world, "logger")).toBe(true);
    expect(piecesFound(world, "logger")).toBe(3);
    expect(nextDesign(world)?.kind).toBe("spreader");
    expect(startPrint(world, "logger", 6, 1)).toBe(3);
    expect(plantTree(world, 11, 8)).toBeNull();
    const away = catchUpWorld(world, crew, NO_BOOSTS, 120, 0);
    expect(away.printed).toEqual(["logger"]);
    expect(away.wood).toBe(3);
    expect(world.wood).toBe(3);
    expect(treeAt(world, 11, 8)).toBeNull();
    expect(treeAt(world, 14, 9)).toBe(1);
    expect(world.machines[0]?.logs).toBe(0);
  });

  it("delivers a targeted scenery tree once even if the player saves mid-trip", () => {
    const world = newWorld();
    const truck = makeMachine(world, "logger", 13, 9);
    expect(orderMachine(world, truck, 14, 9, 0)).toBe(true);
    stepWorld(world, idle, NO_BOOSTS, 3, 0);
    expect(truck.logs).toBe(3);
    expect(world.wood).toBe(0);
    expect(treeAt(world, 14, 9)).toBeNull();
    const loaded = reload(world);
    catchUpWorld(loaded, idle, NO_BOOSTS, 30, 0);
    expect(loaded.wood).toBe(3);
    expect(loaded.machines[0]?.logs).toBe(0);
    expect(cutTree(loaded, 14, 9)).toBeTruthy();
  });

  it("rejects stale orders and requires the workshop to unload when driving manually", () => {
    const world = newWorld();
    const truck = makeMachine(world, "logger", 13, 9);
    orderMachine(world, truck, 14, 9, 0);
    expect(cutTree(world, 14, 9)).toBeNull();
    stepWorld(world, idle, NO_BOOSTS, 3, 0);
    expect(truck.logs).toBe(0);
    expect(world.wood).toBe(1);
    truck.x = 14;
    truck.y = 6;
    truck.facing = "se";
    expect(useTool(world, truck, 0)[0]?.kind).toBe("log");
    expect(useTool(world, truck, 0)).toEqual([]);
    expect(world.wood).toBe(1);
    truck.x = BUILDINGS.workshop.x;
    truck.y = BUILDINGS.workshop.y + 1;
    truck.facing = "ne";
    expect(useTool(world, truck, 0)[0]?.kind).toBe("deliver");
    expect(useTool(world, truck, 0)).toEqual([]);
    expect(world.wood).toBe(4);
  });

  it("loads old saves with zero wood and rejects invalid saplings", () => {
    const saved = parseWorld({ trees: [{ x: 5, y: 4, grow: 1 }, { x: 10, y: 1, grow: 1 }, { x: 22, y: 22, grow: 1 }] });
    expect(saved.wood).toBe(0);
    expect(saved.trees).toEqual([]);
    expect(loadWorld(parseWorld({})).trees.size).toBe(0);
    const existing = loadWorld(parseWorld({
      land: [{ x: 14, y: 9, terrain: "grass", height: 1 }],
      trees: [{ x: 14, y: 9, grow: 0.6 }],
    }));
    expect(treeAt(existing, 14, 9)).toBe(0.6);
  });
});
