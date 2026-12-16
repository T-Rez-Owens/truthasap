import { describe, expect, it } from "vitest";
import { loadWorld, newSave, parseSave, parseWorld, saveWorld } from "./save";
import {
  BUILDINGS, NO_BOOSTS, canPrint, designFound, handWork, heightAt, indexOfTile, isMudPit,
  makeMachine, newWorld, plotAt, setLand, stepWorld, syncWalkers, terrainAt, useTool, type WorldEvent,
} from "./world";
import {
  atPit, freshMeadow, growthError, launchMud, metalBoost, mudCost, peachRate, pitSize,
  restoreMudHaul, rollBoost, shore, stepSplashes, tapMud,
} from "./meadow";
import { beside } from "./delivery";
import { growthReserve } from "./geography";
import { paintExpansion, readExpansion, stepExpansion } from "./expansion";
import { readCircuits } from "./circuits";

const crew = { drivers: [], dwarfs: 0 };
const pig = { id: 2, home: "muddy", kind: "piglet", level: 1 } as const;
function farm() {
  const m = freshMeadow(), world = newWorld(m);
  syncWalkers(world, [pig], () => 0.5);
  return { world, m, walker: world.walkers[0]!, events: [] as WorldEvent[] };
}

describe("A new animal garden", () => {
  it("starts small with an empty pit while retaining saved legacy designs", () => {
    const fresh = newSave();
    const world = loadWorld(fresh.world);
    expect(fresh.autoDrop).toBe(false);
    expect(world.plots.size).toBe(6);
    expect(world.picnic.blankets).toEqual([{ x: 7, y: 2 }]);
    expect(world.pieces.tiller).toBe(0);
    expect(world.meadow).toEqual(freshMeadow());
    expect(world.meadow!.dirt).toBe(0);
    expect(terrainAt(world, 10, 2)).toBe("field");
    expect(terrainAt(world, 13, 2)).toBe("water");
    for (const { x, y } of Object.values(BUILDINGS)) expect(terrainAt(world, x, y)).not.toBe("water");
    for (const version of [1, 2]) {
      const original = newWorld();
      original.pieces.tiller = 1;
      const legacy = parseSave(JSON.stringify({ version, world: { ...saveWorld(original), meadow: undefined } }));
      expect(legacy.autoDrop).toBe(true);
      expect(legacy.world.meadow).toBeNull();
      expect(legacy.world.plots).toHaveLength(6);
      expect(legacy.world.pieces.tiller).toBe(version === 1 ? 0 : 1);
    }
  });

  it("converts exactly the dirt supplied, then stops without banking idle time or flinging mud", () => {
    const { world, m, events } = farm();
    expect(tapMud(world, pig.id, events)).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 120, 0);
    expect(m.mud).toBe(0);
    m.dirt = 4;
    stepWorld(world, crew, NO_BOOSTS, 0.2, 0);
    expect(m.mud).toBe(0);
    expect(tapMud(world, pig.id, events)).toBe(true);
    expect(m.mud).toBe(1);
    expect(m.dirt).toBe(3);
    expect(loadWorld(parseWorld(saveWorld(world))).meadow).toEqual(m);
    stepWorld(world, crew, NO_BOOSTS, 120, 0);
    expect(m.dirt).toBe(0);
    expect(m.mud).toBe(4);
    expect(m.flights).toEqual([]);
    expect(m.haul).toBeUndefined();
    expect(world.plots.size).toBe(6);
    expect(world.land.size).toBe(0);
  });

  it("keeps a scoop for working dwarfs until the player pauses mining", () => {
    const { world, m } = farm();
    syncWalkers(world, [pig, { id: 4, kind: "tinker", home: "mountain", level: 1 }], () => .5);
    const miners = { drivers: [], dwarfs: 1 };
    const food = world.picnic.food;
    m.dirt = 3;
    stepWorld(world, miners, NO_BOOSTS, 8, 5);
    expect(m).toMatchObject({ dirt: 1, mud: 2 });
    expect(world.walkers.find(w => w.id === pig.id)!.digging).toBe(false);
    const done = stepWorld(world, miners, NO_BOOSTS, 2, 5);
    expect(done.find(e => e.kind === "metal")).toMatchObject({ metal: 1, gems: [0], helium: 0 });
    expect(m).toMatchObject({ dirt: 0, mud: 2 });
    expect(world.picnic.food).toBe(food - 1);
    m.dirt = 1;
    world.provision.enabled = false;
    stepWorld(world, miners, NO_BOOSTS, .5, 5);
    expect(m.dirt).toBe(1);
    stepWorld(world, miners, NO_BOOSTS, 10, 5);
    expect(m).toMatchObject({ dirt: 0, mud: 3 });
    expect(world.picnic.food).toBe(food - 1);
  });

  it("requires a Muddy animal at the actual pit and rejects distant artificial mud", () => {
    const { world, m, walker, events } = farm();
    m.dirt = 4;
    walker.kind = "bunny";
    expect(tapMud(world, pig.id, events)).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 5, 0);
    walker.kind = "piglet";
    walker.hauling = true;
    expect(tapMud(world, pig.id, events)).toBe(false);
    delete walker.hauling;
    setLand(world, { x: 13, y: 2, terrain: "mud", height: 0 });
    Object.assign(walker, { x: 13, y: 2 });
    expect(tapMud(world, pig.id, events)).toBe(false);
    expect(m.dirt).toBe(4);
    stepWorld(world, crew, NO_BOOSTS, 20, 0);
    expect(atPit(world, walker.x, walker.y)).toBe(true);
    expect(tapMud(world, pig.id, events)).toBe(true);
    expect(m.dirt).toBe(3);
  });

  it("shares dirt with hand tools and excavators without creating machine designs", () => {
    const { world, m } = farm();
    const first = world.spots[0]!;
    for (let i = 0; i < 3; i++) handWork(world, first.x, first.y, 0);
    expect(m.mud).toBe(0);
    m.dirt = 2;
    handWork(world, first.x, first.y, 0);
    expect(m.mud).toBe(1);
    const last = world.spots[0]!;
    const machine = makeMachine(world, "digger", last.x, last.y);
    machine.auto = false;
    useTool(world, machine, 0);
    expect(m.dirt).toBe(0);
    expect(m.mud).toBe(2);
    expect(world.shed.tiller).toBe(0);
    expect(designFound(world, "tiller")).toBe(false);
    m.blue = true;
    expect(canPrint(world, "tiller", 20, 1)).toBe("notFound");
  });

  it("counts grass once regardless of gem tray space, ages samples out and retains the unlock across saves", () => {
    const m = freshMeadow();
    const world = newWorld(m);
    const crop = plotAt(world, 10, 1)!;
    const food = world.picnic.food;
    const pick = (level: number, fed = true) => {
      Object.assign(crop, { stage: "ripe", soil: level, fed });
      return handWork(world, crop.x, crop.y, 0).events[0];
    };
    expect(pick(0, false)).toMatchObject({ kind: "harvest", food: 1 });
    expect(peachRate(m)).toBe(1);
    stepWorld(world, crew, NO_BOOSTS, 30, 0);
    expect(pick(4)).toMatchObject({ kind: "harvest", food: 6 });
    for (let i = 0; i < 46; i++) pick(0);
    expect(peachRate(m)).toBe(99);
    expect(world.picnic.food).toBe(food + 99);
    expect(m.peachReady).toBe(false);
    stepWorld(world, crew, NO_BOOSTS, 30, 0);
    expect(peachRate(m)).toBe(98);
    pick(0);
    expect(m.peachReady).toBe(true);
    m.basket[1] = 6;
    const restored = loadWorld(parseWorld(saveWorld(world)));
    const delivered = stepWorld(restored, crew, NO_BOOSTS, 1, 40);
    expect(delivered.find(e => e.kind === "harvest")?.gems).toEqual([1, 1, 1, 1, 1, 1]);
    expect(restored.picnic.food).toBe(food + 101);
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
    m.dirt = 3;
    syncWalkers(world, [pig, { ...pig, id: 4, level: 5 }], () => 0.5);
    const positions = world.walkers.map(({ x, y }) => [x, y]);
    expect(positions[0]).not.toEqual(positions[1]);
    const events = stepWorld(world, crew, { ...NO_BOOSTS, luckyDigs: true }, 1.2, 0);
    expect(events.filter(e => e.kind === "mud").map(e => e.walker)).toEqual([2, 4, 4]);
    expect(m.mud).toBe(3);
    expect(m.dirt).toBe(0);
  });
});

