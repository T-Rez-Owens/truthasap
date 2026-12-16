import { stepProjects } from "./passages";
import { hopPortal } from "./atlas";
import { syncWalkers } from "./world";
import { describe, expect, it } from "vitest";
import {
  DRIVES, EMBER, LAST_ISLAND, PORTS, buildSite, capacity, islandComplete, needsTrips, openRoute, outputRate, readAtlas,
  sendShip, spaceUnlocked, stepAtlas, total, tune, upgradeDrive,
} from "./atlas";
import { MAX_CHUTE } from "./chute";
import { chartHit } from "./atlas-art";
import { gemValue, TRAY_MAX } from "./economy";
import { TOP_GEM } from "./palette";
import { exportSave, importSave, loadWorld, newSave, parseSave, saveWorld } from "./save";
import { condense, ship } from "./shipping";
import { soilCount, soilUnlocked } from "./soil";
import { newWorld } from "./world";

function legacySave() {
  const save = newSave();
  save.world = saveWorld(newWorld());
  save.atlas = readAtlas();
  return save;
}

function harbor() {
  const save = legacySave();
  const world = loadWorld(save.world);
  save.metal = world.wood = world.plans = 200;
  save.gemsToPlace.fill(0);
  const atlas = save.atlas;
  syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
  const open = (index: number) => {
    if (!openRoute(atlas, index, world, save)) return false;
    stepProjects(atlas, world, 60);
    if (index === LAST_ISLAND) expect(hopPortal(atlas)).toBe(true);
    return true;
  };
  const run = (seconds: number) => stepAtlas(atlas, world, save, seconds, (_, amount) => amount);
  return { save, world, atlas, boat: atlas.routes[0]!, open, run };
}

