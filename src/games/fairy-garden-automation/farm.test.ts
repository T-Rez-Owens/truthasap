import { describe, expect, it } from "vitest";
import { placeBelt } from "./belts";
import { TRAY_MAX } from "./economy";
import { inspectFarm, nextFarmPlot } from "./farm";
import { makeMachine, newWorld, NO_BOOSTS, orderMachine, plotAt, setLand, stepWorld } from "./world";

describe("Gem farm", () => {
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
    expect(inspectFarm(world, 0).advice.heading).toBe("Gem tray full");
    expect(inspectFarm(world, 1).advice.tip).toContain("Gem Gobbler");
    world.plots.clear();
    expect(inspectFarm(world, 1)).toMatchObject({ total: 0, nextSeconds: null, advice: { heading: "No field plots" } });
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
});
