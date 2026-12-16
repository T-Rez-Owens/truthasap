import { describe, expect, it } from "vitest";
import { freshMeadow } from "./meadow";
import { canPlanRoad, paintPaving, pausePaving, readPaving, restorePaving, stepPaving } from "./paving";
import { buildRoad, roadAt } from "./roads";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { BUILDINGS, indexOfTile, newWorld, setLand, syncWalkers, type World } from "./world";

const site = { x: 8, y: 8 };
const water = { x: 16, y: 10 };

function hire(world: World) {
  syncWalkers(world, [{ id: 9, home: "mountain", level: 1 }], () => 0);
  const w = world.walkers[0]!;
  w.x = 5;
  w.y = 6;
  return w;
}

describe("road blueprints", () => {
  it("preserves the mud pit both when painting and when restoring a queue", () => {
    const world = newWorld(freshMeadow());
    const pit = { x: 2, y: 9 };
    expect(canPlanRoad(world, pit, 2)).toBe(false);
    world.paving = readPaving({ plan: [{ ...pit, color: 2 }] });
    restorePaving(world);
    expect(world.paving.plan).toEqual([]);
  });

  it("cancels paving if dirt becomes Emerald grass on the way", () => {
    const world = newWorld(), wallet = { metal: 1 };
    const dwarf = hire(world);
    setLand(world, { ...site, terrain: "dirt", height: 0 });
    paintPaving(world, [site], -1);
    stepPaving(world, wallet, .1);
    expect(dwarf.hauling).toBe(true);
    setLand(world, { ...site, terrain: "grass", height: 0 });
    expect(stepPaving(world, wallet, 30)).toBe(0);
    expect(world.paving.plan).toHaveLength(0);
    expect(dwarf.hauling).toBeFalsy();
    expect(wallet.metal).toBe(1);
  });

  it("visits the workshop, walks to the site, then spends plans before metal", () => {
    const world = newWorld(), wallet = { metal: 1 };
    const w = hire(world);
    world.plans = 1;
    paintPaving(world, [site, site, { x: 9, y: 8 }], 2);
    expect(world.paving.plan).toHaveLength(2);
    expect(stepPaving(world, wallet, .1)).toBe(0);
    expect(w.hauling).toBe(true);
    expect(w.y).toBeLessThan(6);
    expect(world.paving.job?.loaded).toBe(false);
    expect(stepPaving(world, wallet, .5)).toBe(0);
    expect(world.paving.job?.loaded).toBe(true);
    expect(world.plans).toBe(1);
    expect(stepPaving(world, wallet, 3)).toBe(1);
    expect(world.plans).toBe(0);
    expect(wallet.metal).toBe(1);
    expect(world.traffic.colors.get(indexOfTile(8, 8))).toBe(2);
    expect(stepPaving(world, wallet, 20)).toBe(1);
    expect(wallet.metal).toBe(0);
    expect(w.hauling).toBeFalsy();
    expect(world.paving).toEqual({ plan: [], built: 2 });
  });

  it("leaves the only miner available without materials, including if they run out en route", () => {
    const world = newWorld(), wallet = { metal: 0 };
    const w = hire(world);
    paintPaving(world, [site], -1);
    expect(stepPaving(world, wallet, 30)).toBe(0);
    expect(world.paving.blocked).toBe("material");
    expect(w.hauling).toBeFalsy();
    expect(w.y).toBe(6);
    wallet.metal = 1;
    stepPaving(world, wallet, .8);
    expect(w.hauling).toBe(true);
    wallet.metal = 0;
    expect(stepPaving(world, wallet, 30)).toBe(0);
    expect(w.hauling).toBeFalsy();
    expect(w.path).toEqual([]);
    expect(roadAt(world, 8, 8)).toBe(false);
    world.plans = 1;
    expect(stepPaving(world, wallet, 30)).toBe(1);
    expect(world.plans).toBe(0);
  });

  it("lets a paver walk off the next site without displacing another occupant", () => {
    const world = newWorld(), wallet = { metal: 2 };
    const w = hire(world);
    paintPaving(world, [site], -1);
    Object.assign(w, site);
    expect(canPlanRoad(world, site, 0)).toBe(false);
    expect(stepPaving(world, wallet, 1)).toBe(0);
    expect(w.hauling).toBe(true);
    const other = { ...w, id: 10, ...site };
    world.walkers.push(other);
    expect(stepPaving(world, wallet, 20)).toBe(0);
    expect(wallet.metal).toBe(2);
    expect(world.paving.blocked).toBe("occupied");
    expect(w.hauling).toBeFalsy();
    world.walkers.pop();
    expect(stepPaving(world, wallet, 20)).toBe(1);
    expect(wallet.metal).toBe(1);
  });

  it("never borrows another hauler, rock carrier or non-mountain friend", () => {
    const world = newWorld(), wallet = { metal: 1 };
    const w = hire(world);
    paintPaving(world, [site], 0);
    w.hauling = true;
    stepPaving(world, wallet, 10);
    expect(w.hauling).toBe(true);
    expect(world.paving.blocked).toBe("worker");
    delete w.hauling;
    world.rockCarrier = w.id;
    expect(stepPaving(world, wallet, 10)).toBe(0);
    world.rockCarrier = null;
    w.home = "muddy";
    expect(stepPaving(world, wallet, 10)).toBe(0);
    expect(wallet.metal).toBe(1);
  });

  it("skips unreachable foundations and starts paving wet sites only when filled", () => {
    const world = newWorld(), wallet = { metal: 4 };
    const w = hire(world);
    const island = { x: 22, y: 21 };
    paintPaving(world, [water, island], 1);
    expect(stepPaving(world, wallet, .1)).toBe(0);
    expect(world.paving.blocked).toBe("water");
    expect(w.hauling).toBeFalsy();
    setLand(world, { ...island, terrain: "dirt", height: 0 });
    expect(stepPaving(world, wallet, .1)).toBe(0);
    expect(world.paving.blocked).toBe("route");
    expect(w.hauling).toBeFalsy();
    setLand(world, { ...water, terrain: "dirt", height: 0 });
    expect(stepPaving(world, wallet, 20)).toBe(1);
    expect(roadAt(world, water.x, water.y)).toBe(true);
    expect(world.paving.plan).toEqual([{ ...island, color: 1 }]);
    expect(wallet.metal).toBe(3);
  });

  it("edits and erases queued sites while excluding protected locations and finished roads", () => {
    const world = newWorld(), wallet = { metal: 1 };
    const w = hire(world);
    for (const p of [BUILDINGS.garage, { x: 10, y: 1 }, { x: 5, y: 4 }, { x: 1, y: 10 }, { x: -17, y: 0 }]) {
      expect(canPlanRoad(world, p, 2)).toBe(false);
    }
    expect(canPlanRoad(world, site, 99)).toBe(false);
    expect(buildRoad(world, 8, 8, 2)).toBeNull();
    expect(canPlanRoad(world, site, 2)).toBe(false);
    expect(canPlanRoad(world, site, 1)).toBe(false);
    paintPaving(world, [site], 3);
    paintPaving(world, [site], 4);
    expect(world.paving.plan).toEqual([{ ...site, color: 4 }]);
    stepPaving(world, wallet, .1);
    paintPaving(world, [site], null);
    expect(w.hauling).toBeFalsy();
    expect(world.paving.plan).toEqual([]);
    paintPaving(world, [site], 3);
    stepPaving(world, wallet, .1);
    expect(buildRoad(world, 8, 8, 4)).toBeNull();
    expect(stepPaving(world, wallet, 20)).toBe(0);
    expect(world.paving.plan).toEqual([]);
    expect(wallet.metal).toBe(1);
  });

  it.each([.1, .8])("restores a real dwarf mid-route at %ss and charges once", seconds => {
    const world = newWorld(), wallet = { metal: 3 };
    const w = hire(world);
    paintPaving(world, [site], 1);
    stepPaving(world, wallet, seconds);
    const copy = loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
    const restored = hire(copy);
    restorePaving(copy);
    expect(copy.paving.job).toEqual(world.paving.job);
    expect(restored).toMatchObject({ x: w.x, y: w.y, hauling: true });
    expect(stepPaving(copy, wallet, 20)).toBe(1);
    expect(stepPaving(copy, wallet, 20)).toBe(0);
    expect(wallet.metal).toBe(2);
    pausePaving(world);
    expect(w.hauling).toBeFalsy();
    expect(world.paving.plan).toHaveLength(1);
  });

  it("discards malformed sites, duplicates and unowned saved jobs", () => {
    const p = { ...site, color: 2 };
    expect(readPaving({
      plan: [null, p, p, { ...p, x: -17 }, { ...p, color: 99 }], built: -1,
      job: { worker: 9, loaded: true, site: { ...p, color: 0 }, pos: site },
    })).toEqual({ plan: [p], built: 0 });
  });
});
