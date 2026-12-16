import { describe, expect, it } from "vitest";
import { availableArm, loadBelt, placeBelt, removeBelt, type BeltKind } from "./belts";
import { GRASS, MAX_CROP } from "./cargo";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, LOG_LOAD, NO_BOOSTS, catchUpWorld, designFound, makeMachine, newWorld,
  piecesFound, plotAt, stepWorld, useTool, type World, type WorldEvent,
} from "./world";

const crew = { drivers: [], dwarfs: 0 };
const tick = (world: World, dt: number, room = 40) => stepWorld(world, crew, NO_BOOSTS, dt, room, () => 0.5);
const gems = (events: WorldEvent[]) => events.flatMap(event => event.gems ?? []);
const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));

function readyBelt(world: World, kind: BeltKind, x: number, y: number) {
  expect(placeBelt(world, kind, x, y)).toBeNull();
  const line = world.belts.at(-1)!;
  line.build = 1;
  return line;
}

describe("Harvest belts", () => {
  it("requires completed wiring and lets overlapping arms harvest a crop only once", () => {
    const world = newWorld();
    const plot = plotAt(world, 11, 1)!;
    plot.stage = "ripe";
    plot.fed = true;
    expect(placeBelt(world, "gem", 11, 0)).toBeNull();
    expect(availableArm(world.belts[0]!)).toBe(false);
    world.belts[0]!.build = 0.8;
    const restored = reload(world);
    const belt = restored.belts[0]!;
    const pantry = restored.picnic.food;
    expect(belt.build).toBe(0.8);
    tick(restored, 1);
    expect(belt.loads).toEqual([]);
    expect(plotAt(restored, 11, 1)?.stage).toBe("ripe");
    belt.build = 1;
    readyBelt(restored, "gem", 10, 1);
    const pickup = tick(restored, 0.1);
    expect(gems(pickup)).toEqual([]);
    expect(pickup.filter(e => e.kind === "pickup")).toHaveLength(1);
    expect(plotAt(restored, 11, 1)?.stage).toBe("wild");
    expect(belt.loads[0]?.gems).toEqual([GRASS, GRASS]);
    expect(restored.picnic.food).toBe(pantry);
    const delivery = tick(restored, 8, 0);
    expect(gems(delivery)).toEqual([]);
    expect(delivery.filter(e => e.food)).toMatchObject([{ kind: "harvest", food: 2 }]);
    expect(restored.picnic.food).toBe(pantry + 2);
    expect(tick(restored, 1).some(e => e.food)).toBe(false);
    expect(restored.picnic.food).toBe(pantry + 2);
  });

  it("drains a doubled rainbow harvest into the pantry after a reload, even with a full gem tray", () => {
    const world = newWorld();
    const pantry = world.picnic.food;
    const belt = readyBelt(world, "gem", 11, 1);
    const harvester = makeMachine(world, "harvester", 10, 1);
    harvester.auto = false;
    const plot = plotAt(world, 10, 1)!;
    plot.stage = "ripe";
    plot.fed = true;
    plot.soil = 6;
    const pickup = useTool(world, harvester, 0, { ...NO_BOOSTS, twinGems: true }, () => 0);
    expect(gems(pickup)).toEqual([]);
    expect(belt.loads[0]?.gems).toEqual(Array(MAX_CROP).fill(GRASS));
    expect(world.picnic.food).toBe(pantry);
    expect(removeBelt(world, belt.x, belt.y)).toBeNull();
    const restored = reload(world);
    expect(restored.belts[0]!.loads[0]!.gems).toHaveLength(MAX_CROP);
    expect(catchUpWorld(restored, crew, NO_BOOSTS, 8, 0).gems).toEqual([]);
    expect(restored.belts).toEqual([]);
    expect(restored.picnic.food).toBe(pantry + 18);
  });

  it("credits all grass but keeps legacy gems aboard until the tray has space", () => {
    const world = newWorld();
    const pantry = world.picnic.food;
    const belt = readyBelt(world, "gem", 11, 1);
    loadBelt(belt, belt, { gems: [1, GRASS, 1, 1, GRASS] }, []);
    expect(removeBelt(world, belt.x, belt.y)).toBeNull();
    expect(gems(tick(world, 8, 1))).toEqual([1]);
    expect(world.picnic.food).toBe(pantry + 2);
    expect(belt.loads[0]?.gems).toEqual([1, 1]);
    const restored = reload(world);
    expect(restored.belts[0]).toMatchObject({ draining: true, loads: [{ t: 1, gems: [1, 1] }] });
    expect(gems(tick(restored, 1, 0))).toEqual([]);
    expect(catchUpWorld(restored, crew, NO_BOOSTS, 2, 40, () => 0.5).gems).toEqual([1, 1]);
    expect(restored.belts).toEqual([]);
    expect(gems(tick(restored, 1))).toEqual([]);
    expect(restored.picnic.food).toBe(pantry + 2);
  });
});

describe("Freight belts", () => {
  it("delivers a legacy excavator's remaining blueprint pieces once, unlocking only at the printer", () => {
    const world = newWorld();
    expect(piecesFound(world, "tiller")).toBe(0);
    // Older gardens could have a partial drawing and cargo already in transit.
    world.pieces.tiller = 1;
    const belt = readyBelt(world, "freight", 2, 10);
    const digger = makeMachine(world, "digger", 1, 10);
    digger.cargo.tiller = 2;
    tick(world, 0.1);
    expect(digger.cargo.tiller).toBe(0);
    expect(belt.loads[0]?.pieces?.tiller).toBe(2);
    expect(piecesFound(world, "tiller")).toBe(3);
    expect(designFound(world, "tiller")).toBe(false);
    const restored = reload(world);
    expect(piecesFound(restored, "tiller")).toBe(3);
    expect(restored.pieces.tiller).toBe(1);
    expect(designFound(restored, "tiller")).toBe(false);
    expect(tick(restored, 8).filter(e => e.kind === "found" && e.design === "tiller")).toHaveLength(1);
    expect(designFound(restored, "tiller")).toBe(true);
    expect(tick(restored, 8).some(e => e.kind === "found")).toBe(false);
    expect(piecesFound(restored, "tiller")).toBe(3);
  });

  it("takes a shed load before the cart and drops a logging truck's delivery order after pickup", () => {
    const world = newWorld();
    const belt = readyBelt(world, "freight", 2, 10);
    world.shed.spreader = 1;
    tick(world, 0.1);
    expect(world.cart).toBeNull();
    expect(world.shed.spreader).toBe(0);
    expect(belt.loads[0]?.pieces?.spreader).toBe(1);
    const logger = makeMachine(world, "logger", 2, 9);
    logger.auto = false;
    logger.logs = LOG_LOAD;
    logger.job = { kind: "deliver", tx: BUILDINGS.workshop.x, ty: BUILDINGS.workshop.y, done: 0, manual: true };
    logger.path = [{ x: 2, y: 8 }];
    tick(world, 1.5);
    expect(logger).toMatchObject({ logs: 0, job: null, path: [], auto: false });
    expect(world.wood).toBe(0);
    const restored = reload(world);
    const away = catchUpWorld(restored, crew, NO_BOOSTS, 12, 40, () => 0.5);
    expect(away.wood).toBe(LOG_LOAD);
    expect(restored.wood).toBe(LOG_LOAD);
    expect(restored.pieces.spreader).toBe(1);
    expect(restored.belts[0]?.loads).toEqual([]);
  });
});