describe("Island and planet routes", () => {
  it("opens the same destination from its artwork or name, including both home markers", () => {
    for (const [map, id, x, y, caption] of [
      [0, 0, 675, 175, 246], [0, 1, 130, 118, 189], [0, 2, 126, 397, 468],
      [0, 3, 410, 94, 160], [0, 4, 644, 406, 477], [0, 7, 400, 270, 343],
      [5, 5, 134, 135, 246], [5, 6, 606, 165, 284], [5, 7, 372, 375, 497],
    ] as const) {
      expect(chartHit(x, y, map)).toBe(id);
      expect(chartHit(x + 60, caption, map)).toBe(id);
      expect(chartHit(0, 0, map)).toBeNull();
    }
  });

  it("lets pre-atlas saves launch their first boat without resetting their progress", () => {
    const old = legacySave();
    old.metal = 1;
    old.gemsToPlace[2] = 5;
    const save = parseSave(JSON.stringify({ ...old, atlas: undefined, circuits: undefined, expansion: undefined }));
    expect(save.atlas).toEqual(readAtlas());
    expect(save.gemsToPlace[2]).toBe(5);
    const world = loadWorld(save.world);
    expect(openRoute(save.atlas, 0, world, save)).toBe(false);
    expect(save.metal).toBe(1);
    save.metal++;
    syncWalkers(world, [{ id: 3, kind: "tinker", home: "mountain", level: 1 }]);
    expect(openRoute(save.atlas, 0, world, save)).toBe(true);
    expect(save.metal).toBe(0);
    stepProjects(save.atlas, world, 60);
    expect(ship(save, world, save, 6)).toMatchObject({ arrivals: 0, delivered: 0 });
    expect(save.atlas.routes[0]?.phase).toBe("back");
    expect(ship(save, world, save, 6)).toMatchObject({ arrivals: 1, delivered: 12 });
    expect(save.atlas.routes[0]?.phase).toBe("out");
    expect(save.gemsToPlace.slice(0, 3)).toEqual([6, 0, 17]);
  });

  it("keeps old rocket cargo, drives, soil and space access through repeated save migrations", () => {
    const old = legacySave();
    old.atlas.routes.splice(3, 2);
    old.atlas.turn = 4;
    for (const r of old.atlas.routes) Object.assign(r, { unlocked: true, trips: 7 });
    const ember = old.atlas.routes[3]!, frost = old.atlas.routes[4]!;
    Object.assign(ember, { phase: "back", elapsed: 2, drive: 2 });
    ember.hold[5] = 125;
    ember.stock[4] = 37;
    Object.assign(frost, { phase: "out", kits: [{ site: 3, kind: "depot" }] });
    old.circuits.rules[6]!.ground = 40;
    old.soilSpent[6] = 3;
    const save = importSave(exportSave(old))!;
    expect(save.atlas.routes[5]).toEqual(ember);
    expect(save.atlas.routes[6]).toEqual(frost);
    expect(save.atlas.turn).toBe(6);
    expect(save.atlas.routes.slice(0, 3).map(r => r.specialty)).toEqual([2, 3, 4]);
    expect(save.atlas.routes.slice(3, 5).every(r => !r.unlocked)).toBe(true);
    expect(spaceUnlocked(save.atlas)).toBe(true);
    expect(soilUnlocked(save, 5)).toBe(true);
    expect(soilCount(save, 6)).toBe(37);
    expect(importSave(exportSave(save))!.atlas).toEqual(save.atlas);
  });

  it("requires real trips before each unlock and completes island six before launching rockets", () => {
    const { save, world, atlas, open, run } = harbor();
    expect(PORTS.map(p => p.vehicle)).toEqual(["Boat", "Train", "Plane", "Hot air balloon", "Bunny suit", "Rocket", "Rocket"]);
    for (let i = 0; i < PORTS.length; i++) {
      const port = PORTS[i]!;
      if (i > 0 && i < EMBER) atlas.routes[i - 1]!.farmed = true;
      if (i) {
        const prev = PORTS[i - 1]!;
        run(prev.seconds * 2 * port.trips - 0.25);
        expect(needsTrips(atlas, i)).toBe(1);
        const before = [save.metal, world.wood, world.plans];
        expect(open(i)).toBe(false);
        expect([save.metal, world.wood, world.plans]).toEqual(before);
        run(0.25);
      }
      expect(needsTrips(atlas, i)).toBe(0);
      if (i === EMBER) {
        expect(spaceUnlocked(atlas)).toBe(false);
        expect(open(i)).toBe(false);
        expect(buildSite(atlas.routes[LAST_ISLAND]!, 1, "windmill", world, save)).toBe(true);
        expect(open(i)).toBe(false);
        run(30);
        expect(islandComplete(atlas, LAST_ISLAND)).toBe(true);
        expect(spaceUnlocked(atlas)).toBe(true);
      }
      const before = [save.metal, world.wood, world.plans];
      expect(open(i)).toBe(true);
      expect(open(i)).toBe(false);
      expect([save.metal, world.wood, world.plans]).toEqual([
        before[0]! - port.cost.metal, before[1]! - port.cost.wood, before[2]! - port.cost.plans,
      ]);
      expect(atlas.routes[i]).toMatchObject({ auto: true, phase: "out", trips: 0 });
    }
    const trips = atlas.routes.map(r => r.trips);
    const { metal } = save;
    const { wood, plans } = world;
    // 240 seconds is a common multiple of all seven round-trip times.
    expect(run(240)).toBe(20 + 20 + 24 + 15 + 12 + 15 + 12);
    expect(atlas.routes.map((r, i) => r.trips - trips[i]!)).toEqual([20, 20, 24, 15, 12, 15, 12]);
    expect([save.metal - metal, world.wood - wood, world.plans - plans]).toEqual([20 * 2 + 12 * 3 + 15 * 4, 20 * 2 + 15 * 4, 24 + 12 * 3]);
    expect(atlas.routes.every(r => r.delivered > 0)).toBe(true);
    expect(tune(atlas.routes[6]!, TOP_GEM)).toBe(true);
  });

  it("pays once, reserves sites and installs kits only when they reach the island", () => {
    const { save, atlas, world, boat, open, run } = harbor();
    const build = (site: number, kind: "works" | "windmill" | "depot") => buildSite(boat, site, kind, world, save);
    expect(build(1, "depot")).toBe(false);
    open(0);
    boat.auto = false;
    expect(build(4, "windmill")).toBe(false);
    expect(build(1, "windmill")).toBe(true);
    expect(build(1, "depot")).toBe(false);
    expect(build(0, "works")).toBe(true);
    expect(build(8, "depot")).toBe(true);
    expect([save.metal, world.wood]).toEqual([189, 189]);
    run(12);
    expect(boat.phase).toBe("home");
    expect(sendShip(boat)).toBe(true);
    expect(sendShip(boat)).toBe(false);
    expect(build(1, "works")).toBe(false);
    expect(build(7, "depot")).toBe(true);
    run(5.75);
    expect(outputRate(boat)).toBe(2);
    expect(capacity(boat, PORTS[0]!)).toBe(12);
    save.world = saveWorld(world);
    const loaded = importSave(exportSave(save))!;
    expect(loaded.atlas).toEqual(atlas);
    const route = loaded.atlas.routes[0]!;
    const resumed = loadWorld(loaded.world);
    ship(loaded, resumed, loaded, 0.25);
    expect(route.phase).toBe("back");
    expect(route.kits).toEqual([]);
    expect(route.queue).toEqual([{ site: 7, kind: "depot" }]);
    expect(route.sites[7]).toBe("empty");
    // One windmill touches both works. Neither the queued nor the delivered depot produces gems.
    expect(outputRate(route)).toBe(8);
    expect(capacity(route, PORTS[0]!)).toBe(24);
    expect(total(route.hold)).toBe(24);
    expect([loaded.metal, resumed.wood]).toEqual([187, 186]);
  });

  it("preserves earlier colors in a mixed cargo and allows grinding past a blocked color", () => {
    const { save, world, boat, open } = harbor();
    open(0);
    save.gemsToPlace[0] = TRAY_MAX;
    save.circuits.rules[2]!.share = 100;
    ship(save, world, save, 3);
    expect(tune(boat, 3)).toBe(false);
    expect(tune(boat, 1)).toBe(true);
    ship(save, world, save, 3);
    expect(boat.hold.slice(0, 3)).toEqual([0, 3, 6]);
    expect(tune(boat, 0)).toBe(true);
    expect(ship(save, world, save, 6).delivered).toBe(6);
    expect(boat.hold.slice(0, 3)).toEqual([0, 3, 0]);
    expect(save.circuits.fill.grass).toBe(12);
    expect(total(save.gemsToPlace)).toBe(TRAY_MAX);
    expect(sendShip(boat)).toBe(false);
  });

  it("retains a partial load through a long pause and reload without duplicating material payouts", () => {
    const { save, world, boat, open } = harbor();
    open(0);
    save.gemsToPlace[0] = TRAY_MAX - 5;
    const wood = world.wood;
    expect(ship(save, world, save, 12, 3)).toMatchObject({ arrivals: 1, delivered: 2 });
    expect(total(boat.hold)).toBe(10);
    expect(ship(save, world, save, 7200, 3)).toMatchObject({ arrivals: 0, delivered: 0 });
    expect(total(boat.stock)).toBe(24);
    expect(world.wood).toBe(wood + 2);
    save.world = saveWorld(world);
    const next = importSave(exportSave(save))!;
    const resumed = loadWorld(next.world);
    next.gemsToPlace[0]! -= 7;
    expect(ship(next, resumed, next, 0.1)).toMatchObject({ arrivals: 0, delivered: 10 });
    expect(next.atlas.routes[0]).toMatchObject({ phase: "out", trips: 1, delivered: 12 });
    expect(total(next.gemsToPlace)).toBe(TRAY_MAX);
    expect(resumed.wood).toBe(wood + 2);
  });

  it("rejects malformed loads, competing kits and inventory on locked routes", () => {
    const atlas = readAtlas({ routes: [
      { unlocked: true, phase: "out", elapsed: -1, stock: [1000, 4, 5], hold: [5],
        kits: [{ site: 8, kind: "depot" }, { site: 4, kind: "depot" }],
        queue: [{ site: 8, kind: "works" }, { site: 99, kind: "works" }] },
      { unlocked: false, trips: 90, drive: 3, stock: [600], hold: [100] },
    ] });
    const boat = atlas.routes[0]!;
    expect(boat.elapsed).toBe(0);
    expect(total(boat.stock)).toBe(24);
    expect(total(boat.hold)).toBe(0);
    expect(boat.kits).toEqual([{ site: 8, kind: "depot" }]);
    expect(boat.queue).toEqual([]);
    expect(atlas.routes[1]).toEqual(readAtlas().routes[1]);
  });
});

