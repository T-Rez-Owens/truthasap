import { stepProjects } from "./passages";
import { hopPortal } from "./atlas";
import { ISLES } from "./geography";
import { describe, expect, it } from "vitest";
import { capacity, LAST_ISLAND, openRoute, PORTS, readAtlas, total, tune, upgradeDrive } from "./atlas";
import { MAX_CHUTE } from "./chute";
import { TRAY_MAX } from "./economy";
import { paintExpansion } from "./expansion";
import { advanceMinute, recordPeaches } from "./meadow";
import { exportSave, importSave, loadWorld, newSave, saveWorld } from "./save";
import { ship } from "./shipping";
import { soilCount, soilUnlocked, spreadSoil } from "./soil";
import { handWork, newWorld, plotAt, syncWalkers, terrainAt } from "./world";

describe("From islands to a rainbow garden", () => {
  it("opens the free boat at 100 grass per minute and delivers Blue soil even when the tray stays full", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    save.metal = world.wood = world.plans = 0;
    save.gemsToPlace[0] = TRAY_MAX;
    save.gemsToPlace[1] = 250;
    expect(openRoute(save.atlas, 0, world, save)).toBe(false);
    recordPeaches(world.meadow!, 99);
    expect(openRoute(save.atlas, 0, world, save)).toBe(false);
    Object.assign(plotAt(world, 10, 1)!, { stage: "ripe", fed: false });
    expect(handWork(world, 10, 1, 0).events[0]?.food).toBe(1);
    advanceMinute(world.meadow!, 60);
    syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
    expect(openRoute(save.atlas, 0, world, save)).toBe(true);
    stepProjects(save.atlas, world, 60);
    expect(save.atlas.routes.map(r => r.specialty)).toEqual([4, 3, 2, 5, 6, 5, 6]);
    expect(tune(save.atlas.routes[0]!, 2)).toBe(false);
    expect(tune(save.atlas.routes[0]!, 3)).toBe(false);
    ship(save, world, save, 11.9);
    expect(world.meadow!.blue).toBe(false);
    expect(soilCount(save, 4)).toBe(0);
    expect(ship(save, world, save, 0.1)).toMatchObject({ arrivals: 1, delivered: 0 });
    expect(world.meadow!.blue).toBe(true);
    expect(save.atlas.routes[0]!.hold[4]).toBe(12);
    expect(soilUnlocked(save, 2)).toBe(false);
    expect(soilCount(save, 4)).toBe(3);
    const plot = plotAt(world, 10, 1)!;
    expect(spreadSoil(save, world, [plot], 4)).toBe(1);
    expect(plot.soil).toBe(4);
    save.world = saveWorld(world);
    const next = importSave(exportSave(save))!;
    const resumed = loadWorld(next.world);
    expect(resumed.meadow!.blue).toBe(true);
    expect(soilCount(next, 4)).toBe(2);
    expect(next.circuits.ground).toBe(0);
    next.circuits.rules[4]!.share = 100;
    expect(ship(next, resumed, next, 12).delivered).toBe(24);
    expect(soilCount(next, 4)).toBe(26);
    expect(next.circuits.ground).toBe(24);
  });

  it("retains Lemon grinding, field pigment and automatic land on the original island", () => {
    const save = newSave();
    const world = newWorld();
    save.world = saveWorld(world);
    save.atlas = readAtlas();
    const plot = plotAt(world, 10, 1)!;
    save.gemsToPlace.fill(0);
    save.circuits.rules[2]!.share = 100;
    syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
    expect(openRoute(save.atlas, 0, world, save)).toBe(true);
    stepProjects(save.atlas, world, 60);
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
    expect(ship(save, world, save, 2).built).toBe(0);
    expect(save.circuits.fill.grass).toBe(24);
    syncWalkers(world, [{ id: 2, kind: "piglet", home: "muddy", level: 1 }], () => 0);
    expect(ship(save, world, save, 9).built).toBe(1);
    expect(terrainAt(world, 16, 8)).toBe("dirt");
    expect(save.circuits.fill.grass).toBe(23);
    plot.stage = "ripe";
    plot.fed = true;
    const food = world.picnic.food;
    const harvest = handWork(world, 10, 1, 0);
    expect(harvest.events[0]?.food).toBe(4);
    expect(harvest.events[0]?.gems).toBeUndefined();
    expect(world.picnic.food).toBe(food + 4);
    save.world = saveWorld(world);
    const copy = importSave(exportSave(save))!;
    expect(soilCount(copy, 2)).toBe(11);
    expect(plotAt(loadWorld(copy.world), 10, 1)?.soil).toBe(2);
    expect(loadWorld(copy.world).picnic.food).toBe(food + 4);
    expect(soilUnlocked(copy, 3)).toBe(false);
  });

  it("sustains over 4,000 gems per second without per-gem state, duplicate credit, or lost shipments", () => {
    let save = newSave();
    const world = loadWorld(save.world);
    recordPeaches(world.meadow!, 100);
    save.chuteRank = MAX_CHUTE;
    save.metal = world.wood = world.plans = 5000;
    save.gemsToPlace.fill(0);
    save.gemsToPlace[1] = TRAY_MAX;
    for (const rule of save.circuits.rules) rule.share = 100;
    syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
    world.meadow!.depth = 2;
    world.meadow!.pit.push({ x: 0, y: 10 });
    // Reach the last planet using real trips and the same upgrade gates as the UI.
    for (const i of PORTS.keys()) {
      expect(openRoute(save.atlas, i, world, save)).toBe(true);
      stepProjects(save.atlas, world, 60);
      if (i === LAST_ISLAND) expect(hopPortal(save.atlas)).toBe(true);
      for (let n = 0; n < 100; n++) ship(save, world, save, 1);
      if (i <= LAST_ISLAND) {
        const home = ISLES[i]!;
        expect(handWork(world, home.x + 1, home.y + 1, 2).result).toBe("harvest");
        ship(save, world, save, .1);
        expect(save.atlas.routes[i]!.farmed).toBe(true);
      }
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
    // Twelve minutes covers whole cycles of all seven vehicles. Reload mid-flight.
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
