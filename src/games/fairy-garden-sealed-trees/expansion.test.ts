import { describe, expect, it } from "vitest";
import { grindOne, readCircuits, routeGem } from "./circuits";
import {
  EXPANSION_GOAL, canPlan, coastStrip, expansionCoast, nextExpansion,
  paintExpansion, pauseExpansion, readExpansion, restoreExpansion, stepExpansion,
} from "./expansion";
import { freshMeadow } from "./meadow";
import { ISLES, STATIONS } from "./geography";
import { readAtlas } from "./atlas";
import { connectGardens } from "./passages";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  MIN_TILE, MAX_TILE, NO_BOOSTS, TOWN_SQUARES, heightAt, indexOfTile, plantTree, makeMachine, newWorld, plotAt, setLand, shapeLand,
  stepWorld, syncWalkers, terrainAt, type World,
} from "./world";

const shore = { x: 16, y: 10 };
const farther = { x: 17, y: 10 };
const distant = { x: 18, y: 10 };
function hire(world: World) {
  syncWalkers(world, [{ id: 7, kind: "piglet", home: "muddy", level: 1 }], () => 0);
  const worker = world.walkers[0]!;
  worker.x = 6;
  worker.y = 9;
  return worker;
}

function yard() {
  const world = newWorld();
  const worker = hire(world);
  const state = readExpansion();
  const circuits = readCircuits();
  circuits.rules[1]!.share = 100;
  for (let i = 0; i < EXPANSION_GOAL; i++) routeGem(circuits, [], 1, 0);
  return { world, state, circuits, worker };
}

