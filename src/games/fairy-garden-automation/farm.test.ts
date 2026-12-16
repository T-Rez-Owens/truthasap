import { freshMeadow } from "./meadow";
import { describe, expect, it } from "vitest";
import { townCapacity } from "./abilities";
import { placeBelt } from "./belts";
import { GRASS } from "./cargo";
import { regionIndex } from "./geography";
import { carryByHand } from "./haul";
import { connectGardens } from "./passages";
import { newSave } from "./save";
import { TRAY_MAX } from "./economy";
import { inspectFarm, nextFarmPlot } from "./farm";
import { catchUpWorld, makeMachine, newWorld, NO_BOOSTS, orderMachine, plotAt, setLand, stepWorld, type World } from "./world";

describe("Emerald Valley grazing and freight", () => {
  it("guides the starting garden through pig expansion and the first voyage", () => {
    const meadow = freshMeadow();
    const world = newWorld(meadow);
    expect(inspectFarm(world, 0).advice.tip).toContain("Piglets");
    meadow.peachReady = true;
    expect(inspectFarm(world, 0).advice.tip).toContain("Pine Key");
    meadow.blue = true;
    expect(inspectFarm(world, 0).advice.tip).not.toContain("Pine Key");
  });

  it("counts each original and reclaimed plot once, including fed and unfed growth", () => {
    const world = newWorld();
    expect(inspectFarm(world, TRAY_MAX).counts).toEqual({ wild: 4, tilled: 0, growing: 2, ripe: 0 });
    setLand(world, { x: 17, y: 14, terrain: "field", height: 0 });
    plotAt(world, 17, 14)!.stage = "tilled";
    plotAt(world, 10, 1)!.fed = true;
    expect(inspectFarm(world, TRAY_MAX)).toMatchObject({
      total: 7, counts: { wild: 4, tilled: 1, growing: 2, ripe: 0 }, fed: 1, unfed: 1, nextSeconds: 8,
    });
    stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, 8, TRAY_MAX);
    setLand(world, { x: 17, y: 14, terrain: "grass", height: 0 });
    expect(inspectFarm(world, TRAY_MAX)).toMatchObject({
      total: 6, counts: { wild: 4, tilled: 0, growing: 1, ripe: 1 }, fed: 0, unfed: 1, nextSeconds: 8,
    });
  });

  it("distinguishes an empty field from normal growth and full storage", () => {
    const world = newWorld();
    for (const p of world.plots.values()) p.stage = "growing";
    expect(inspectFarm(world, TRAY_MAX).advice).toMatchObject({ stage: "growing", heading: "Waiting for growth" });
    plotAt(world, 11, 1)!.stage = "ripe";
    expect(inspectFarm(world, 0).advice.stage).toBe("ripe");
    expect(inspectFarm(world, 1).advice.tip).toContain("grass belt");
    world.plots.clear();
    expect(inspectFarm(world, 1)).toMatchObject({ total: 0, nextSeconds: null, advice: { heading: "No field plots" } });
  });

  it("locates only the current island’s plots while keeping pantry freight shared", () => {
    const world = newWorld();
    const save = newSave();
    Object.assign(save.atlas.routes[0]!, { unlocked: true, trips: 1 });
    connectGardens(save.atlas, world);
    plotAt(world, 10, 1)!.stage = "ripe";
    world.piles.push({ x: 10, y: 1, gems: [GRASS, GRASS] });
    world.activeIsland = 0;
    const local = [...world.plots.values()].filter(p => regionIndex(p.x, p.y) === 0);
    expect(inspectFarm(world, 0)).toMatchObject({ total: local.length, piles: 2, collectable: true });
    expect(local).toContain(nextFarmPlot(world, "ripe"));
    world.activeIsland = -1;
    expect(nextFarmPlot(world, "ripe")).toBe(plotAt(world, 10, 1));
  });

  it("counts grass and gems separately and can collect grass with a full tray", () => {
    const world = newWorld();
    world.piles.push({ x: 10, y: 1, gems: [GRASS, 1, GRASS] });
    const truck = makeMachine(world, "truck", 9, 8);
    truck.gems = [GRASS, 3];
    expect(placeBelt(world, "gem", 9, 8)).toBeNull();
    world.belts[0]!.build = 1;
    world.belts[0]!.loads.push({ t: 0, from: { x: 9, y: 8 }, gems: [GRASS, GRASS, GRASS] });
    const before = world.picnic.food;
    expect(inspectFarm(world, 0)).toMatchObject({
      gemCount: 2, collectable: true, freight: {
        piles: { food: 2, gems: 1 }, trucks: { food: 1, gems: 1 }, belts: { food: 3, gems: 0 },
      },
    });
    expect(world.picnic.food).toBe(before);
    expect(carryByHand(world, 0)).toEqual([]);
    expect(world.picnic.food).toBe(before + 3);
    expect(inspectFarm(world, 0)).toMatchObject({ gemCount: 2, collectable: false });
    expect(carryByHand(world, 2)).toEqual([3, 1]);
    expect(inspectFarm(world, 0).advice.heading).not.toBe("Gem tray full");
    stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, 2, 0);
    expect(world.picnic.food).toBe(before + 6);
    expect(inspectFarm(world, 0).inTransit).toBe(0);
  });

  it("prioritizes unattended work, including missing drivers and switched-off machines", () => {
    const world = newWorld();
    const first = plotAt(world, 10, 1)!;
    first.stage = "tilled";
    expect(inspectFarm(world, 10).advice.tip).toContain("Tumble Tiller");
    const tiller = makeMachine(world, "tiller", 10, 2);
    tiller.auto = false;
    expect(inspectFarm(world, 10).advice.tip).toContain("Auto");
    tiller.auto = true;
    expect(inspectFarm(world, 10).advice.tip).toContain("driver");
    tiller.driver = 1;
    expect(inspectFarm(world, 10).advice.stage).toBe("tilled");
    const spreader = makeMachine(world, "spreader", 10, 1);
    expect(orderMachine(world, spreader, first.x, first.y, 10)).toBe(true);
    expect(inspectFarm(world, 10).advice.stage).toBe("wild");
  });

  it("compares waiting work per driver speed without labeling it a machine shortage", () => {
    const world = newWorld();
    const plots = [...world.plots.values()];
    plots.slice(0, 2).forEach(p => p.stage = "tilled");
    const tiller = makeMachine(world, "tiller", 10, 2);
    tiller.driver = 1;
    makeMachine(world, "spreader", 10, 1).driver = 1;
    expect(inspectFarm(world, 10).advice.stage).toBe("wild");
    tiller.driver = 9;
    expect(inspectFarm(world, 10).advice).toMatchObject({ stage: "tilled", heading: "2 tilled plots waiting" });
  });

  it("counts covered plots once, excludes unavailable arms and tracks gems still on belts", () => {
    const world = newWorld();
    for (const p of world.plots.values()) p.stage = "growing";
    plotAt(world, 11, 2)!.stage = "ripe";
    expect(placeBelt(world, "gem", 11, 0)).toBeNull();
    const belt = world.belts[0]!;
    belt.build = 1;
    expect(inspectFarm(world, 10)).toMatchObject({ covered: 4, advice: { heading: "Work assigned" } });
    expect(placeBelt(world, "gem", 11, 1)).toBeNull();
    world.belts[1]!.build = 1;
    expect(inspectFarm(world, 10).covered).toBe(6);
    world.belts[1]!.build = 0.5;
    expect(inspectFarm(world, 10).covered).toBe(4);
    belt.loads.push({ t: 0.2, from: { x: 11, y: 2 }, gems: [1, 1] });
    belt.draining = true;
    expect(inspectFarm(world, 10)).toMatchObject({ covered: 0, inTransit: 2, advice: { stage: "ripe" } });
    plotAt(world, 11, 2)!.stage = "wild";
    expect(inspectFarm(world, 0).advice.heading).toBe("Gem tray full");
  });

  it("cycles through matching plots and skips crops that have changed stage", () => {
    const world = newWorld();
    const a = nextFarmPlot(world, "growing")!;
    const b = nextFarmPlot(world, "growing")!;
    expect(a).not.toBe(b);
    expect(nextFarmPlot(world, "growing")).toBe(a);
    b.stage = "ripe";
    expect(nextFarmPlot(world, "growing")).toBe(a);
    expect(nextFarmPlot(world, "ripe")).toBe(b);
    expect(nextFarmPlot(world, "tilled")).toBeUndefined();
  });

  it("shows a Wild backlog even with blocked harvesters and an active delivery", () => {
    const world = newWorld();
    world.piles.push({ x: 10, y: 1, gems: Array(42).fill(GRASS) });
    for (const plot of world.plots.values()) plot.stage = "wild";
    plotAt(world, 10, 1)!.stage = "ripe";
    for (let i = 0; i < 3; i++) makeMachine(world, "tiller", 9, 8).driver = i === 2 ? 0 : 1;
    const truck = makeMachine(world, "truck", 9, 8);
    truck.driver = 1;
    truck.gems = Array(12).fill(GRASS);
    const report = inspectFarm(world, 0);
    expect(report).toMatchObject({ piles: 42, hauled: 12, staffed: 1, backlog: { stage: "wild" } });
    expect(report.advice.tip).not.toContain("Auto");
    expect(report.advice.tip).toContain("Bigger truck beds");
    expect(report.backlog?.tip).toContain("driver");
    expect(report.backlog?.tip).toContain("Permanent soil");
    world.upgrades.soil = 1;
    world.machines[2]!.driver = 1;
    expect(inspectFarm(world, 26).backlog?.tip).not.toContain("Permanent soil");
    expect(inspectFarm(world, 26).backlog?.tip).toContain("Wide tillers");
  });

  it("counts the complete fleet including gems on a second truck when the tray fills", () => {
    const world = newWorld();
    world.upgrades.workshop = 2;
    const first = makeMachine(world, "truck", 9, 8);
    first.auto = false;
    const second = makeMachine(world, "truck", 10, 1);
    second.driver = 1;
    second.gems = [1, 1, 0];
    expect(inspectFarm(world, 0)).toMatchObject({
      staffed: 1, hauled: 3, advice: { heading: "Gem tray full" },
    });
    first.gems = [1, 1];
    expect(inspectFarm(world, 5)).toMatchObject({ staffed: 1, hauled: 5 });
  });

  it("excludes covered tilled plots only when seeders are wired and applies tiller width", () => {
    const world = newWorld();
    for (const p of world.plots.values()) p.stage = "tilled";
    world.upgrades.width = 2;
    makeMachine(world, "tiller", 10, 1).driver = 1;
    expect(placeBelt(world, "gem", 11, 1)).toBeNull();
    const belt = world.belts[0]!;
    belt.build = 1;
    expect(inspectFarm(world, 10)).toMatchObject({ seederReach: 0, advice: { stage: "tilled" } });
    world.upgrades.seeders = 1;
    const report = inspectFarm(world, 10);
    expect(report).toMatchObject({ seederReach: 6, advice: { heading: "Work assigned" } });
    expect(report.queues.find(q => q.kind === "tiller")?.capacity).toBe(5);
    for (const p of world.plots.values()) p.stage = "growing";
    expect(inspectFarm(world, 10).advice.tip).toContain("Belt seeders");
    belt.draining = true;
    expect(inspectFarm(world, 10).seederReach).toBe(0);
  });

  it("adds workshop spots only to Emerald Valley on top of all area games", () => {
    const world = newWorld();
    const wins = { deepest: 1, defenseWon: true, clawWon: true };
    for (const level of [0, 1, 2]) {
      world.upgrades.workshop = level;
      expect(townCapacity(wins, world, "emerald")).toBe(14 + 3 * level);
      expect(townCapacity(wins, world, "muddy")).toBe(14);
      expect(townCapacity(wins, world, "mountain")).toBe(14);
    }
  });

  it("refreshes arm reach after same-size field edits, rebuilding and draining", () => {
    const world = newWorld();
    world.upgrades.seeders = 1;
    expect(placeBelt(world, "gem", 11, 1)).toBeNull();
    const first = world.belts[0]!;
    first.build = 1;
    expect(inspectFarm(world, 40).seederReach).toBe(6);
    setLand(world, { x: 12, y: 1, terrain: "grass", height: 0 });
    setLand(world, { x: 8, y: 8, terrain: "field", height: 0 });
    expect(inspectFarm(world, 40)).toMatchObject({ total: 6, seederReach: 5 });
    world.belts.pop();
    expect(placeBelt(world, "gem", 8, 8)).toBeNull();
    const second = world.belts[0]!;
    second.build = 1;
    expect(inspectFarm(world, 40).seederReach).toBe(1);
    const newPlot = plotAt(world, 8, 8)!;
    newPlot.stage = "tilled";
    stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, 1, 40);
    expect(newPlot.stage).toBe("growing");
    second.draining = true;
    expect(inspectFarm(world, 40).seederReach).toBe(0);
  });

  it("lets offline processing return newly freed tray space without crediting any delivery twice", () => {
    const setup = (world: World) => {
      expect(placeBelt(world, "gem", 9, 8)).toBeNull();
      const belt = world.belts[0]!;
      belt.build = 1;
      belt.loads.push({ from: { x: 9, y: 8 }, t: 1, gems: [1, 0, 1] });
      return world;
    };
    const crew = { drivers: [], dwarfs: 0 };
    const calls: number[][] = [];
    const world = setup(newWorld());
    const result = catchUpWorld(world, crew, NO_BOOSTS, 4, 0, () => 0, (gems, dt) => {
      expect(dt).toBe(1);
      calls.push(gems);
      return calls.length === 1 ? 1 : 2;
    });
    expect(calls).toEqual([[], [1], [0, 1], []]);
    expect(result.gems).toEqual([]);
    expect(world.belts[0]!.loads).toEqual([]);
    const classic = setup(newWorld());
    expect(catchUpWorld(classic, crew, NO_BOOSTS, 4, 1).gems).toEqual([1]);
    expect(classic.belts[0]!.loads[0]!.gems).toEqual([0, 1]);
  });
});
