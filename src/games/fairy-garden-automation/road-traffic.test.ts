import { describe, expect, it } from "vitest";
import { loadWorld, newSave, parseSave, parseWorld, saveWorld } from "./save";
import { canDrive, canStep, entryPath, freshTraffic, inLane, roadReach } from "./road-traffic";
import { ISLES, isDarkOcean } from "./geography";
import {
  buildRoad, canUpgradeRoad, machinePath, removeRoad, tileSpeed, vehicleSpeed,
} from "./roads";
import {
  MAX_TILE, MIN_TILE, indexOfTile, makeMachine, newWorld, orderMachine, plotAt, setLand, driveStep,
  syncWalkers, travel, walkerCanEnter, type World, type WorldEvent,
} from "./world";

function strip() {
  const world = newWorld();
  for (let y = -12; y <= -8; y++) for (let x = -12; x <= -5; x++) {
    setLand(world, { x, y, terrain: "grass", height: 0 });
  }
  return world;
}

function till(world: World, x: number, y: number) {
  setLand(world, { x, y, terrain: "field", height: 0 });
  const plot = plotAt(world, x, y)!;
  plot.stage = "tilled";
  return plot;
}

describe("colored roads", () => {
  it("starts with independent settings and centerlines on the permanent routes", () => {
    const world = newWorld();
    expect(world.traffic).toEqual(freshTraffic());
    expect(world.traffic).toMatchObject({ mode: "prefer", protect: true, manual: false, color: -1 });
    expect(inLane(world, 5, 8)).toBe(true);
    expect(inLane(world, 6, 8)).toBe(false);
    expect(canUpgradeRoad(world, 5, 8, 6)).toBe(false);
    expect(buildRoad(world, 5, 8, 6)).toBeTruthy();
    expect(removeRoad(world, 5, 8)).toBeTruthy();
    expect([-1, 0, 1, 2, 3, 4, 5, 6].map(roadReach)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([NaN, 1.5, 7, -2].map(roadReach)).toEqual([0, 0, 0, 0]);
  });

  it("widens one diamond per gem tier, rejects duplicates and removes a bulldozed overlay", () => {
    const world = strip();
    const id = indexOfTile(-10, -10);
    expect(inLane(world, -10, -10)).toBe(false);
    expect(buildRoad(world, -10, -10, 7)).toBeTruthy();
    expect(buildRoad(world, -10, -10)).toBeNull();
    expect(inLane(world, -10, -10)).toBe(true);
    for (let color = 0; color < 7; color++) {
      const x = -10 + Math.floor((color + 1) / 2);
      const y = -10 + Math.ceil((color + 1) / 2);
      expect(inLane(world, x, y)).toBe(false);
      expect(canUpgradeRoad(world, -10, -10, color)).toBe(true);
      expect(buildRoad(world, -10, -10, color)).toBeNull();
      expect(inLane(world, x, y)).toBe(true);
      expect(canUpgradeRoad(world, -10, -10, color)).toBe(false);
      expect(buildRoad(world, -10, -10, color)).toBeTruthy();
      expect(buildRoad(world, -10, -10, color - 1)).toBeTruthy();
      expect(world.traffic.colors.get(id)).toBe(color);
    }
    expect(world.paths.size).toBe(1);
    expect(freshTraffic().colors.size).toBe(0);
    expect(removeRoad(world, -10, -10)).toBeNull();
    expect(inLane(world, -10, -10)).toBe(false);
    expect(inLane(world, -9, -10)).toBe(false);
    expect(world.traffic.colors.size).toBe(0);
  });

  it("merges overlapping coverage, respects tracks and never wraps across a map seam", () => {
    const world = strip();
    expect(buildRoad(world, -10, -10, 1)).toBeNull();
    expect(buildRoad(world, -7, -10, 1)).toBeNull();
    world.tracks.add(indexOfTile(-7, -10));
    expect(canUpgradeRoad(world, -7, -10, 2)).toBe(false);
    expect(inLane(world, -9, -10)).toBe(true);
    removeRoad(world, -10, -10);
    expect(inLane(world, -9, -10)).toBe(true);
    expect(inLane(world, -10, -10)).toBe(false);
    // Copper Cay reaches the far western edge, but its neighboring row is dark sea.
    const y = ISLES[1]!.y - 24;
    expect(isDarkOcean(MIN_TILE, y - 1)).toBe(true);
    expect(buildRoad(world, MIN_TILE, y - 1, 6)).toBeTruthy();
    expect(buildRoad(world, MIN_TILE, y, 6)).toBeTruthy();
    world.opened |= 1 << 1;
    setLand(world, { x: MIN_TILE, y, height: 0, terrain: "dirt" });
    expect(buildRoad(world, MIN_TILE, y, 6)).toBeNull();
    expect(inLane(world, MIN_TILE - 1, y)).toBe(false);
    expect(inLane(world, MAX_TILE, y - 1)).toBe(false);
    expect(inLane(world, MIN_TILE + 1, y)).toBe(true);
    expect(canDrive(world, MIN_TILE + 1, y, true)).toBe(false); // Water inside the lane.
  });

  it("restores settings and upgrades while filtering locked, invalid and orphaned colors", () => {
    const world = strip();
    Object.assign(world.traffic, { mode: "strict", protect: false, manual: true, color: 4 });
    buildRoad(world, -10, -10);
    buildRoad(world, -10, -10, 4);
    buildRoad(world, -8, -10, 6);
    const saved = saveWorld(world);
    const restored = loadWorld(parseWorld(JSON.parse(JSON.stringify(saved))));
    expect(restored.traffic).toEqual(world.traffic);
    expect(inLane(restored, -10, -15)).toBe(true);
    expect(loadWorld(parseWorld({ ...saved, traffic: undefined })).traffic).toEqual(freshTraffic());
    const save = newSave();
    save.world = saved;
    save.world.traffic!.colors.push([indexOfTile(-9, -10), 4], [indexOfTile(-10, -10), 99]);
    const locked = loadWorld(parseSave(JSON.stringify(save)).world);
    expect(locked.traffic.color).toBe(-1);
    expect(locked.traffic.colors.size).toBe(0);
    expect(locked.paths.size).toBe(2);
    save.circuits.rules[4]!.ground = 1;
    const unlocked = loadWorld(parseSave(JSON.stringify(save)).world);
    expect(unlocked.traffic).toMatchObject({ mode: "strict", protect: false, manual: true, color: 4 });
    expect(unlocked.traffic.colors).toEqual(new Map([[indexOfTile(-10, -10), 4]]));
    expect(inLane(unlocked, -10, -15)).toBe(true);
    expect(inLane(unlocked, -10, -16)).toBe(false);
  });
});

describe("vehicle routes", () => {
  it("takes the fastest paved route in Prefer and the shortest route in Free", () => {
    const world = newWorld();
    const start = { x: 8, y: 12 };
    const goal = (x: number, y: number) => x === 15 && y === 12;
    for (let x = 8; x <= 15; x++) expect(buildRoad(world, x, 13, 0)).toBeNull();
    world.roads.meadows = 4;
    expect(tileSpeed(world, 8, 12)).toBe(1);
    expect(vehicleSpeed(world, 8, 12)).toBe(1.25);
    expect(vehicleSpeed(world, 8, 13)).toBe(2.5);
    expect(machinePath(world, start, goal)?.path.filter(p => p.y === 13)).toHaveLength(8);
    world.traffic.mode = "free";
    expect(machinePath(world, start, goal)?.path).toHaveLength(7);
    const truck = makeMachine(world, "truck", start.x, start.y);
    truck.path = [{ x: 9, y: 12 }];
    travel(world, truck, 1, 0.2);
    expect(truck.x).toBeCloseTo(8.25);
  });

  it("returns stranded machines along real ground and forbids shortcuts once back in lane", () => {
    const world = strip();
    world.traffic.mode = "strict";
    for (let x = -10; x <= -6; x++) buildRoad(world, x, -10);
    const truck = makeMachine(world, "truck", -10, -12);
    const goal = (x: number, y: number) => x === -6 && y === -10;
    const approach = [{ x: -10, y: -11 }, { x: -10, y: -10 }];
    expect(entryPath(world, truck)).toEqual(approach);
    expect(canStep(world, truck, { x: -9, y: -12 }, false)).toBe(false);
    expect(canStep(world, truck, approach[0]!, false)).toBe(true);
    expect(canStep(world, truck, approach[1]!, false)).toBe(false);
    truck.path = machinePath(world, truck, goal)!.path;
    expect(truck.path.slice(0, 2)).toEqual(approach);
    travel(world, truck, 1, 0.25);
    expect(truck.y).toBeCloseTo(-11.75);
    travel(world, truck, 1, 20);
    expect(truck).toMatchObject({ x: -6, y: -10 });
    expect(machinePath(world, truck, (x, y) => x === -6 && y === -9)).toBeNull();
    expect(canStep(world, truck, { x: -6, y: -9 }, false)).toBe(false);
    expect(canDrive(world, -6, -9, true)).toBe(true);
    world.traffic.manual = true;
    expect(driveStep(world, truck, "sw")).toBe(false);
    expect(orderMachine(world, truck, -6, -9, 10)).toBe(false);
    world.traffic.mode = "free";
    expect(canDrive(world, -6, -9, false)).toBe(true);
    expect(canDrive(world, -6, -9, true)).toBe(false);
    expect(walkerCanEnter(world, -6, -9)).toBe(true);
    world.traffic.manual = false;
    expect(driveStep(world, truck, "sw")).toBe(true);
  });

  it("reopens a blocked entry as terrain and soil change, then stops if the road is removed", () => {
    const world = newWorld();
    world.traffic.mode = "strict";
    for (const x of [-5, -3]) setLand(world, { x, y: -4, terrain: "grass", height: 0 });
    buildRoad(world, -3, -4);
    const start = { x: -5, y: -4 };
    expect(entryPath(world, start)).toBeNull();
    expect(entryPath(world, start)).toBeNull();
    const field = till(world, -4, -4);
    expect(entryPath(world, start)).toBeNull();
    expect(entryPath(world, start, true)).toHaveLength(2);
    field.stage = "growing";
    expect(entryPath(world, start)).toHaveLength(2);
    field.stage = "tilled";
    expect(entryPath(world, start)).toBeNull();
    world.traffic.protect = false;
    expect(entryPath(world, start)).toHaveLength(2);
    removeRoad(world, -3, -4);
    expect(entryPath(world, start)).toBeNull();
  });

  it("avoids unrelated tilled plots while allowing a spreader to reach its own planting target", () => {
    const world = strip();
    const start = { x: -10, y: -10 };
    const goal = (x: number, y: number) => x === -8 && y === -10;
    const other = till(world, -9, -10);
    const target = till(world, -8, -10);
    expect(canDrive(world, -9, -10, false)).toBe(false);
    expect(canDrive(world, -9, -10, true)).toBe(true);
    expect(machinePath(world, start, goal)).toBeNull();
    const route = machinePath(world, start, goal, true)!;
    expect(route.path).toHaveLength(4);
    expect(route.path).not.toContainEqual({ x: -9, y: -10 });
    const spreader = makeMachine(world, "spreader", start.x, start.y);
    spreader.path = route.path;
    spreader.job = { kind: "plant", tx: target.x, ty: target.y, done: 0, manual: false };
    travel(world, spreader, 1, 10);
    expect(spreader).toMatchObject({ x: -8, y: -10 });
    expect(other.stage).toBe("tilled");
    expect(target.stage).toBe("tilled");
  });

  it("lets a stranded spreader plant on a protected lane entrance, while other vehicles stay out", () => {
    const world = newWorld();
    world.traffic.mode = "strict";
    const start = { x: -8, y: -4 };
    setLand(world, { ...start, terrain: "grass", height: 0 });
    setLand(world, { x: -6, y: -4, terrain: "grass", height: 0 });
    buildRoad(world, -6, -4, 0);
    const crop = till(world, -7, -4);
    const goal = (x: number, y: number) => x === crop.x && y === crop.y;
    expect(machinePath(world, start, goal)).toBeNull();
    expect(machinePath(world, start, goal, true)?.path).toEqual([{ x: crop.x, y: crop.y }]);
    expect(canStep(world, start, crop, false)).toBe(false);
    expect(canStep(world, start, crop, false, true)).toBe(true);
  });

  it("rechecks live protection and tramples only crossed tilled plots during long movements", () => {
    const world = strip();
    const truck = makeMachine(world, "truck", -11, -10);
    const path = [{ x: -10, y: -10 }, { x: -9, y: -10 }, { x: -8, y: -10 }];
    truck.path = path.slice();
    const a = till(world, -10, -10);
    const b = till(world, -9, -10);
    const c = till(world, -8, -10);
    c.stage = "ripe";
    a.soil = 4;
    const events: WorldEvent[] = [];
    travel(world, truck, 1, 10, events);
    expect(truck.path).toHaveLength(0);
    expect(truck.x).toBe(-11);
    expect(a.stage).toBe("tilled");
    syncWalkers(world, [{ id: 1, home: "mountain", level: 1 }]);
    const dwarf = world.walkers[0]!;
    Object.assign(dwarf, { x: -11, y: -10, path: path.slice() });
    travel(world, dwarf, 1, 10, events);
    expect(dwarf.x).toBe(-8);
    expect(a.stage).toBe("tilled");
    truck.auto = false;
    truck.path = path.slice();
    travel(world, truck, 1, 10, events);
    expect(events.filter(e => e.kind === "trample")).toHaveLength(2);
    expect(a).toMatchObject({ stage: "wild", soil: 4 });
    expect(b.stage).toBe("wild");
    expect(c.stage).toBe("ripe");
    world.traffic.protect = false;
    b.stage = "tilled";
    truck.auto = true;
    truck.path = [{ x: -9, y: -10 }];
    travel(world, truck, 1, 2);
    expect(b.stage).toBe("wild");
  });
});