describe("Garden Isle auto expansion", () => {
  it("requires both the grinder milestone and explicit opt-in, then builds an actual field", () => {
    const world = newWorld();
    const state = readExpansion();
    const circuits = readCircuits();
    const tray = [0, EXPANSION_GOAL];
    paintExpansion(state, world, [shore, shore], "field");
    for (let i = 0; i < EXPANSION_GOAL - 1; i++) grindOne(circuits, tray, 1);
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 999)).toBe(0);
    state.enabled = false;
    grindOne(circuits, tray, 1);
    expect(stepExpansion(state, circuits, world, 999)).toBe(0);
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
    expect(state.blocked).toBe("worker");
    const worker = hire(world);
    expect(stepExpansion(state, circuits, world, 0.2)).toBe(0);
    expect(worker).toMatchObject({ x: 6.5, y: 9, hauling: true });
    expect(state.job).toMatchObject({ worker: 7, loaded: false, pickup: { x: 8, y: 9 }, count: 2 });
    expect(stepExpansion(state, circuits, world, 0.65)).toBe(0);
    expect(state.job).toMatchObject({ loaded: true, site: { ...shore, terrain: "field" }, count: 2 });
    expect(stepExpansion(state, circuits, world, 2)).toBe(0);
    expect(circuits.fill.field).toBe(EXPANSION_GOAL);
    expect(terrainAt(world, shore.x, shore.y)).toBe("water");
    expect(stepExpansion(state, circuits, world, 3)).toBe(1);
    expect(worker).toMatchObject({ x: 15, y: 10 });
    expect(worker.hauling).toBeFalsy();
    expect(world.planned.size).toBe(0);
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 2);
    expect(plotAt(world, shore.x, shore.y)?.stage).toBe("wild");
    expect(state.enabled).toBe(false);
    expect(state.plan).toHaveLength(0);
    expect(state.built).toBe(1);
  });

  it("grows from the connected edge, never skips a gap, and respects the per-material reserve", () => {
    const { world, state, circuits } = yard();
    paintExpansion(state, world, [distant, farther], "field");
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
    expect(state.job).toBeUndefined();
    paintExpansion(state, world, [shore], "grass");
    expect(state.enabled).toBe(false);
    state.enabled = true;
    circuits.fill.grass = 2;
    state.reserve = 2;
    expect(nextExpansion(state, circuits, expansionCoast(world)).short).toBe("grass");
    expect(stepExpansion(state, circuits, world, 5)).toBe(0);
    circuits.fill.grass++;
    expect(stepExpansion(state, circuits, world, 5)).toBe(1);
    expect(circuits.fill.grass).toBe(2);
    expect(stepExpansion(state, circuits, world, 7200)).toBe(2);
    expect(world.land.size).toBe(3);
    expect(terrainAt(world, distant.x, distant.y)).toBe("field");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 4);
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
  });

  it("ignores isolated land and occupied sites, and preserves manual work without double charging", () => {
    const { world, state, circuits } = yard();
    setLand(world, { x: 21, y: 21, terrain: "dirt", height: 0 });
    const island = { x: 22, y: 21 };
    const busy = { x: 16, y: 9 };
    const machine = makeMachine(world, "tiller", 15, 10);
    machine.auto = false;
    paintExpansion(state, world, [shore, island, busy, { x: 5, y: 4 }, { x: 15, y: 10 }], "field");
    expect(state.plan).toHaveLength(3);
    expect(shapeLand(world, machine, "extend", shore.x, shore.y)).toBeNull();
    world.piles.push({ ...busy, gems: [1] });
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 10)).toBe(0);
    expect(state.plan).toHaveLength(2);
    expect(terrainAt(world, shore.x, shore.y)).toBe("dirt");
    expect(terrainAt(world, island.x, island.y)).toBe("water");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL);
    world.piles = [];
    expect(stepExpansion(state, circuits, world, 10)).toBe(1);
    expect(plotAt(world, busy.x, busy.y)).toBeDefined();
  });

  it("lets affordable jobs run behind an unfunded job and persists mid-cycle", () => {
    const { world, state, circuits } = yard();
    const mud = { x: 16, y: 9 };
    paintExpansion(state, world, [mud], "mud");
    paintExpansion(state, world, [shore], "field");
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 1.2)).toBe(0);
    expect(state.job).toMatchObject({ loaded: true, site: { ...shore, terrain: "field" } });
    const saved = JSON.parse(JSON.stringify({ state, circuits, world: saveWorld(world) }));
    // Profiles clone the complete parsed snapshot before activating it.
    const resume = structuredClone(readExpansion(saved.state));
    const stock = readCircuits(saved.circuits);
    const land = loadWorld(parseWorld(saved.world));
    const carrier = hire(land);
    restoreExpansion(resume, land);
    expect(carrier).toMatchObject({ ...state.job!.pos, hauling: true });
    expect(resume.job).toEqual(state.job);
    expect(land.planned.size).toBe(2);
    expect(plotAt(land, shore.x, shore.y)).toBeUndefined();
    expect(grindOne(stock, [0, 0, 0, 0, 1], 4)).toBe(true);
    expect(stepExpansion(resume, stock, land, 4)).toBe(1);
    expect(plotAt(land, shore.x, shore.y)).toBeDefined();
    expect(stock.fill.field).toBe(EXPANSION_GOAL - 2);
    expect(resume.job).toMatchObject({ loaded: false, count: 3 });
    expect(stock.fill.mud).toBe(3);
    expect(stepExpansion(resume, stock, land, 10)).toBe(1);
    expect(terrainAt(land, mud.x, mud.y)).toBe("mud");
    expect(stock.fill.mud).toBe(0);
    expect(resume.built).toBe(2);
    expect(resume.enabled).toBe(false);
  });

  it("automates connected fields on all shores after a save, including north and west", () => {
    const { world, state, circuits } = yard();
    const coast = [{ x: 8, y: -1 }, { x: -1, y: 7 }, { x: 16, y: 10 }, { x: 7, y: 16 }];
    paintExpansion(state, world, coast, "field");
    state.enabled = true;
    const loaded = readExpansion(JSON.parse(JSON.stringify(state)));
    expect(stepExpansion(loaded, circuits, world, 7200)).toBe(4);
    const island = loadWorld(parseWorld(saveWorld(world)));
    for (const p of coast) expect(plotAt(island, p.x, p.y)?.stage).toBe("wild");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 8);
  });

  it("supports a coastal shortcut, repainting and erasing without modifying existing terrain", () => {
    const { world, state, circuits } = yard();
    const strip = coastStrip(state, expansionCoast(world), "field");
    expect(strip).toHaveLength(8);
    const [first, second] = strip;
    paintExpansion(state, world, strip, "field");
    paintExpansion(state, world, [first!], "mud");
    paintExpansion(state, world, [second!], null);
    expect(state.plan).toHaveLength(7);
    state.enabled = true;
    circuits.fill.field = 12;
    circuits.fill.mud = 3;
    expect(stepExpansion(state, circuits, world, 7200)).toBe(7);
    expect(terrainAt(world, first!.x, first!.y)).toBe("mud");
    expect(terrainAt(world, second!.x, second!.y)).toBe("water");
    expect(circuits.fill).toEqual({ grass: 0, field: 0, mud: 0 });
    expect(world.land.size).toBe(7);
  });

  it("plans and restores a meadow shoreline without spending mud or changing the dirt reserve", () => {
    const { state, circuits } = yard();
    const meadow = freshMeadow();
    meadow.blue = true;
    meadow.dirt = 5;
    meadow.mud = 2;
    const world = newWorld(meadow);
    const site = { x: 12, y: 10 };
    expect(terrainAt(world, site.x, site.y)).toBe("water");
    expect(expansionCoast(world).has(indexOfTile(site.x, site.y))).toBe(true);
    meadow.flights.push({ from: { x: 2, y: 9 }, to: site, target: "field", cost: 3, t: 0.1 });
    paintExpansion(state, world, [site], "field");
    expect(state.plan).toHaveLength(0);
    expect(meadow).toMatchObject({ dirt: 5, mud: 2 });
    meadow.flights = [];
    paintExpansion(state, world, [site], "field");
    expect(world.planned.has(indexOfTile(site.x, site.y))).toBe(true);
    expect(meadow.flights).toEqual([]);
    state.enabled = true;
    const resume = readExpansion(JSON.parse(JSON.stringify(state)));
    const land = loadWorld(parseWorld(saveWorld(world)));
    hire(land);
    restoreExpansion(resume, land);
    expect(land.planned).toEqual(world.planned);
    expect(stepExpansion(resume, circuits, land, 10)).toBe(1);
    expect(plotAt(loadWorld(parseWorld(saveWorld(land))), site.x, site.y)).toBeDefined();
    expect(land.planned.size).toBe(0);
    expect(land.meadow).toMatchObject({ dirt: 5, mud: 2, flights: [] });
    paintExpansion(state, world, [site], null);
    paintExpansion(state, world, [site], "field");
    expect(meadow).toMatchObject({ dirt: 5, mud: 2, flights: [] });
  });

  it("uses an eligible worker only, without moving them twice or crediting idle time", () => {
    const { state, world, circuits, worker } = yard();
    paintExpansion(state, world, [shore], "field");
    state.enabled = true;
    world.rockCarrier = worker.id;
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
    expect(state.blocked).toBe("worker");
    world.rockCarrier = null;
    syncWalkers(world, [{ id: 8, home: "emerald", level: 1 }]);
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
    const pig = hire(world);
    expect(stepExpansion(state, circuits, world, 0.1)).toBe(0);
    expect(state.job?.loaded).toBe(false);
    stepWorld(world, { drivers: [], dwarfs: 0 }, NO_BOOSTS, 1, 1, () => 0);
    expect(pig).toMatchObject({ x: 6.25, y: 9, hauling: true });
    expect(circuits.fill.field).toBe(EXPANSION_GOAL);
  });

  it("waits for access to the grinder and replans around obstacles during the loaded trip", () => {
    const { state, world, circuits, worker } = yard();
    paintExpansion(state, world, [shore], "field");
    state.enabled = true;
    for (const [x, y] of [[8, 9], [9, 8], [10, 9], [9, 10]] as const) {
      setLand(world, { x, y, terrain: "boulder", height: 0 });
    }
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
    expect(state.blocked).toBe("route");
    expect(worker.hauling).toBeFalsy();
    setLand(world, { x: 8, y: 9, terrain: "grass", height: 0 });
    expect(stepExpansion(state, circuits, world, 0.95)).toBe(0);
    expect(state.job?.loaded).toBe(true);
    const obstacle = worker.path[1]!;
    setLand(world, { ...obstacle, terrain: "boulder", height: 0 });
    expect(stepExpansion(state, circuits, world, 0.1)).toBe(0);
    expect(worker.path.length).toBeGreaterThan(0);
    expect(worker.path).not.toContainEqual(obstacle);
    expect(stepExpansion(state, circuits, world, 20)).toBe(1);
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 2);
  });

  it.each(["pause", "erase", "repaint", "manual", "reserve", "reassign", "remove"])(
    "does not spend the held load after %s", action => {
      const { state, circuits, worker, world } = yard();
      paintExpansion(state, world, [shore], "field");
      state.enabled = true;
      expect(stepExpansion(state, circuits, world, 1.1)).toBe(0);
      expect(state.job?.loaded).toBe(true);
      if (action === "pause") pauseExpansion(state, world);
      if (action === "erase") paintExpansion(state, world, [shore], null);
      if (action === "repaint") paintExpansion(state, world, [shore], "mud");
      if (action === "manual") setLand(world, { ...shore, height: 0, terrain: "grass" });
      if (action === "reserve") state.reserve = EXPANSION_GOAL;
      if (action === "reassign") world.rockCarrier = worker.id;
      if (action === "remove") syncWalkers(world, []);
      expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
      expect(state.job).toBeUndefined();
      expect(state.built).toBe(0);
      expect(world.walkers.some(w => w.hauling)).toBe(false);
      expect(terrainAt(world, shore.x, shore.y)).toBe(action === "manual" ? "grass" : "water");
      expect(circuits.fill.field).toBe(EXPANSION_GOAL);
    },
  );

  it("rejects invalid saved loads, positions and substitute workers", () => {
    const { state, circuits, world } = yard();
    paintExpansion(state, world, [shore], "field");
    state.enabled = true;
    stepExpansion(state, circuits, world, 1.1);
    for (const bad of [{ worker: 0 }, { count: 1 }, { pos: { x: Infinity, y: 2 } }, { loaded: 1 },
      { pickup: { x: 0, y: 0 } }, { site: { ...shore, terrain: "grass" } }]) {
      expect(readExpansion({ ...state, job: { ...state.job, ...bad } }).job).toBeUndefined();
    }
    const resumed = readExpansion(state);
    const land = newWorld();
    syncWalkers(land, [{ id: 9, home: "muddy", kind: "piglet", level: 1 }], () => 0);
    restoreExpansion(resumed, land);
    expect(resumed.job).toBeUndefined();
    expect(stepExpansion(resumed, circuits, land, 0.01)).toBe(0);
    expect(resumed.job).toMatchObject({ worker: 9, loaded: false });
  });

  it("makes the same round trips during a two-hour catch-up as in individual ticks", () => {
    const run = (step: number) => {
      const { state, circuits, world, worker } = yard();
      const strip = Array.from({ length: 16 }, (_, i) => ({ x: 16 + i, y: 10 }));
      paintExpansion(state, world, strip, "grass");
      state.enabled = true;
      circuits.fill.grass = 16;
      world.walkers = [];
      for (let elapsed = 0; elapsed < 7200; elapsed += step) stepExpansion(state, circuits, world, step);
      expect(state.built).toBe(0);
      expect(state.job).toBeUndefined();
      world.walkers = [worker];
      for (let elapsed = 0; elapsed < 7200; elapsed += step) stepExpansion(state, circuits, world, step);
      expect(state.built).toBe(16);
      expect(circuits.fill.grass).toBe(0);
      expect(world.planned.size).toBe(0);
      return { worker, state, land: world.land };
    };
    expect(run(7200)).toEqual(run(1));
  });

  it("rejects malformed and duplicate orders, protected ground and map overflows", () => {
    const site = { ...shore, terrain: "grass" };
    const state = readExpansion({
      plan: [site, site, null, {}, { ...site, terrain: "lava" }, { ...site, x: MIN_TILE - 1 }, { ...site, x: MAX_TILE + 1 },
        { ...site, y: MAX_TILE + 1 }, { ...site, y: 10.5 }, { ...site, x: 5, y: 3 }],
      reserve: -1, built: Infinity, elapsed: 200, enabled: "true",
    });
    expect(state).toEqual({ plan: [site], enabled: false, built: 0, reserve: 0 });
    expect(readExpansion({ enabled: true })).toEqual(readExpansion());
  });
});

