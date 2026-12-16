import { describe, expect, it } from "vitest";
import { availableArm, placeBelt, removeBelt, type BeltKind } from "./belts";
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

describe("Gem belts", () => {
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
    expect(belt.loads[0]?.gems).toEqual([1, 1]);
    expect(gems(tick(restored, 8))).toEqual([1, 1]);
    expect(gems(tick(restored, 1))).toEqual([]);
  });

  it("keeps a partial delivery on the belt and drains it once after a reload", () => {
    const world = newWorld();
    const belt = readyBelt(world, "gem", 11, 1);
    const harvester = makeMachine(world, "harvester", 10, 1);
    harvester.auto = false;
    const plot = plotAt(world, 10, 1)!;
    plot.stage = "ripe";
    plot.fed = true;
    const pickup = useTool(world, harvester, 1, NO_BOOSTS);
    expect(gems(pickup)).toEqual([]);
    expect(belt.loads[0]?.gems).toEqual([1, 1, 1]);
    expect(removeBelt(world, belt.x, belt.y)).toBeNull();
    expect(gems(tick(world, 8, 1))).toEqual([1]);
    expect(belt.loads[0]?.gems).toEqual([1, 1]);
    const restored = reload(world);
    expect(restored.belts[0]).toMatchObject({ draining: true, loads: [{ t: 1, gems: [1, 1] }] });
    expect(gems(tick(restored, 1, 0))).toEqual([]);
    expect(catchUpWorld(restored, crew, NO_BOOSTS, 2, 40, () => 0.5).gems).toEqual([1, 1]);
    expect(restored.belts).toEqual([]);
    expect(gems(tick(restored, 1))).toEqual([]);
  });
});

describe("Freight belts", () => {
  it("keeps blueprint pieces in the discovery count, unlocking the design only at the printer", () => {
    const world = newWorld();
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
