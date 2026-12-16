import { describe, expect, it } from "vitest";
import { loadWorld, newSave, parseSave, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, COLS, DESIGNS, NO_BOOSTS, ROWS, canPrint, designFound, handWork, newWorld, plotAt,
  indexOfTile, makeMachine, setLand, startPrint, stepWorld, syncWalkers, terrainAt, tileAtIndex, useTool, type WorldEvent,
} from "./world";
import { freshMeadow, launchMud, machineDepth, mineCleared, mudCost, peachRate, shore, splash, stepSplashes, tapMud } from "./meadow";

const crew = { drivers: [], dwarfs: 0 };
const pig = { id: 2, home: "muddy", kind: "piglet", level: 1 } as const;

describe("A new animal garden", () => {
  it("starts small and keeps legacy towns, blueprints and controls on the old rules", () => {
    const fresh = newSave();
    const world = loadWorld(fresh.world);
    expect(fresh.autoDrop).toBe(false);
    expect(world.plots.size).toBe(2);
    expect(world.pieces.tiller).toBe(0);
    expect(world.meadow).toEqual(freshMeadow());
    expect(terrainAt(world, 10, 2)).toBe("water");
    for (const { x, y } of Object.values(BUILDINGS)) expect(terrainAt(world, x, y)).not.toBe("water");
    for (const version of [1, 2]) {
      const legacy = parseSave(JSON.stringify({ version, world: { ...saveWorld(newWorld()), meadow: undefined } }));
      expect(legacy.autoDrop).toBe(true);
      expect(legacy.world.meadow).toBeNull();
      expect(legacy.world.plots).toHaveLength(6);
      expect(legacy.world.pieces.tiller).toBe(1);
    }
  });

  it("lets recruits roll at their own speed and spend stock on either destination", () => {
    const m = freshMeadow();
    m.target = "stock";
    const world = newWorld(m);
    syncWalkers(world, [pig, { ...pig, id: 3, kind: "duckling" }], () => 0.5);
    const events = stepWorld(world, crew, NO_BOOSTS, 3, 0);
    expect(m.mud).toBe(3);
    expect(events.filter(e => e.kind === "mud").map(e => e.walker)).toEqual([2, 2, 3]);
    expect(splash(world, "field", { x: -16, y: -16 })).toBeNull();
    expect(splash(world, "field", { x: 10, y: 1 })).toBeNull();
    expect(splash(world, "field", { x: 10, y: 2 })).toEqual({ x: 10, y: 2 });
    expect(plotAt(world, 10, 2)?.soil).toBe(1);
    expect(m.mud).toBe(1);
    expect(splash(world, "mountain")).toBeNull();
    m.target = "mountain";
    expect(tapMud(world, 99, events)).toBe(false);
    expect(tapMud(world, 2, events)).toBe(true);
    expect(tapMud(world, 2, events)).toBe(true);
    expect(m.depth).toBe(1);
    expect(m.flights).toHaveLength(1);
    expect(m.flights[0]?.to).toEqual(BUILDINGS.mine);
    stepSplashes(world, 0.9, events);
    expect(events.at(-1)).toEqual({ kind: "splash", walker: 2, ...BUILDINGS.mine });
    expect(m.mud).toBe(0);
    expect(m.depth).toBe(2);
    expect(mudCost(m, "mountain")).toBe(4);
    const copy = loadWorld(parseWorld(saveWorld(world)));
    expect(copy.meadow).toEqual(m);
    expect(plotAt(copy, 10, 2)?.soil).toBe(1);
  });

  it("expands each selected shore, then covers a whole planet without wasting mud", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    syncWalkers(world, [pig], () => 0.5);
    for (const side of ["north", "south", "west", "east"] as const) {
      m.direction = side;
      const events = stepWorld(world, crew, NO_BOOSTS, 3, 0);
      expect(events.some(e => e.kind === "splash")).toBe(false);
      stepSplashes(world, 0.9, events);
      const event = events.find(e => e.kind === "splash")!;
      expect(event.walker).toBe(pig.id);
      expect(side === "north" ? event.y < 8 : side === "south" ? event.y > 7 :
        side === "west" ? event.x < 8 : event.x > 7).toBe(true);
    }
    m.direction = "all";
    m.mud = COLS * ROWS * 2;
    for (let i = 0; i < COLS * ROWS; i++) {
      if (!splash(world, "field")) break;
    }
    const remaining = m.mud;
    expect(splash(world, "field")).toBeNull();
    expect(m.mud).toBe(remaining);
    const restored = loadWorld(parseWorld(saveWorld(world)));
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => tileAtIndex(i));
    expect(cells.filter(p => terrainAt(restored, p.x, p.y) === "water")).toEqual([]);
  });

  it("requires both Blue and the actual mine clear, independently of character records", () => {
    const save = newSave();
    save.deepest = 99;
    const world = loadWorld(parseSave(JSON.stringify(save)).world);
    const m = world.meadow!;
    expect(m.depth).toBe(1);
    const spot = world.spots[0]!;
    for (let i = 0; i < 3; i++) handWork(world, spot.x, spot.y, 0);
    expect(m.mud).toBe(1);
    expect(world.shed.tiller).toBe(0);
    expect(designFound(world, "tiller")).toBe(false);
    mineCleared(world, 2);
    expect(designFound(world, "spreader")).toBe(false);
    mineCleared(world, 1);
    expect(designFound(world, "logger")).toBe(true);
    expect(canPrint(world, "tiller", 20, 1)).toBe("blue");
    expect(startPrint(world, "tiller", 20, 1)).toBeNull();
    m.blue = true;
    expect(canPrint(world, "spreader", 20, 1)).toBe("notFound");
    for (const { kind, pieces } of DESIGNS) {
      const depth = machineDepth(kind);
      m.depth = depth;
      mineCleared(world, depth);
      mineCleared(world, depth);
      expect(world.pieces[kind]).toBe(pieces);
      expect(canPrint(world, kind, 20, 1)).toBe("ok");
    }
    expect(startPrint(world, "tiller", 20, 1)).toBeGreaterThan(0);
  });

  it("counts local Peach at harvest once, ages each sample out and retains the unlock across saves", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    const crop = plotAt(world, 10, 1)!;
    const pick = (level: number, room: number) => {
      Object.assign(crop, { stage: "ripe", soil: level, fed: true });
      handWork(world, crop.x, crop.y, room);
    };
    pick(2, 2);
    pick(1, 0);
    expect(peachRate(m)).toBe(0);
    pick(1, 1);
    stepWorld(world, crew, NO_BOOSTS, 30, 0);
    for (let i = 0; i < 49; i++) pick(1, 2);
    expect(peachRate(m)).toBe(99);
    expect(m.peachReady).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 30, 0);
    expect(peachRate(m)).toBe(98);
    pick(1, 2);
    expect(m.peachReady).toBe(true);
    m.basket[1] = 6;
    const restored = loadWorld(parseWorld(saveWorld(world)));
    stepWorld(restored, crew, NO_BOOSTS, 1, 40);
    expect(peachRate(restored.meadow!)).toBe(100);
    expect(restored.meadow!.basket[1]).toBe(0);
    expect(m.basket[1]).toBe(6);
    stepWorld(restored, crew, NO_BOOSTS, 59, 40);
    expect(peachRate(restored.meadow!)).toBe(0);
    expect(restored.meadow!.peachReady).toBe(true);
  });

  it("gives each Piglet a visible spot and rewards higher levels and Lucky Digs", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    m.target = "stock";
    syncWalkers(world, [pig, { ...pig, id: 4, level: 5 }], () => 0.5);
    const positions = world.walkers.map(({ x, y }) => [x, y]);
    expect(positions[0]).not.toEqual(positions[1]);
    const events = stepWorld(world, crew, { ...NO_BOOSTS, luckyDigs: true }, 1.2, 0);
    expect(events.filter(e => e.kind === "mud").map(e => e.walker)).toEqual([2, 4, 4]);
    expect(m.mud).toBe(3);
  });
});