describe("Field and soil blueprints", () => {
  it("discards restored plans on land reserved for the mountain or pit", () => {
    const world = newWorld(freshMeadow());
    const site = { x: 2, y: -2, terrain: "field" };
    expect(terrainAt(world, site.x, site.y)).toBe("water");
    const state = readExpansion({ enabled: true, plan: [site] });
    restoreExpansion(state, world);
    expect(state.plan).toHaveLength(0);
    expect(state.enabled).toBe(false);
  });

  it("carries fill via the Pine Key stop and cancels a crossing without charging", () => {
    const { world, state, circuits, worker } = yard();
    const atlas = readAtlas();
    Object.assign(atlas.routes[0]!, { unlocked: true, trips: 1 });
    connectGardens(atlas, world);
    const site = { x: ISLES[0]!.x + 2, y: ISLES[0]!.y };
    paintExpansion(state, world, [site], "field");
    state.enabled = true;
    const before = circuits.fill.field;
    for (let t = 0; t < 100 && !worker.aboard; t++) stepExpansion(state, circuits, world, .1);
    expect(worker).toMatchObject({ ...STATIONS[0], aboard: { route: 0 } });
    expect(state.job?.loaded).toBe(true);
    pauseExpansion(state, world);
    expect(worker.aboard).toBeUndefined();
    expect(circuits.fill.field).toBe(before);
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 100)).toBe(1);
    expect(circuits.fill.field).toBe(before - 2);
    expect(terrainAt(world, site.x, site.y)).toBe("field");
  });

  it("restores old bare-ground plans on dirt while preserving valuable turf", () => {
    const { world, circuits } = yard();
    const dirt = { x: 8, y: 8 }, turf = { x: 7, y: 8 };
    setLand(world, { ...dirt, terrain: "dirt", height: 0 });
    setLand(world, { ...turf, terrain: "grass", height: 0 });
    const orders = readExpansion({ enabled: true, plan: [dirt, turf].map(p => ({
      ...p, from: "grass", terrain: "field",
    })) });
    restoreExpansion(orders, world);
    expect(orders.plan).toEqual([{ ...dirt, from: "dirt", terrain: "field" }]);
    expect(stepExpansion(orders, circuits, world, 90)).toBe(1);
    expect(terrainAt(world, turf.x, turf.y)).toBe("grass");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 2);
  });

  it("queues hundreds of inland plots without funding and wakes on the first available load", () => {
    const { world, state, circuits } = yard();
    const farm = Array.from({ length: 512 }, (_, i) => ({ x: 16 + i % 16, y: Math.floor(i / 16) }));
    for (const p of farm) setLand(world, { ...p, terrain: p.x % 2 ? "mud" : "dirt", height: 1 });
    circuits.fill.field = 0;
    paintExpansion(state, world, farm, "field");
    expect(state.plan).toHaveLength(512);
    state.enabled = true;
    const restored = loadWorld(parseWorld(saveWorld(world)));
    const worker = hire(restored);
    const copy = readExpansion(JSON.parse(JSON.stringify(state)));
    restoreExpansion(copy, restored);
    expect(copy.plan).toEqual(state.plan);
    expect(restored.planned.size).toBe(512);
    expect(nextExpansion(copy, circuits, expansionCoast(restored), restored).short).toBe("field");
    for (let i = 0; i < 1200; i++) stepExpansion(copy, circuits, restored, 1 / 60);
    expect(copy.job).toBeUndefined();
    expect(worker.hauling).toBeFalsy();
    circuits.fill.field = 2;
    expect(nextExpansion(copy, circuits, expansionCoast(restored), restored).next).toMatchObject(farm[0]!);
    expect(stepExpansion(copy, circuits, restored, 0.1)).toBe(0);
    expect(copy.job?.loaded).toBe(false);
    expect(terrainAt(restored, 16, 0)).toBe("dirt");
    expect(stepExpansion(copy, circuits, restored, 120)).toBe(1);
    expect(copy.plan).toHaveLength(511);
    expect(plotAt(restored, 16, 0)?.stage).toBe("wild");
    expect(heightAt(restored, 16, 0)).toBe(1);
    expect(circuits.fill.field).toBe(0);
  });

  it("carries stored mud from the pit before Blue and completes the loaded trip after Blue", () => {
    const meadow = freshMeadow();
    const world = newWorld(meadow);
    const state = readExpansion();
    const circuits = readCircuits();
    const field = { x: 10, y: 8 }, shore = { x: 12, y: 10 };
    paintExpansion(state, world, [shore], "grass");
    paintExpansion(state, world, [field, { x: 11, y: 8 }], "field");
    state.reserve = 99;
    state.enabled = true;
    circuits.fill.grass = 150;
    circuits.fill.field = 150;
    expect(nextExpansion(state, circuits, expansionCoast(world), world).short).toBe("field");
    meadow.mud = 4;
    expect(stepExpansion(state, circuits, world, 999)).toBe(0);
    expect(meadow.mud).toBe(4);
    const worker = hire(world);
    expect(stepExpansion(state, circuits, world, 0.1)).toBe(0);
    expect(state.job).toMatchObject({ mud: true, pickup: { x: 3, y: 9 }, count: 2, loaded: false });
    expect(worker.hauling).toBe(true);
    expect(stepExpansion(state, circuits, world, 1.3)).toBe(0);
    expect(state.job!.loaded).toBe(true);
    expect(plotAt(world, field.x, field.y)).toBeUndefined();
    meadow.blue = true;
    const saved = readExpansion(JSON.parse(JSON.stringify(state)));
    const copy = loadWorld(parseWorld(saveWorld(world)));
    hire(copy);
    restoreExpansion(saved, copy);
    expect(stepExpansion(saved, circuits, copy, 100)).toBe(1);
    expect(copy.meadow!.mud).toBe(2);
    expect(plotAt(copy, field.x, field.y)).toMatchObject({ stage: "wild", soil: 1 });
    expect(circuits.fill.field).toBe(150);
    expect(terrainAt(copy, shore.x, shore.y)).toBe("water");
    expect(stepExpansion(saved, circuits, copy, 100)).toBe(0);
    circuits.ground = EXPANSION_GOAL;
    expect(stepExpansion(saved, circuits, copy, 100)).toBe(2);
    expect(copy.meadow!.mud).toBe(2);
    expect(circuits.fill).toMatchObject({ grass: 149, field: 148 });
  });

  it("converts open bare ground in either direction without replacing later manual work", () => {
    const { world, state, circuits } = yard();
    const dirt = { x: 8, y: 8 }, mud = { x: 2, y: 10 }, changed = { x: 11, y: 8 };
    paintExpansion(state, world, [dirt, mud], "mud");
    paintExpansion(state, world, [mud], "grass");
    paintExpansion(state, world, [changed], "field");
    expect(state.plan).toHaveLength(3);
    setLand(world, { ...changed, terrain: "mud", height: 0 });
    state.enabled = true;
    circuits.fill.mud = 3;
    circuits.fill.grass = 1;
    expect(stepExpansion(state, circuits, world, 100)).toBe(2);
    expect(terrainAt(world, dirt.x, dirt.y)).toBe("mud");
    expect(terrainAt(world, mud.x, mud.y)).toBe("dirt");
    expect(terrainAt(world, changed.x, changed.y)).toBe("mud");
    expect(circuits.fill).toEqual({ grass: 0, mud: 0, field: EXPANSION_GOAL });
  });

  it("protects occupied plots, town squares, transport, forests, crops and road foundations", () => {
    const world = newWorld(freshMeadow());
    const state = readExpansion();
    const worker = hire(world);
    const machine = makeMachine(world, "tiller", 9, 7);
    const path = { x: 8, y: 8 }, arm = { x: 10, y: 8 }, tree = { x: 11, y: 8 };
    world.paths.add(indexOfTile(path.x, path.y));
    world.belts.push({ ...arm, kind: "gem", path: [arm], loads: [], cooldown: 0, draining: false });
    expect(plantTree(world, tree.x, tree.y)).toBeNull();
    const road = { x: 12, y: 10, color: -1 };
    world.paving.plan.push(road);
    expect(canPlan(world, road, "grass")).toBe(true);
    expect(canPlan(world, road, "mud")).toBe(false);
    const protectedSites = [worker, machine, ...Object.values(TOWN_SQUARES), path, arm, tree, road,
      ...world.spots, { x: 2, y: 9 }, { x: 10, y: 0 }, { x: 10, y: 1 }, { x: 5, y: 3 }];
    for (const tile of protectedSites) expect(canPlan(world, tile, "field")).toBe(false);
    paintExpansion(state, world, protectedSites, "field");
    expect(state.plan).toHaveLength(0);
  });

  it("carries meadow mud to a planned shore and always leaves the natural pit free", () => {
    const meadow = freshMeadow();
    const world = newWorld(meadow);
    const state = readExpansion();
    const circuits = readCircuits();
    const pit = { x: 2, y: 9 };
    const beach = { x: 12, y: 10 };
    const worker = hire(world);
    paintExpansion(state, world, [pit, beach], "field");
    expect(state.plan).toHaveLength(1);
    expect(meadow).toMatchObject({ dirt: 0, mud: 0, flights: [] });
    state.enabled = true;
    stepExpansion(state, circuits, world, 1000);
    expect(worker.hauling).toBeFalsy();
    meadow.mud = 2;
    expect(stepExpansion(state, circuits, world, 0.1)).toBe(0);
    expect(worker.hauling).toBe(true);
    expect(terrainAt(world, beach.x, beach.y)).toBe("water");
    expect(stepExpansion(state, circuits, world, 100)).toBe(1);
    expect(plotAt(world, beach.x, beach.y)).toMatchObject({ stage: "wild", soil: 1 });
    expect(terrainAt(world, pit.x, pit.y)).toBe("mud");
    expect(meadow.mud).toBe(0);
  });

  it("keeps the common start switch active through the last road-only job", () => {
    const { world, state, circuits } = yard();
    world.paving.plan.push({ ...shore, color: -1 });
    paintExpansion(state, world, [shore], "grass");
    circuits.fill.grass = 1;
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 100)).toBe(1);
    expect(state.enabled).toBe(true);
    const saved = readExpansion(JSON.parse(JSON.stringify(state)));
    restoreExpansion(saved, world);
    expect(saved.enabled).toBe(true);
    expect(stepExpansion(saved, circuits, world, 7200)).toBe(0);
    expect(saved.enabled).toBe(true);
    world.paving.plan = [];
    stepExpansion(saved, circuits, world, 0.1);
    expect(saved.enabled).toBe(false);
    const empty = readExpansion({ enabled: true, plan: [] });
    restoreExpansion(empty, world);
    expect(empty.enabled).toBe(false);
  });
});
