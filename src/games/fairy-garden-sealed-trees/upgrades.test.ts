import { freshMeadow } from "./meadow";
import { GRASS } from "./cargo";
import { describe, expect, it } from "vitest";
import { advanceBelts, availableArm, loadBelt, placeBelt } from "./belts";
import { inspectFarm } from "./farm";
import { looseGems } from "./haul";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { UPGRADE_KEYS, beltSpeed, buyUpgrade, canUpgrade, sunrootFireRate, tillWidth, truckCapacity, upgradeOffer, workshopSeats } from "./upgrades";
import {
  DESIGNS, NO_BOOSTS, canPrint, handWork, makeMachine, maxCopies, newWorld, plotAt,
  setLand, startPrint, stepWorld, useTool, type World, type WorldEvent,
} from "./world";

const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
const tick = (world: World, dt: number, drivers: number[] = [], room = 40) =>
  stepWorld(world, { drivers, dwarfs: 0 }, NO_BOOSTS, dt, room, () => 0.5);

describe("Farm upgrades", () => {
  it("rewards defending with Sunroot but keeps automation locked until Blue arrives", () => {
    const meadow = freshMeadow();
    const world = newWorld(meadow);
    world.plans = world.wood = 100;
    const wallet = { metal: 100, siegeHeat: 1 };
    expect(buyUpgrade(world, wallet, "sunroot")).toBe(true);
    const available = { ...wallet };
    for (const key of UPGRADE_KEYS.filter(k => k !== "sunroot")) {
      expect(canUpgrade(world, wallet, key)).toBe(false);
      expect(buyUpgrade(world, wallet, key)).toBe(false);
    }
    expect(wallet).toEqual(available);
    meadow.blue = true;
    expect(buyUpgrade(world, wallet, "width")).toBe(true);
  });

  it("pays each advertised cost exactly once and refuses unaffordable and maxed purchases", () => {
    const world = newWorld();
    const wallet = { metal: 0, siegeHeat: 5 };
    for (const key of UPGRADE_KEYS) {
      const { max } = upgradeOffer(world, key);
      for (let level = 0; level < max; level++) {
        const { cost, next } = upgradeOffer(world, key);
        const { metal, wood, plans } = cost!;
        Object.assign(world, { wood, plans });
        wallet.metal = metal - 1;
        expect(canUpgrade(world, wallet, key)).toBe(false);
        expect(buyUpgrade(world, wallet, key)).toBe(false);
        expect([world.wood, world.plans, world.upgrades[key]]).toEqual([wood, plans, level]);
        wallet.metal++;
        world.wood--;
        expect(buyUpgrade(world, wallet, key)).toBe(false);
        world.wood++;
        world.plans--;
        expect(buyUpgrade(world, wallet, key)).toBe(false);
        world.plans++;
        expect(canUpgrade(world, wallet, key)).toBe(true);
        expect(buyUpgrade(world, wallet, key)).toBe(true);
        expect([world.wood, world.plans, wallet.metal]).toEqual([0, 0, 0]);
        expect(upgradeOffer(world, key)).toMatchObject({ effect: next, level: level + 1 });
      }
      expect(upgradeOffer(world, key)).toMatchObject({ next: null, cost: null });
      expect(buyUpgrade(world, wallet, key)).toBe(false);
    }
    expect(reload(world).upgrades).toEqual(world.upgrades);
  });

  it("defaults old saves to original behavior and sanitizes imported levels", () => {
    const world = loadWorld(parseWorld({}));
    expect([tillWidth(world), truckCapacity(world), beltSpeed(world), workshopSeats(world)]).toEqual([1, 12, 3, 0]);
    expect(parseWorld({ upgrades: { soil: "yes", width: 99, seeders: -1, workshop: 1.1, beds: true, belts: null } }).upgrades)
      .toEqual({ width: 2, soil: 0, seeders: 0, workshop: 0, beds: 0, belts: 0, sunroot: 0 });
    expect(parseWorld({ upgrades: { sunroot: 99 } }).upgrades.sunroot).toBe(3);
  });

  it("requires siege clears before spending materials on each Sunroot rank", () => {
    const world = newWorld();
    const wallet = { metal: 26, siegeHeat: 0 };
    world.wood = 18;
    world.plans = 6;
    expect(buyUpgrade(world, { metal: 26 }, "sunroot")).toBe(false);
    for (const heat of [1, 3, 5]) {
      const { requiredHeat } = upgradeOffer(world, "sunroot");
      expect(requiredHeat).toBe(heat);
      wallet.siegeHeat = heat - 1;
      expect(canUpgrade(world, wallet, "sunroot")).toBe(false);
      expect(buyUpgrade(world, wallet, "sunroot")).toBe(false);
      wallet.siegeHeat = heat;
      expect(buyUpgrade(world, wallet, "sunroot")).toBe(true);
      expect(wallet.siegeHeat).toBe(heat);
      expect(reload(world).upgrades.sunroot).toBe(world.upgrades.sunroot);
    }
    expect([wallet.metal, world.wood, world.plans, world.upgrades.sunroot]).toEqual([0, 0, 0, 3]);
  });

  it("keeps crop timers and growth in sync as Sunroot stacks with feeding", () => {
    for (const rank of [0, 1, 2, 3]) {
      const world = newWorld();
      world.upgrades.sunroot = rank;
      expect(sunrootFireRate(rank)).toBeCloseTo(1 + 0.1 * rank);
      const [fed, plain] = [...world.plots.values()].filter(p => p.stage === "growing");
      fed!.fed = true;
      const remaining = 0.4 * 40 / (1 + 0.25 * rank);
      expect(inspectFarm(world, 40).nextSeconds).toBe(Math.ceil(remaining / 2));
      tick(world, remaining / 2);
      expect(fed!.stage).toBe("ripe");
      expect(plain!.grow).toBeCloseTo(0.8);
      expect(inspectFarm(world, 40).nextSeconds).toBe(Math.ceil(remaining / 2));
      tick(world, remaining / 2);
      expect(plain!.stage).toBe("ripe");
      expect(inspectFarm(world, 40).nextSeconds).toBeNull();
    }
  });

  it("works one, three or five consecutive plots from a field edge without crossing a gap", () => {
    for (const width of [0, 1, 2]) {
      const world = newWorld();
      world.upgrades.width = width;
      for (let x = 8; x <= 14; x++) setLand(world, { x, y: 8, terrain: "field", height: 0 });
      const tiller = makeMachine(world, "tiller", 8, 8);
      expect(useTool(world, tiller, 0).map(e => e.x)).toEqual([8, 9, 10, 11, 12].slice(0, width * 2 + 1));
      setLand(world, { x: 13, y: 8, terrain: "grass", height: 0 });
      tiller.x = 14;
      expect(useTool(world, tiller, 0).map(e => e.x)).toEqual([14]);
    }
  });

  it("tills vertically on Auto, leaves growing crops alone and keeps hand work single-tile", () => {
    const world = newWorld();
    world.upgrades.width = 2;
    for (let y = 5; y <= 11; y++) setLand(world, { x: 13, y, terrain: "field", height: 0 });
    plotAt(world, 13, 10)!.stage = "growing";
    makeMachine(world, "tiller", 13, 7);
    tick(world, 0.1, [1]);
    expect(tick(world, 3, [1]).filter(e => e.kind === "till").map(e => e.y).sort()).toEqual([5, 6, 7, 8, 9]);
    expect(plotAt(world, 13, 10)?.stage).toBe("growing");
    expect(plotAt(world, 13, 11)?.stage).toBe("wild");
    expect(handWork(world, 10, 2, 40).events).toHaveLength(1);
  });

  it("retains soil after hand and machine harvests and keeps existing wild plots wild", () => {
    const world = newWorld();
    world.upgrades.soil = 1;
    plotAt(world, 10, 1)!.stage = plotAt(world, 11, 1)!.stage = "ripe";
    expect(handWork(world, 10, 1, 40).result).toBe("harvest");
    useTool(world, makeMachine(world, "harvester", 11, 1), 0);
    const saved = reload(world);
    expect([10, 11, 12].map(x => plotAt(saved, x, 1)?.stage)).toEqual(["tilled", "tilled", "wild"]);
  });

  it("replants and feeds after each automated harvest, once wired and even without spreaders", () => {
    const world = newWorld();
    world.upgrades.soil = world.upgrades.seeders = 1;
    for (const plot of world.plots.values()) plot.stage = "wild";
    const target = plotAt(world, 10, 1)!;
    target.stage = "tilled";
    plotAt(world, 12, 2)!.stage = "tilled";
    expect(placeBelt(world, "gem", 10, 1)).toBeNull();
    tick(world, 1);
    expect(target.stage).toBe("tilled");
    world.belts[0]!.build = 1;
    expect(tick(world, 0.1, [], 0).map(e => e.kind)).toContain("plant");
    expect(target).toMatchObject({ stage: "growing", fed: true });
    expect(plotAt(world, 12, 2)?.stage).toBe("tilled");
    tick(world, 20);
    expect(target).toMatchObject({ stage: "tilled", fed: false });
    expect(world.belts[0]?.loads[0]?.gems).toEqual([GRASS, GRASS]);
    const pantry = world.picnic.food;
    const restored = reload(world);
    const deliveries = tick(restored, 8, [], 0);
    expect(deliveries.flatMap(e => e.gems ?? [])).toEqual([]);
    expect(deliveries.filter(e => e.food)).toMatchObject([{ kind: "harvest", food: 2 }]);
    expect(restored.picnic.food).toBe(pantry + 2);
    expect(plotAt(restored, 10, 1)).toMatchObject({ stage: "growing", fed: true });
  });

  it("feeds an unfed crop once despite overlapping seeders and reserves spreaders for distant fields", () => {
    const world = newWorld();
    world.upgrades.seeders = 1;
    for (const x of [10, 11]) {
      expect(placeBelt(world, "gem", x, 1)).toBeNull();
      world.belts.at(-1)!.build = 1;
    }
    plotAt(world, 11, 1)!.stage = "wild";
    setLand(world, { x: 8, y: 8, terrain: "field", height: 0 });
    plotAt(world, 8, 8)!.stage = "tilled";
    const spreader = makeMachine(world, "spreader", 10, 1);
    expect(tick(world, 0.1, [1]).filter(e => e.kind === "feed")).toHaveLength(1);
    expect(spreader.job).toMatchObject({ kind: "plant", tx: 8, ty: 8 });
  });

  it("accelerates arm cycles and real loads together without premature delivery", () => {
    for (const belts of [0, 1, 2]) {
      const world = newWorld();
      world.upgrades.belts = belts;
      expect(placeBelt(world, "gem", 11, 1)).toBeNull();
      const belt = world.belts[0]!;
      belt.build = 1;
      const events: WorldEvent[] = [];
      loadBelt(belt, belt, { gems: [1] }, events);
      advanceBelts(world, 0.5, 40, events);
      expect(belt.loads[0]!.t * (belt.path.length - 1)).toBeCloseTo(0.5 * (belts + 1) * 3);
      expect(availableArm(belt)).toBe(belts === 2);
      expect(events.flatMap(e => e.gems ?? [])).toEqual([]);
    }
  });
});