describe("Star drives and large shipments", () => {
  it("gates each paid drive behind an Ember return and the max chute and scales only one line", () => {
    const { save, world, atlas, boat, open } = harbor();
    const upgrade = () => upgradeDrive(atlas, 0, world, save);
    open(0);
    save.chuteRank = MAX_CHUTE;
    expect(upgrade()).toBe(false);
    Object.assign(atlas.routes[EMBER]!, { unlocked: true, trips: 1 });
    save.chuteRank--;
    expect(upgrade()).toBe(false);
    save.chuteRank++;
    world.plans = 0;
    expect(upgrade()).toBe(false);
    expect(save.metal).toBe(198);
    world.plans = 200;
    for (const [i, cost] of DRIVES.entries()) {
      const { metal } = save;
      const { wood, plans } = world;
      expect(upgrade()).toBe(true);
      expect([save.metal, world.wood, world.plans]).toEqual([metal - cost.metal, wood - cost.wood, plans - cost.plans]);
      expect(capacity(boat, PORTS[0]!)).toBe(12 * 8 ** (i + 1));
      expect(outputRate(boat)).toBe(2 * 8 ** (i + 1));
    }
    expect(upgrade()).toBe(false);
    expect(atlas.routes[1]!.drive).toBe(0);
    save.gemsToPlace[0] = TRAY_MAX;
    save.circuits.rules[2]!.share = 25;
    const size = capacity(boat, PORTS[0]!);
    expect(ship(save, world, save, 12).delivered).toBe(size);
    expect(save.circuits.fill.grass).toBe(size / 2);
    expect(total(save.gemsToPlace)).toBe(TRAY_MAX);
    expect(atlas.condensed).toBe(size * 3 / 4);
    expect(boat.phase).toBe("out");
    expect(importSave(exportSave(save))!.atlas).toEqual(atlas);
  });

  it("carries every unmerged gem through saves and turns only full Rainbow triples into stars", () => {
    let atlas = readAtlas();
    let value = 0;
    let stars = 0;
    for (const [color, amount] of [[6, 2], [5, 2], [5, 1], [0, 71_239], [2, 900_000]] as const) {
      value += gemValue(color) * amount;
      stars += condense(atlas, color, amount).stars;
      atlas = readAtlas(JSON.parse(JSON.stringify(atlas)));
      expect(atlas.remainder.every(n => n >= 0 && n < 3)).toBe(true);
      const waiting = atlas.remainder.reduce((n, count, i) => n + count * gemValue(i), 0);
      expect(stars * gemValue(TOP_GEM + 1) + waiting).toBe(value);
    }
  });

  it("rewards discoveries on successful merges only, including every new tier in a cascade", () => {
    const { save, world, boat, open } = harbor();
    open(0);
    boat.auto = false;
    boat.drive = 1;
    boat.phase = "home";
    save.gemsToPlace[0] = TRAY_MAX;
    boat.hold[1] = 1;
    ship(save, world, save, 0.1);
    expect([save.bestGem, save.gemMerges, save.wishStars]).toEqual([0, 0, 0]);
    boat.hold[0] = 9;
    ship(save, world, save, 0.1);
    expect([save.bestGem, save.gemMerges, save.wishStars]).toEqual([2, 4, 2]);
  });
});
