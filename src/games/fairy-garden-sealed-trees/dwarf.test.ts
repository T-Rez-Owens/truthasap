import { describe, expect, it } from "vitest";
import { readCircuits } from "./circuits";
import { roadReach } from "./road-traffic";
import { DwarfBuilder } from "./dwarf";
import { ISLES } from "./geography";
import { ROAD_COST } from "./construction";
import { buildRoad, machinePath, removeRoad, tileSpeed, TRACK_SPEED } from "./roads";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  canPlantTree, homeStart, indexOfTile, makeMachine, newWorld, setLand, terrainAt, travel, walkerCanEnter,
} from "./world";

describe("dwarf road crew", () => {
  it("starts close to a dwarf with a clear target and places a road in front", () => {
    const world = newWorld();
    const builder = new DwarfBuilder(world, homeStart("mountain"));
    const wallet = { metal: ROAD_COST };
    expect(walkerCanEnter(world, builder.pos.x, builder.pos.y)).toBe(true);
    expect(builder.problem(wallet)).toBeNull();
    const { x, y } = builder.aim;
    expect(x).toBeCloseTo(builder.pos.x + Math.sin(builder.yaw));
    expect(y).toBeCloseTo(builder.pos.y - Math.cos(builder.yaw));
    expect(builder.build(wallet)).toBeNull();
    expect(world.paths).toEqual(new Set([indexOfTile(x, y)]));
    expect(world.tracks.size).toBe(0);
    expect(wallet.metal).toBe(0);
    expect(builder.progress).toBe(0);
    expect(builder.move("forward")).toBe(false);
    builder.step(0.15);
    expect(builder.progress).toBeGreaterThan(0);
    expect(builder.progress).toBeLessThan(1);
    builder.step(1);
    expect(builder.progress).toBe(1);
    expect(builder.move("forward")).toBe(true);
    expect(builder.pos).toEqual({ x, y });
  });

  it("interpolates a left turn across north and strafes without turning or building mid-step", () => {
    const world = newWorld();
    for (let y = -8; y <= -3; y++) for (let x = -5; x <= -3; x++) {
      setLand(world, { x, y, terrain: "grass", height: 0 });
    }
    const builder = new DwarfBuilder(world, { x: -4, y: -4 });
    expect(builder.yaw).toBe(0);
    builder.turn(-1);
    builder.step(0.08);
    expect(builder.pose.yaw).toBeCloseTo(-Math.PI / 4);
    expect(builder.move("back")).toBe(false);
    builder.step(1);
    expect(builder.aim).toEqual({ x: -5, y: -4 });
    expect(builder.move("right")).toBe(true);
    builder.step(0.1);
    expect(builder.pose.y).toBeCloseTo(-4.5);
    expect(builder.build({ metal: 1 })).toBeTruthy();
    expect(world.paths.size).toBe(0);
    builder.step(1);
    expect(builder.pose).toEqual({ x: -4, y: -5, yaw: builder.yaw });
    expect(builder.aim).toEqual({ x: -5, y: -5 });
    expect(builder.move("left")).toBe(true);
    builder.step(1);
    expect(builder.move("back")).toBe(true);
    builder.step(1);
    expect(builder.pos).toEqual({ x: -3, y: -4 });
  });

  it("rechecks machine occupancy, water and available materials before spending", () => {
    const world = newWorld();
    for (const x of [-5, -4]) setLand(world, { x, y: -8, terrain: "grass", height: 0 });
    const builder = new DwarfBuilder(world, { x: -6, y: -8 });
    expect(builder.pos).toEqual({ x: -5, y: -8 });
    const wallet = { metal: 0 };
    expect(builder.build(wallet)).toMatch(/metal/);
    expect(builder.build({ metal: NaN })).toBeTruthy();
    const { x, y } = builder.aim;
    world.plans = 1;
    makeMachine(world, "truck", x, y);
    expect(builder.build(wallet)).toBeTruthy();
    expect(builder.move("forward")).toBe(false);
    world.machines.length = 0;
    world.land.delete(indexOfTile(x, y));
    expect(builder.move("forward")).toBe(false);
    expect(builder.build(wallet)).toBeTruthy();
    expect(world.paths.size).toBe(0);
    expect(world.plans).toBe(1);
    expect(wallet.metal).toBe(0);
  });

  it("spends plans first, upgrades an owned road once, and removes the track for free", () => {
    const world = newWorld();
    const builder = new DwarfBuilder(world, { x: 8, y: 13 });
    const wallet = { metal: ROAD_COST };
    world.plans = 1;
    const { x, y } = builder.aim;
    expect(builder.build(wallet)).toBeNull();
    expect(world.plans).toBe(0);
    expect(wallet.metal).toBe(ROAD_COST);
    builder.step(1);
    expect(builder.build(wallet)).toMatch(/already/);
    builder.tool = "rail";
    expect(builder.build(wallet)).toBeNull();
    expect(wallet.metal).toBe(0);
    expect(world.tracks.has(indexOfTile(x, y))).toBe(true);
    expect(canPlantTree(world, x, y)).toBe(false);
    builder.step(1);
    expect(builder.build(wallet)).toMatch(/already/);
    builder.tool = "remove";
    expect(builder.build(wallet)).toBeNull();
    expect(world.paths.size).toBe(0);
    expect(world.tracks.size).toBe(0);
    expect(wallet.metal).toBe(0);
    expect(canPlantTree(world, x, y)).toBe(true);
  });

  it("cycles only ground gem colors, pays once per improvement and keeps the tint under a rail", () => {
    const world = newWorld();
    const builder = new DwarfBuilder(world, { x: 8, y: 13 });
    const circuits = readCircuits();
    const wallet = { metal: 2 };
    const { x, y } = builder.aim;
    const tile = indexOfTile(x, y);
    expect(builder.cycleColor(circuits)).toBe(false);
    expect(world.traffic.color).toBe(-1);
    circuits.rules[0]!.ground = 1;
    circuits.rules[4]!.ground = 3;
    circuits.rules[6]!.ground = 1;
    circuits.rules[2]!.sent = 60;
    expect(builder.cycleColor(circuits)).toBe(true);
    expect(world.traffic.color).toBe(0);
    world.plans = 1;
    expect(builder.build(wallet)).toBeNull();
    expect(world.traffic.colors.get(tile)).toBe(0);
    expect(world.plans).toBe(0);
    expect(wallet.metal).toBe(2);
    builder.step(1);
    expect(builder.build(wallet)).toMatch(/already/);
    builder.cycleColor(circuits);
    expect(world.traffic.color).toBe(4);
    expect(builder.upgrading).toBe(true);
    expect(builder.build({ metal: 0 })).toMatch(/metal/);
    expect(world.traffic.colors.get(tile)).toBe(0);
    expect(builder.build(wallet)).toBeNull();
    expect(roadReach(world.traffic.colors.get(tile)!)).toBe(5);
    expect(wallet.metal).toBe(1);
    builder.step(1);
    builder.cycleColor(circuits);
    expect(world.traffic.color).toBe(6);
    builder.cycleColor(circuits);
    expect(world.traffic.color).toBe(-1);
    expect(builder.upgrading).toBe(false);
    expect(builder.build(wallet)).toMatch(/already/);
    expect(wallet.metal).toBe(1);
    builder.tool = "rail";
    expect(builder.build(wallet)).toBeNull();
    expect(wallet.metal).toBe(0);
    expect(world.tracks.has(tile)).toBe(true);
    expect(world.traffic.colors.get(tile)).toBe(4);
    builder.step(1);
    builder.tool = "remove";
    expect(builder.build(wallet)).toBeNull();
    expect(world.traffic.colors.has(tile)).toBe(false);
  });

  it("faces a nearby upgrade when the only adjacent land has already been paved", () => {
    const world = newWorld();
    for (const x of [-7, -6]) setLand(world, { x, y: -8, terrain: "grass", height: 0 });
    expect(buildRoad(world, -6, -8)).toBeNull();
    world.traffic.color = 1;
    const builder = new DwarfBuilder(world, { x: -7, y: -8 });
    expect(builder.aim).toEqual({ x: -6, y: -8 });
    expect(builder.upgrading).toBe(true);
  });

  it("applies the active paving color when laying a new track directly", () => {
    const world = newWorld();
    const builder = new DwarfBuilder(world, { x: 8, y: 13 });
    const wallet = { metal: ROAD_COST };
    const id = indexOfTile(builder.aim.x, builder.aim.y);
    world.traffic.color = 6;
    builder.tool = "rail";
    expect(builder.build(wallet)).toBeNull();
    expect(world.tracks.has(id)).toBe(true);
    expect(world.traffic.colors.get(id)).toBe(6);
    expect(wallet.metal).toBe(0);
  });

  it("saves consecutive tracks on signed tiles and ignores invalid or orphaned rails", () => {
    const world = newWorld();
    for (let x = -5; x <= -2; x++) setLand(world, { x, y: 7, terrain: "grass", height: 0 });
    const builder = new DwarfBuilder(world, { x: -5, y: 7 });
    builder.tool = "rail";
    const wallet = { metal: 2 };
    for (let i = 0; i < 2; i++) {
      expect(builder.build(wallet)).toBeNull();
      builder.step(1);
      expect(builder.move("forward")).toBe(true);
      builder.step(1);
    }
    const saved = saveWorld(world);
    expect(saved.tracks).toEqual([indexOfTile(-4, 7), indexOfTile(-3, 7)]);
    const loaded = loadWorld(parseWorld(JSON.parse(JSON.stringify(saved))));
    expect(loaded.tracks).toEqual(world.tracks);
    expect(loaded.paths).toEqual(loaded.tracks);
    expect(removeRoad(loaded, -4, 7)).toBeNull();
    expect(loaded.tracks.has(indexOfTile(-4, 7))).toBe(false);
    expect(parseWorld({ ...saved, tracks: [-1, null, "7", indexOfTile(5, 8), indexOfTile(-2, 7)] }).tracks).toEqual([]);
    expect(parseWorld({ ...saved, tracks: undefined }).tracks).toEqual([]);
  });

  it("migrates 48-wide player rails and their colors at the same coordinate and ignores rails from before track support", () => {
    const old = 23 * 48; // (-16, 7) in v2.6
    const id = indexOfTile(-16, 7);
    const loaded = loadWorld(parseWorld({
      pathWidth: 48, land: [{ x: -16, y: 7, terrain: "grass", height: 0 }],
      paths: [old], tracks: [old, old + 1], traffic: { colors: [[old, 4], [old + 1, 1]] },
    }));
    expect(loaded.paths).toEqual(new Set([id]));
    expect(loaded.tracks).toEqual(loaded.paths);
    expect(loaded.traffic.colors).toEqual(new Map([[id, 4]]));
    expect(removeRoad(loaded, -16, 7)).toBeNull();
    expect(terrainAt(loaded, -16, 7)).toBe("grass");
    const legacy = parseWorld({ pathWidth: 32, paths: [328], tracks: [328], traffic: { colors: [[328, 4]] } });
    expect(legacy.paths).toEqual([indexOfTile(8, 10)]);
    expect(legacy.tracks).toEqual([]);
    expect(legacy.traffic?.colors).toEqual([]);
  });

  it("stays on an open island when its landing is the only dry tile", () => {
    const world = newWorld();
    world.opened = 1;
    const dock = ISLES[0]!;
    const builder = new DwarfBuilder(world, dock);
    expect(builder.pos).toEqual(dock);
    expect(builder.problem({ metal: 1 })).toBeTruthy();
    expect(builder.move("forward")).toBe(false);
  });

  it("builds on raw dirt, then stops at the dark ocean without spending supplies", () => {
    const world = newWorld();
    for (const x of [30, 31]) setLand(world, { x, y: 2, terrain: "dirt", height: 0 });
    const builder = new DwarfBuilder(world, { x: 30, y: 2 });
    const wallet = { metal: 2 };
    expect(builder.build(wallet)).toBeNull();
    builder.step(1);
    expect(builder.move("forward")).toBe(true);
    builder.step(1);
    expect(builder.aim).toEqual({ x: 32, y: 2 });
    builder.tool = "rail";
    expect(builder.build(wallet)).toMatch(/dark ocean/i);
    expect(builder.move("forward")).toBe(false);
    expect(wallet.metal).toBe(1);
    expect(world.paths).toEqual(new Set([indexOfTile(31, 2)]));
    expect(world.tracks.size).toBe(0);
  });

  it("moves trucks faster than max-level roads and routes machines along the completed line", () => {
    const world = newWorld();
    world.roads.meadows = 4;
    for (let x = 8; x <= 15; x++) {
      expect(buildRoad(world, x, 13)).toBeNull();
      world.tracks.add(indexOfTile(x, 13));
    }
    expect(buildRoad(world, 8, 12)).toBeNull();
    expect(tileSpeed(world, 8, 13)).toBeGreaterThan(tileSpeed(world, 8, 12));
    const route = machinePath(world, { x: 8, y: 12 }, (x, y) => x === 15 && y === 12)!;
    expect(route.path.filter(p => p.y === 13)).toHaveLength(8);
    const truck = makeMachine(world, "truck", 8, 13);
    truck.path = [{ x: 9, y: 13 }];
    travel(world, truck, 1, 0.1);
    expect(truck.x).toBeCloseTo(8 + TRACK_SPEED * 0.1);
  });
});
