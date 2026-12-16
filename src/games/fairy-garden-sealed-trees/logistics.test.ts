import { describe, expect, it } from "vitest";
import { construct, buildStatus, quote, workshopLevels } from "./construction";
import { carryByHand, looseGems, readPiles, stackHarvest, truckStep } from "./haul";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { BUILDINGS, designFound, handWork, makeMachine, newWorld, NO_BOOSTS, plotAt, stepWorld, syncWalkers, useTool, type WorldEvent } from "./world";
import { GRASS } from "./cargo";
import { placeBelt, type Belt } from "./belts";
import { buildRoad } from "./roads";

const crop: WorldEvent = { kind: "harvest", machine: 3, x: 11, y: 2, gems: [1, 0, 1] };

describe("Dumpling Truck", () => {
  it("finishes a legacy blueprint delivery before returning to gem pickups", () => {
    const old = newWorld();
    old.pieces.tiller = 2;
    makeMachine(old, "truck", 9, 8).cargo.tiller = 1;
    expect(stackHarvest(old, crop)).toBe(true);
    const world = loadWorld(parseWorld(saveWorld(old)));
    expect(designFound(world, "tiller")).toBe(false);
    const events: WorldEvent[] = [];
    for (let i = 0; i < 400; i++) {
      events.push(...stepWorld(world, { drivers: [1], dwarfs: 0 }, NO_BOOSTS, .1, 40, () => .5));
    }
    expect(events.filter(e => e.kind === "found").map(e => e.design)).toEqual(["tiller"]);
    expect(designFound(world, "tiller")).toBe(true);
    expect(events.findIndex(e => e.kind === "found")).toBeLessThan(events.findIndex(e => e.kind === "pile"));
    expect(events.flatMap(e => e.gems ?? [])).toEqual(crop.gems);
    expect(world.machines[0]!.cargo.tiller).toBe(0);
  });

  it("takes grass by truck to a wired inserter, then into the pantry exactly once after a save", () => {
    let world = newWorld();
    for (const plot of world.plots.values()) plot.stage = "wild";
    const plot = plotAt(world, 11, 1)!;
    plot.stage = "ripe";
    plot.fed = true;
    expect(buildRoad(world, 8, 2)).toBeNull();
    expect(placeBelt(world, "gem", 8, 3)).toBeNull();
    world.belts[0]!.build = 1;
    makeMachine(world, "harvester", plot.x, plot.y);
    makeMachine(world, "truck", 9, 8);
    const crew = { drivers: [2, 1], dwarfs: 0 };
    const seen = new Set<string>();
    const pantry = world.picnic.food;
    let delivered = 0;
    for (let i = 0; i < 400; i++) {
      const events = stepWorld(world, crew, NO_BOOSTS, 0.1, 0);
      expect(events.flatMap(e => e.gems ?? [])).toEqual([]);
      for (const e of events) delivered += e.food ?? 0;
      const field = looseGems(world);
      const aboard = world.machines[1]!.gems.length;
      const belt = world.belts[0]!.loads.flatMap(l => l.gems ?? []).length;
      if (field) seen.add("pile");
      if (aboard) seen.add("truck");
      if (belt && !seen.has("belt")) {
        seen.add("belt");
        expect(world.belts[0]!.loads[0]!.gems).toEqual([GRASS, GRASS, GRASS]);
        world = loadWorld(parseWorld(saveWorld(world)));
      }
      if (seen.size) expect(field + aboard + belt + world.picnic.food - pantry).toBe(3);
    }
    expect([...seen]).toEqual(["pile", "truck", "belt"]);
    expect(delivered).toBe(3);
    expect(world.picnic.food).toBe(pantry + 3);
  });

  it("collects grass by hand from a pile or a ripe field without needing tray space", () => {
    const world = newWorld();
    const pantry = world.picnic.food;
    expect(stackHarvest(world, { ...crop, machine: undefined })).toBe(false);
    const harvester = makeMachine(world, "harvester", crop.x, crop.y);
    const plot = plotAt(world, crop.x, crop.y)!;
    plot.stage = "ripe";
    expect(useTool(world, harvester, 0)[0]?.kind).toBe("pile");
    expect(carryByHand(world, 0, { x: 10, y: 1 })).toEqual([]);
    expect(world.picnic.food).toBe(pantry);
    expect(carryByHand(world, 0, plot)).toEqual([]);
    expect(world.picnic.food).toBe(pantry + 2);
    expect(looseGems(world)).toBe(0);
    const direct = plotAt(world, 10, 1)!;
    direct.stage = "ripe";
    expect(handWork(world, 10, 1, 0).events).toMatchObject([{ kind: "harvest", food: 1 }]);
    expect(world.picnic.food).toBe(pantry + 3);
  });

  it("keeps a whole double harvest near capacity and lets a new arm pick up the pile", () => {
    const world = newWorld();
    world.piles.push({ x: 10, y: 1, gems: Array(39).fill(0) });
    const harvester = makeMachine(world, "harvester", crop.x, crop.y);
    const plot = plotAt(world, crop.x, crop.y)!;
    plot.stage = "ripe";
    plot.fed = true;
    useTool(world, harvester, 1, { ...NO_BOOSTS, twinGems: true }, () => 0);
    const loaded = loadWorld(parseWorld(saveWorld(world)));
    expect(looseGems(loaded)).toBe(45);
    loaded.belts.push({ x: 10, y: 1, path: [{ x: 10, y: 1 }, BUILDINGS.pit], kind: "gem", build: 1,
      cooldown: 0, draining: false, loads: [] });
    stepWorld(loaded, { drivers: [], dwarfs: 0 }, NO_BOOSTS, 0.1, 40);
    expect(looseGems(loaded)).toBe(39);
    expect(loaded.belts[0]?.loads[0]?.gems).toHaveLength(6);
  });

  it("moves actual gems to the pool, holds a full tray and delivers once across reload", () => {
    const world = newWorld();
    const truck = makeMachine(world, "truck", 9, 8);
    truck.driver = 1;
    const events: WorldEvent[] = [];
    expect(stackHarvest(world, crop)).toBe(true);
    for (let i = 0; !truck.gems.length && i < 500; i++) truckStep(world, truck, 0.1, 40, events);
    expect(truck.gems).toEqual([1, 0, 1]);
    expect(world.piles).toEqual([]);
    expect(events.flatMap(e => e.gems ?? [])).toEqual([]);
    const restored = loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
    const loaded = restored.machines[0]!;
    loaded.driver = 1;
    for (let i = 0; i < 500; i++) truckStep(restored, loaded, 0.1, 0, events);
    expect(Math.abs(loaded.x - BUILDINGS.pit.x) + Math.abs(loaded.y - BUILDINGS.pit.y)).toBeCloseTo(1);
    expect(loaded.gems).toEqual([1, 0, 1]);
    truckStep(restored, loaded, 0.1, 1, events);
    expect(loaded.gems).toEqual([0, 1]);
    truckStep(restored, loaded, 0.1, 40, events);
    truckStep(restored, loaded, 0.1, 40, events);
    expect(loaded.gems).toEqual([]);
    expect(events.flatMap(e => e.gems ?? [])).toEqual([1, 0, 1]);
  });

  it("collects neighboring piles in two loads while accounting for every gem", () => {
    const world = newWorld();
    const truck = makeMachine(world, "truck", 9, 8);
    truck.driver = 1;
    const events: WorldEvent[] = [];
    for (const { x, y } of world.plots.values()) expect(stackHarvest(world, { ...crop, x, y })).toBe(true);
    const count = looseGems(world);
    expect(count).toBe(18);
    let delivered = 0;
    for (let i = 0; i < 2000 && delivered < count; i++) {
      truckStep(world, truck, 0.05, 40 - delivered, events);
      delivered = events.flatMap(e => e.gems ?? []).length;
      expect(looseGems(world) + truck.gems.length + delivered).toBe(count);
    }
    expect(delivered).toBe(count);
    expect(events.filter(e => e.gems).map(e => e.gems?.length)).toEqual([12, 6]);
  });

  it("lets a human driver collect at a plot and unload next to the pool", () => {
    const world = newWorld();
    const truck = makeMachine(world, "truck", crop.x, crop.y);
    truck.auto = false;
    expect(stackHarvest(world, crop)).toBe(true);
    expect(useTool(world, truck, 40)[0]?.kind).toBe("pile");
    truck.x = BUILDINGS.pit.x;
    truck.y = BUILDINGS.pit.y - 1;
    expect(useTool(world, truck, 0)).toEqual([]);
    expect(useTool(world, truck, 40)[0]?.gems).toEqual(crop.gems);
    expect(truck.gems).toEqual([]);
  });

  it("rescues stranded cargo by hand within tray space", () => {
    const world = newWorld();
    const truck = makeMachine(world, "truck", 9, 8);
    truck.gems = [1];
    world.piles = readPiles(world, [crop, { ...crop, x: -1 }]);
    expect(carryByHand(world, 0)).toEqual([]);
    expect(carryByHand(world, 2)).toEqual([1, 1]);
    expect(looseGems(world)).toBe(2);
    expect(carryByHand(world, 40)).toEqual([0, 1]);
    expect(carryByHand(world, 40)).toEqual([]);
  });
});

