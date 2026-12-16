import { describe, expect, it } from "vitest";
import { placeBelt } from "./belts";
import { buildRoad, canBuildRoad, machinePath, removeRoad, roadAt, roadPath, tileSpeed } from "./roads";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  COLS, NO_BOOSTS, indexOfTile, canDropRock, canPlantTree, heightAt, makeMachine, newWorld, orderMachine,
  setLand, shapeLand, spotAt, stepWorld, terrainAt,
} from "./world";

const idle = { drivers: [], dwarfs: 0 };

describe("player roads", () => {
  it("lays single tiles and routes across existing roads without overwriting them", () => {
    const world = newWorld();
    const start = { x: 4, y: 8 };
    const end = { x: 7, y: 8 };
    expect(roadPath(world, start, start)).toEqual([start]);
    const line = roadPath(world, start, end)!;
    expect(line).toEqual([start, { x: 5, y: 8 }, { x: 6, y: 8 }, end]);
    expect(world.paths.size).toBe(0);
    for (const { x, y } of line) if (!roadAt(world, x, y)) expect(buildRoad(world, x, y)).toBeNull();
    expect(world.paths.size).toBe(3);
    expect(roadPath(world, start, { x: 5, y: 4 })?.at(-1)).toEqual({ x: 5, y: 4 });
    expect(buildRoad(world, 7, 8)).toBeTruthy();
    expect(removeRoad(world, 5, 8)).toBeTruthy();
    expect(roadAt(world, 5, 8)).toBe(true);
    expect(removeRoad(world, 7, 8)).toBeNull();
    expect(roadAt(world, 7, 8)).toBe(false);
  });

  it("goes around buildings and refuses protected, occupied or disconnected sites", () => {
    const world = newWorld();
    const start = { x: 8, y: 9 };
    const detour = roadPath(world, start, { x: 10, y: 9 });
    expect(detour).toHaveLength(5);
    expect(detour).not.toContainEqual({ x: 9, y: 9 });
    makeMachine(world, "truck", 10, 10);
    for (const [x, y] of [[-1, 3], [8.5, 9], [1, 2], [4, 4], [1, 10], [10, 10], [10, 1], [14, 7],
      [14, 9], [9, 9], [10, 5], [16, 10], [16, 12]] as const) {
      expect(canBuildRoad(world, x, y)).toBe(false);
      expect(buildRoad(world, x, y)).toBeTruthy();
      expect(roadPath(world, start, { x, y })).toBeNull();
    }
    setLand(world, { x: 22, y: 16, terrain: "grass", height: 0 });
    expect(roadPath(world, start, { x: 22, y: 16 })).toBeNull();
    expect(world.paths.size).toBe(0);
  });

  it("preserves terraces and protects roads from trees, boulders and terraforming until removed", () => {
    const world = newWorld();
    const truck = makeMachine(world, "truck", 15, 10);
    truck.auto = false;
    expect(shapeLand(world, truck, "extend", 16, 10)).toBeNull();
    expect(shapeLand(world, truck, "raise", 16, 10)).toBeNull();
    expect(buildRoad(world, 16, 10)).toBeNull();
    expect(shapeLand(world, truck, "field", 16, 10)).toMatch(/road/);
    expect(canPlantTree(world, 16, 10)).toBe(false);
    world.rockCarrier = 7;
    expect(canDropRock(world, { id: 7, kind: { id: "unicorn" } }, 16, 10)).toBe(false);
    const loaded = loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
    expect(roadAt(loaded, 16, 10)).toBe(true);
    expect(removeRoad(loaded, 16, 10)).toBeNull();
    expect(heightAt(loaded, 16, 10)).toBe(1);
    expect(terrainAt(loaded, 16, 10)).toBe("grass");
    expect(canPlantTree(loaded, 16, 10)).toBe(true);
  });

  it("rejects invalid, duplicate and conflicting saved tiles and opens older saves", () => {
    const saved = saveWorld(newWorld());
    expect(parseWorld({ ...saved, paths: undefined }).paths).toEqual([]);
    expect(parseWorld({ ...saved, paths: [null, -1, 23.5, "296", 9999, indexOfTile(1, 10),
      indexOfTile(3, 10), indexOfTile(8, 10), indexOfTile(8, 10)] }).paths).toEqual([indexOfTile(8, 10)]);
  });

  it("migrates packed 32-column roads once and restores signed roads, machines and belt endpoints", () => {
    const original = {
      paths: [10 * 32 + 8, 31 * 32 + 31, 32 * 32, -1],
      land: [{ x: 31, y: 31, terrain: "grass", height: 1 }],
    };
    const world = loadWorld(parseWorld(original));
    expect(roadAt(world, 8, 10)).toBe(true);
    expect(roadAt(world, 31, 31)).toBe(true);
    expect(world.paths.size).toBe(2);
    for (const x of [-1, -2]) {
      setLand(world, { x, y: 7, terrain: "grass", height: 0 });
      expect(buildRoad(world, x, 7)).toBeNull();
    }
    expect(placeBelt(world, "gem", -2, 7)).toBeNull();
    makeMachine(world, "truck", -2, 7);
    const saved = saveWorld(world);
    expect(saved.pathWidth).toBe(COLS);
    const loaded = loadWorld(parseWorld(JSON.parse(JSON.stringify(saved))));
    expect(loaded.paths).toEqual(world.paths);
    expect(loaded.machines[0]).toMatchObject({ x: -2, y: 7 });
    expect(loaded.belts[0]?.path).toEqual(world.belts[0]?.path);
    expect(tileSpeed(loaded, -2, 7)).toEqual(1.5);
    expect(machinePath(loaded, { x: 1, y: 7 }, (x, y) => x === -2 && y === 7)?.path)
      .toEqual([{ x: 0, y: 7 }, { x: -1, y: 7 }, { x: -2, y: 7 }]);
    expect(removeRoad(loaded, -1, 7)).toBeNull();
    expect(roadAt(loaded, -2, 7)).toBe(true);
  });

  it("spawns dig spots only on unpaved mud", () => {
    const world = newWorld();
    expect(buildRoad(world, 0, 9)).toBeNull();
    world.spotTimer = 0;
    stepWorld(world, idle, NO_BOOSTS, 0.1, 10, () => 0);
    expect(spotAt(world, 0, 9)).toBeUndefined();
    expect(spotAt(world, 1, 9)).toBeDefined();
    expect(removeRoad(world, 0, 9)).toBeNull();
    expect(terrainAt(world, 0, 9)).toBe("mud");
  });

  it("boosts actual travel and inherits the fastest upgraded road surface", () => {
    const distance = (level: number | null) => {
      const world = newWorld();
      if (level !== null) {
        buildRoad(world, 6, 10);
        world.roads.valley = level;
      }
      expect(tileSpeed(world, 5, 8)).toBe(1.5);
      const machine = makeMachine(world, "tiller", 6, 10);
      expect(orderMachine(world, machine, 11, 10, 10)).toBe(true);
      stepWorld(world, idle, NO_BOOSTS, 0.1, 10);
      return machine.x - 6;
    };
    expect(distance(0)).toBeCloseTo(distance(null) * 1.5);
    expect(distance(4)).toBeCloseTo(distance(null) * 2.5);
  });

  it("chooses a longer, faster paved route for both manual orders and automatic jobs", () => {
    const world = newWorld();
    const start = { x: 8, y: 12 };
    const goal = (x: number, y: number) => x === 15 && y === 12;
    const direct = machinePath(world, start, goal)!;
    expect(direct.path).toHaveLength(7);
    setLand(world, { ...direct.end, terrain: "field", height: 0 });
    for (let x = 8; x <= 15; x++) expect(buildRoad(world, x, 13)).toBeNull();
    world.roads.meadows = 4;
    const machine = makeMachine(world, "tiller", start.x, start.y);
    stepWorld(world, { drivers: [1], dwarfs: 0 }, NO_BOOSTS, 0.1, 10);
    expect(machine.job?.kind).toBe("till");
    expect(machine.path).toHaveLength(9);
    expect(machine.path.filter(({ y }) => y === 13)).toHaveLength(8);
    const autoPath = machine.path;
    expect(orderMachine(world, machine, 15, 12, 10)).toBe(true);
    expect(machine.path).toEqual(autoPath);
    expect(machinePath(world, start, () => false)).toBeNull();
  });
});