describe("Mud delivery", () => {
  it("throws stored mud from the shed and only builds on impact", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    const tile = { x: 10, y: 2 };
    m.target = "stock";
    m.mud = 5;
    expect(launchMud(world, "field", tile)).toEqual(tile);
    expect(launchMud(world, "field", tile)).toBeNull();
    expect(launchMud(world, "mountain")).toEqual(BUILDINGS.mine);
    expect(m.mud).toBe(0);
    expect(m.flights.map(f => f.from)).toEqual([BUILDINGS.shed, BUILDINGS.shed]);
    expect(m.target).toBe("stock");
    const events: WorldEvent[] = [];
    stepSplashes(world, 0.8, events);
    expect(terrainAt(world, tile.x, tile.y)).toBe("water");
    expect(m.depth).toBe(1);
    expect(events).toHaveLength(0);
    stepSplashes(world, 0.1, events);
    expect(plotAt(world, tile.x, tile.y)?.soil).toBe(1);
    expect(m.depth).toBe(2);
    expect(events).toHaveLength(2);
    expect(m.flights).toHaveLength(0);
  });

  it("keeps a throw in the air across a save, then lands exactly once without its sender", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    syncWalkers(world, [pig], () => 0.5);
    const { x, y } = world.walkers[0]!;
    stepWorld(world, crew, NO_BOOSTS, 3, 0);
    expect(m.mud).toBe(0);
    const flight = m.flights[0]!;
    const { to } = flight;
    expect(flight).toMatchObject({ from: { x, y }, walker: pig.id, t: 0, target: "field", cost: 2 });
    expect(terrainAt(world, to.x, to.y)).toBe("water");
    expect(shore(world, to)).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 0.45, 0);
    expect(flight.t).toBeCloseTo(0.5);
    m.target = "stock";
    const restored = loadWorld(parseWorld(saveWorld(world)));
    expect(restored.meadow!.flights).toEqual(m.flights);
    expect(restored.walkers).toHaveLength(0);
    expect(plotAt(restored, to.x, to.y)).toBeUndefined();
    const events = stepWorld(restored, crew, NO_BOOSTS, 0.45, 0);
    expect(events.filter(e => e.kind === "splash")).toEqual([{ kind: "splash", ...to, walker: pig.id }]);
    expect(plotAt(restored, to.x, to.y)?.soil).toBe(1);
    expect(restored.meadow!.flights).toEqual([]);
    expect(stepWorld(restored, crew, NO_BOOSTS, 1, 0).some(e => e.kind === "splash")).toBe(false);
    expect(terrainAt(world, to.x, to.y)).toBe("water");
  });

  it("sends an excavator's mud from the dig site and refunds a blocked shore", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    const { x, y } = world.spots[0]!;
    const machine = makeMachine(world, "digger", x, y);
    machine.auto = false;
    const events = useTool(world, machine, 0);
    expect(m.flights).toHaveLength(1);
    const flight = m.flights[0]!;
    expect(flight.from).toEqual({ x, y });
    expect(flight.walker).toBeUndefined();
    setLand(world, { ...flight.to, terrain: "grass", height: 0 });
    stepSplashes(world, 1, events);
    expect(m.mud).toBe(2);
    expect(m.flights).toHaveLength(0);
    expect(terrainAt(world, flight.to.x, flight.to.y)).toBe("grass");
    expect(events.some(e => e.kind === "splash")).toBe(false);
  });

  it("reserves distinct land, skips blueprints and returns mud if plans change", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    syncWalkers(world, [pig, { ...pig, id: 3 }], () => 0.5);
    m.direction = "north";
    const planned = { x: 10, y: 2 };
    expect(shore(world, planned)).toBe(true);
    world.planned.add(indexOfTile(planned.x, planned.y));
    expect(shore(world, planned)).toBe(false);
    const events = stepWorld(world, crew, NO_BOOSTS, 3, 0);
    expect(m.flights).toHaveLength(2);
    const a = m.flights[0]!.to, b = m.flights[1]!.to;
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(planned);
    expect(b).not.toEqual(planned);
    m.mud = 2;
    expect(splash(world, "field", a)).toBeNull();
    world.planned.add(indexOfTile(b.x, b.y));
    stepSplashes(world, 0.9, events);
    expect(m.mud).toBe(4);
    expect(terrainAt(world, a.x, a.y)).toBe("field");
    expect(terrainAt(world, b.x, b.y)).toBe("water");
    expect(events.filter(e => e.kind === "splash")).toHaveLength(1);
  });

  it("never double-buys a mountain level or launches from a hauling animal", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    syncWalkers(world, [pig], () => 0.5);
    const events: WorldEvent[] = [];
    m.target = "mountain";
    m.mud = 8;
    world.walkers[0]!.hauling = true;
    expect(tapMud(world, pig.id, events)).toBe(false);
    world.walkers[0]!.hauling = false;
    expect(tapMud(world, pig.id, events)).toBe(true);
    expect(tapMud(world, pig.id, events)).toBe(true);
    expect(m.flights).toHaveLength(1);
    expect(m.mud).toBe(7);
    expect(splash(world, "mountain")).toBeNull();
    m.depth++; // An excavator reached the rock before the throw.
    const copy = loadWorld(parseWorld(saveWorld(world)));
    stepSplashes(copy, 0.9, events);
    expect(copy.meadow!.depth).toBe(2);
    expect(copy.meadow!.mud).toBe(10);
    expect(events.some(e => e.kind === "splash")).toBe(false);
  });
  it("loads old gardens without phantom throws and rejects corrupt or duplicated cargo", () => {
    const saved = saveWorld(newWorld(freshMeadow()));
    const older = { ...saved.meadow, flights: undefined };
    expect(parseWorld({ ...saved, meadow: older }).meadow!.flights).toEqual([]);
    const flight = {
      from: { x: 1, y: 9 }, to: { x: 10, y: 2 }, cost: 2, target: "field", t: 0.4,
    };
    const flights = [
      null, { ...flight, t: 1 }, { ...flight, cost: 99 },
      { ...flight, from: { x: -50, y: 0 } }, { ...flight, to: { x: 9.5, y: 7 } },
      { ...flight, target: "mountain", cost: 3 }, flight, flight,
    ];
    const restored = loadWorld(parseWorld({ ...saved, meadow: { ...older, flights } }));
    expect(restored.meadow!.flights).toHaveLength(1);
    stepSplashes(restored, 1, []);
    expect(restored.meadow!.mud).toBe(0);
    expect(restored.plots.size).toBe(3);
  });
});
