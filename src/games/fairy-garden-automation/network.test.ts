import { describe, expect, it } from "vitest";
import { capacity, openRoute, PORTS, total, upgradeDrive } from "./atlas";
import { MAX_CHUTE } from "./chute";
import { TRAY_MAX } from "./economy";
import { paintExpansion } from "./expansion";
import { exportSave, importSave, loadWorld, newSave, saveWorld } from "./save";
import { ship } from "./shipping";
import { soilCount, soilUnlocked, spreadSoil } from "./soil";
import { handWork, plotAt, terrainAt } from "./world";

describe("From islands to a rainbow garden", () => {
  it("the first ship unlocks Lemon grinding, field pigment, and automatic land on the planned coast", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    const plot = plotAt(world, 10, 1)!;
    save.gemsToPlace.fill(0);
    save.circuits.rules[2]!.share = 100;
    expect(openRoute(save.atlas, 0, world, save)).toBe(true);
    expect(ship(save, world, save, 11.9).delivered).toBe(0);
    expect(soilUnlocked(save, 2)).toBe(false);
    expect(spreadSoil(save, world, [plot], 2)).toBe(0);
    expect(ship(save, world, save, 0.1).delivered).toBe(12);
    expect(soilUnlocked(save, 2)).toBe(true);
    expect(soilCount(save, 2)).toBe(12);
    expect(save.circuits.fill.grass).toBe(24);
    expect(spreadSoil(save, world, [plot, plot], 2)).toBe(1);
    expect(soilCount(save, 2)).toBe(11);
    paintExpansion(save.expansion, world, [{x:16, y:8}], "grass");
    save.expansion.enabled = true;
    expect(ship(save, world, save, 2).built).toBe(1);
    expect(terrainAt(world, 16, 8)).toBe("grass");
    expect(save.circuits.fill.grass).toBe(23);
    plot.stage = "ripe";
    plot.fed = true;
    expect(handWork(world, 10, 1, 40).events[0]?.gems).toEqual([2, 2]);
    save.world = saveWorld(world);
    const copy = importSave(exportSave(save))!;
    expect(soilCount(copy, 2)).toBe(11);
    expect(plotAt(loadWorld(copy.world), 10, 1)?.soil).toBe(2);
    expect(soilUnlocked(copy, 3)).toBe(false);
  });

  it("sustains over 4,000 gems per second without per-gem state, duplicate credit, or lost shipments", () => {
    let save = newSave();
    const world = loadWorld(save.world);
    save.chuteRank = MAX_CHUTE;
    save.metal = world.wood = world.plans = 5000;
    save.gemsToPlace.fill(0);
    save.gemsToPlace[1] = TRAY_MAX;
    for (const rule of save.circuits.rules) rule.share = 100;
    // Reach the last planet using real trips and the same upgrade gates as the UI.
    for (const i of PORTS.keys()) {
      expect(openRoute(save.atlas, i, world, save)).toBe(true);
      for (let n = 0; n < 100; n++) ship(save, world, save, 1);
    }
    for (const i of PORTS.keys()) {
      for (let j = 0; j < 3; j++) expect(upgradeDrive(save.atlas, i, world, save)).toBe(true);
    }
    for (const rule of save.circuits.rules) rule.share = 25;
    for (let t = 0; t < 60; t++) ship(save, world, save, 1);
    const expected = save.atlas.routes.reduce((sum, route, i) =>
      sum + capacity(route, PORTS[i]!) / (2 * PORTS[i]!.seconds), 0);
    const before = save.atlas.condensed + save.circuits.ground;
    let shipped = 0;
    // Twelve minutes covers whole cycles of all five vehicles. Reload mid-flight.
    const start = performance.now();
    for (let t = 0; t < 720 * 60; t++) {
      shipped += ship(save, world, save, 1 / 60).delivered;
      if (t === 17201) {
        save.world = saveWorld(world);
        save = importSave(exportSave(save))!;
      }
    }
    console.log("12 minute simulation (ms)", Math.round(performance.now() - start), "deliveries", shipped,
      "gems/s", shipped / 720, "atlas bytes", JSON.stringify(save.atlas).length);
    expect(shipped).toBe(expected * 720);
    expect(shipped / 720).toBeGreaterThan(4000);
    expect(save.atlas.condensed + save.circuits.ground - before).toBe(shipped);
    expect(total(save.gemsToPlace)).toBe(TRAY_MAX);
    expect(save.atlas.routes.every(route => route.stock.length === 7 && route.hold.length === 7)).toBe(true);
    expect(JSON.stringify(save.atlas).length).toBeLessThan(4096);
  });
});