describe("Workshop fleet", () => {
  it("raises the printer limit per eligible design and saves a full fleet and all expanded cargo", () => {
    const world = newWorld();
    world.upgrades.workshop = world.upgrades.beds = 2;
    for (const design of DESIGNS) {
      const { kind } = design;
      const limit = !design.vehicle ? 5 : kind === "truck" ? 3 : 1;
      expect(maxCopies(kind, world)).toBe(limit);
      world.pieces[kind] = design.pieces;
      for (let n = 0; n < limit; n++) {
        expect(canPrint(world, kind, 100, 1)).toBe("ok");
        const machine = makeMachine(world, kind, 9, 8);
        if (kind === "truck") machine.gems = Array(36).fill(1);
      }
      expect(startPrint(world, kind, 100, 1)).toBeNull();
    }
    const restored = reload(world);
    expect(restored.machines).toHaveLength(22);
    expect(restored.machines.flatMap(m => m.gems)).toHaveLength(108);
    const drivers = Array(14 + workshopSeats(restored)).fill(1);
    stepWorld(restored, { drivers, excavators: [1, 1], dwarfs: 0 }, NO_BOOSTS, 0.1, 0);
    expect(restored.machines.every(m => m.driver === 1)).toBe(true);
  });

  it("clears a 99-wild, 189-plot queue with the same two drivers and keeps the fields cultivated", () => {
    const world = newWorld();
    for (let y = 1; y <= 9; y++) {
      for (let x = 10; x <= 31 && world.plots.size < 189; x++) {
        if ((x === 10 && y === 5) || (x === 14 && y === 7)) continue;
        setLand(world, { x, y, terrain: "field", height: 0 });
      }
    }
    [...world.plots.values()].forEach((plot, i) => {
      plot.stage = i < 99 ? "wild" : i < 114 ? "tilled" : i < 179 ? "growing" : "ripe";
      plot.fed = i >= 114;
      plot.grow = plot.fed ? (i % 10) / 10 : 0;
    });
    for (const y of [2, 6]) {
      for (const x of [12, 16, 20, 24, 28]) expect(placeBelt(world, "gem", x, y)).toBeNull();
    }
    expect(placeBelt(world, "gem", 22, 4)).toBeNull();
    world.belts.forEach((arm, i) => {
      arm.build = 1;
      loadBelt(arm, arm, { gems: Array(i < 6 ? 4 : 3).fill(1) }, []);
    });
    for (const x of [18, 24]) world.piles.push({ x, y: 9, gems: Array(21).fill(1) });
    for (const kind of ["tiller", "spreader", "harvester"] as const) {
      for (let i = 0; i < 3; i++) makeMachine(world, kind, 9, 8).auto = kind !== "tiller" || i < 2;
    }
    makeMachine(world, "truck", 9, 8).gems = Array(12).fill(1);
    expect(inspectFarm(world, 26)).toMatchObject({
      counts: { wild: 99, tilled: 15, growing: 65, ripe: 10 }, fed: 65, covered: 117, inTransit: 39,
    });
    const run = (upgraded: boolean) => {
      const farm = reload(world);
      if (upgraded) Object.assign(farm.upgrades, { width: 2, soil: 1, seeders: 1, beds: 2, belts: 2 });
      const drivers = Array(9).fill(5);
      const pantry = farm.picnic.food;
      let legacyGems = 0;
      for (let i = 0; i < 240; i++) {
        for (const event of tick(farm, 0.25, drivers, 26)) legacyGems += event.gems?.length ?? 0;
      }
      // Both runs must preserve the 39 belt, 42 pile and 12 truck gems.
      expect(legacyGems).toBe(39 + 42 + 12);
      return { wild: inspectFarm(farm, 26).counts.wild, delivered: farm.picnic.food - pantry };
    };
    const before = run(false);
    const after = run(true);
    expect(before.wild).toBeGreaterThan(50);
    expect(after.wild).toBe(0);
    expect(after.delivered).toBeGreaterThan(before.delivered);
  });

  it("sends two trucks to separate piles and unloads exactly once across reload and tray pressure", () => {
    let world = newWorld();
    world.upgrades.workshop = world.upgrades.beds = 1;
    for (const x of [10, 12]) {
      makeMachine(world, "truck", 9, 8);
      world.piles.push({ x, y: 1, gems: Array(20).fill(x === 10 ? 0 : 1) });
    }
    tick(world, 0.1, [1, 1]);
    expect(new Set(world.machines.map(m => m.path.at(-1)?.x)).size).toBe(2);
    const credited: number[] = [];
    let saved = false;
    for (let i = 0; i < 500 && credited.length < 40; i++) {
      const events = tick(world, 0.1, [1, 1], saved ? 1 : 0);
      credited.push(...events.flatMap(e => e.gems ?? []));
      if (!saved && world.machines.every(m => m.gems.length === 20)) {
        world = reload(world);
        saved = true;
      }
      expect(credited.length + looseGems(world) + world.machines.flatMap(m => m.gems).length).toBe(40);
    }
    expect(saved).toBe(true);
    expect(credited.filter(g => g === 0)).toHaveLength(20);
    expect(credited.filter(g => g === 1)).toHaveLength(20);
  });

  it("dispatches just one truck for the shed while a second hauls gems and the unstaffed truck waits", () => {
    const world = newWorld();
    world.upgrades.workshop = 2;
    world.shed.tiller = 2;
    world.piles.push({ x: 11, y: 1, gems: [1, 1] });
    for (let i = 0; i < 3; i++) makeMachine(world, "truck", 9, 8);
    tick(world, 0.1, [1, 1]);
    expect(world.machines.map(m => m.job?.kind)).toEqual(["load", undefined, undefined]);
    expect(world.machines[1]!.path.at(-1)).toEqual({ x: 11, y: 1 });
    expect(world.machines[2]!.path).toHaveLength(0);
    expect(world.machines[2]!.driver).toBe(0);
  });
});