describe("Local construction", () => {
  it("never takes a field delivery's worker or mud for the mountain", () => {
    const { world, m, events } = farm();
    syncWalkers(world, [pig, { ...pig, id: 3 }], () => 0.5);
    const field = { x: 12, y: 10 };
    const queue = readExpansion(), circuits = readCircuits();
    paintExpansion(queue, world, [field], "field");
    queue.enabled = true;
    m.mud = 4;
    stepExpansion(queue, circuits, world, 0.1);
    expect(queue.job?.mud).toBe(true);
    expect(launchMud(world, "mountain", queue.job!.count)).toBeNull();
    expect(m.mud).toBe(4);
    m.mud++;
    expect(launchMud(world, "mountain", queue.job!.count)).toEqual(BUILDINGS.mine);
    expect(m.haul?.worker).not.toBe(queue.job?.worker);
    expect(m.mud).toBe(2);
    stepSplashes(world, 20, events);
    expect(stepExpansion(queue, circuits, world, 20)).toBe(1);
    expect(terrainAt(world, field.x, field.y)).toBe("field");
    expect(m.depth).toBe(2);
    expect(m.mud).toBe(0);
  });

  it("walks from the shed to the mine and finishes with one short splash even across reloads", () => {
    const { world, m, walker, events } = farm();
    m.mud = 7;
    expect(launchMud(world, "mountain")).toEqual(BUILDINGS.mine);
    expect(launchMud(world, "mountain")).toBeNull();
    expect(m.mud).toBe(4);
    expect(walker.hauling).toBe(true);
    expect(m.haul?.loaded).toBe(false);
    for (let i = 0; i < 60 && !m.haul?.loaded; i++) stepSplashes(world, 0.1, events);
    expect(m.haul?.loaded).toBe(true);
    expect(m.flights).toHaveLength(0);
    expect(m.depth).toBe(1);
    const restored = loadWorld(parseWorld(saveWorld(world)));
    syncWalkers(restored, [pig]);
    restoreMudHaul(restored);
    expect(restored.walkers[0]).toMatchObject({ ...m.haul!.pos, hauling: true });
    for (let i = 0; i < 60 && !restored.meadow!.flights.length; i++) stepSplashes(restored, 0.1, events);
    const flight = restored.meadow!.flights[0]!;
    expect(beside(flight.from, flight.to)).toBe(true);
    expect(flight.to).toEqual(BUILDINGS.mine);
    expect(restored.meadow!.depth).toBe(1);
    const copy = loadWorld(parseWorld(saveWorld(restored)));
    stepSplashes(copy, 1, events);
    expect(events).toEqual([{ kind: "splash", walker: pig.id, ...BUILDINGS.mine }]);
    expect(copy.meadow!.depth).toBe(2);
    expect(mudCost(copy.meadow!, "mountain")).toBe(4);
    expect(copy.meadow!.mud).toBe(4);
    expect(heightAt(copy, 0, 0)).toBeGreaterThan(heightAt(world, 0, 0));
    expect(metalBoost(copy.meadow)).toBeCloseTo(1.1);
    const tile = [...copy.land.values()][0]!;
    expect(tile.terrain).toBe("rock");
    expect(growthReserve(tile.x, tile.y)).toBe(true);
    const final = loadWorld(parseWorld(saveWorld(copy)));
    expect(terrainAt(final, tile.x, tile.y)).toBe("rock");
    stepSplashes(final, 5, events);
    expect(final.meadow!.depth).toBe(2);
    expect(events).toHaveLength(1);
  });

  it("widens Mud Valley one contiguous square and increases processing without multiplying dirt", () => {
    const { world, m, events } = farm();
    m.mud = 2;
    const site = launchMud(world, "pit")!;
    expect(growthReserve(site.x, site.y)).toBe(true);
    expect(pitSize(m)).toBe(1);
    stepSplashes(world, 20, events);
    expect(pitSize(m)).toBe(2);
    expect(rollBoost(m)).toBe(1.25);
    expect(atPit(world, site.x, site.y)).toBe(true);
    expect(isMudPit(world, site.x, site.y)).toBe(true);
    expect(m.mud).toBe(0);
    const restored = loadWorld(parseWorld(saveWorld(world)));
    expect(restored.meadow).toEqual(m);
    syncWalkers(restored, [pig]);
    restored.meadow!.dirt = 1;
    stepWorld(restored, crew, NO_BOOSTS, 1.2, 0);
    expect(restored.meadow).toMatchObject({ mud: 1, dirt: 0 });
  });

  it("avoids planned water and keeps extending both towns beyond the first delivery", () => {
    const { world, m, events } = farm();
    m.mud = 100;
    const busy = { x: 2, y: -1 };
    world.planned.add(indexOfTile(busy.x, busy.y));
    expect(shore(world, busy)).toBe(false);
    for (let i = 0; i < 5; i++) {
      for (const target of ["mountain", "pit"] as const) {
        expect(growthError(world, target)).toBeNull();
        expect(launchMud(world, target)).toBeTruthy();
        stepSplashes(world, 20, events);
      }
    }
    expect(m.depth).toBe(6);
    expect(pitSize(m)).toBe(6);
    expect(world.land.size).toBe(10);
    expect(m.mud).toBe(55);
    expect(terrainAt(world, 2, -1)).toBe("water");
  });

  it("refunds cargo exactly once if the helper disappears or the footprint is blocked", () => {
    const { world, m, events } = farm();
    m.mud = 4;
    const site = launchMud(world, "pit")!;
    setLand(world, { ...site, terrain: "grass", height: 0 });
    stepSplashes(world, 20, events);
    expect(events).toHaveLength(0);
    expect(m.mud).toBe(4);
    expect(terrainAt(world, site.x, site.y)).toBe("grass");
    expect(launchMud(world, "mountain")).toEqual(BUILDINGS.mine);
    syncWalkers(world, []);
    stepSplashes(world, 20, events);
    expect(m.mud).toBe(4);
    expect(m.haul).toBeUndefined();
    expect(m.depth).toBe(1);
    expect(growthError(world, "mountain")).toMatch(/friend/);
    expect(launchMud(world, "mountain")).toBeNull();
  });

  it("refunds old long throws and rejects duplicates or malformed orders instead of making land", () => {
    const saved = saveWorld(newWorld(freshMeadow()));
    const flight = { from: { x: 1, y: 9 }, to: { x: 10, y: 2 }, cost: 2, target: "field", t: 0.4 };
    const flights = [
      null, { ...flight, t: 1 }, { ...flight, cost: 99, to: { x: 10, y: 3 } },
      { ...flight, from: { x: -500, y: 0 } }, { ...flight, to: { x: 9.5, y: 7 } },
      { ...flight, target: "mountain", cost: 3, to: BUILDINGS.mine }, flight, flight,
    ];
    const restored = loadWorld(parseWorld({ ...saved, meadow: { ...saved.meadow, pit: undefined, dirt: -2, flights } }));
    expect(restored.meadow!.flights).toEqual([]);
    stepSplashes(restored, 20, []);
    expect(restored.meadow).toMatchObject({ mud: 5, depth: 1, dirt: 0 });
    expect(restored.plots.size).toBe(6);
  });
});