describe("Dwarf construction", () => {
  it("reserves a real dwarf through wiring and restores the workshop on completion", () => {
    const world = newWorld();
    world.plans = 4;
    expect(quote(world, 6)).toMatchObject({ plans: 4, metal: 2 });
    const site: Belt = { x: 9, y: 8, kind: "gem", path: [{ x: 9, y: 8 }, BUILDINGS.pit],
      loads: [], cooldown: 0, draining: false, build: 0 };
    world.belts.push(site);
    const events: WorldEvent[] = [];
    construct(world, 2, 1, 20, events);
    expect(site.build).toBe(0);
    syncWalkers(world, [{ id: 4, home: "mountain", level: 2 }], () => 0);
    const worker = world.walkers[0]!;
    worker.x = 9;
    worker.y = 7;
    expect(construct(world, 2, 1, 0.05, events)).toBe(0);
    expect(worker.site).toBe(site);
    const phases = new Set<string>();
    for (let i = 0; i < 200; i++) {
      phases.add(buildStatus(world, site).split(" · ")[0]!);
      construct(world, 2, 1, 0.1, events);
    }
    expect(phases).toContain("Building");
    expect(phases).toContain("Wiring");
    expect(site.build).toBe(1);
    expect(events.filter(e => e.kind === "wired")).toHaveLength(1);
    expect(workshopLevels(world, 2)).toBe(2);
  });
});
