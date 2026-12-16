import { describe, expect, it } from "vitest";
import { grindOne, readCircuits, routeGem } from "./circuits";
import {
  EXPANSION_GOAL, SECONDS_PER_TILE, coastStrip, expansionCoast, nextExpansion,
  paintExpansion, readExpansion, stepExpansion,
} from "./expansion";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { COLS, ROWS, makeMachine, newWorld, plotAt, setLand, shapeLand, terrainAt } from "./world";

const shore = { x: 16, y: 10 };
const farther = { x: 17, y: 10 };
const distant = { x: 18, y: 10 };
const tick = SECONDS_PER_TILE;

function yard() {
  const world = newWorld();
  const state = readExpansion();
  const circuits = readCircuits();
  circuits.rules[1]!.share = 100;
  for (let i = 0; i < EXPANSION_GOAL; i++) routeGem(circuits, [], 1, 0);
  return { world, state, circuits };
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
    expect(stepExpansion(state, circuits, world, tick - 0.25)).toBe(0);
    expect(stepExpansion(state, circuits, world, 0.25)).toBe(1);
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
    expect(state.elapsed).toBe(0);
    paintExpansion(state, world, [shore], "grass");
    expect(state.enabled).toBe(false);
    state.enabled = true;
    circuits.fill.grass = 2;
    state.reserve = 2;
    expect(nextExpansion(state, circuits, expansionCoast(world)).short).toBe("grass");
    expect(stepExpansion(state, circuits, world, tick)).toBe(0);
    circuits.fill.grass++;
    expect(stepExpansion(state, circuits, world, tick)).toBe(1);
    expect(circuits.fill.grass).toBe(2);
    expect(stepExpansion(state, circuits, world, 7200)).toBe(2);
    expect(world.land.size).toBe(3);
    expect(terrainAt(world, distant.x, distant.y)).toBe("field");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL - 4);
    expect(stepExpansion(state, circuits, world, 7200)).toBe(0);
  });

  it("ignores isolated land and occupied sites, and preserves manual work without double charging", () => {
    const { world, state, circuits } = yard();
    setLand(world, { x: 21, y: 21, terrain: "grass", height: 0 });
    const island = { x: 22, y: 21 };
    const busy = { x: 16, y: 9 };
    const machine = makeMachine(world, "tiller", 15, 10);
    machine.auto = false;
    paintExpansion(state, world, [shore, island, busy, { x: 5, y: 4 }, { x: 15, y: 10 }], "field");
    expect(state.plan).toHaveLength(3);
    expect(shapeLand(world, machine, "extend", shore.x, shore.y)).toBeNull();
    world.piles.push({ ...busy, gems: [1] });
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, tick)).toBe(0);
    expect(state.plan).toHaveLength(2);
    expect(terrainAt(world, shore.x, shore.y)).toBe("grass");
    expect(terrainAt(world, island.x, island.y)).toBe("water");
    expect(circuits.fill.field).toBe(EXPANSION_GOAL);
    world.piles = [];
    expect(stepExpansion(state, circuits, world, tick)).toBe(1);
    expect(plotAt(world, busy.x, busy.y)).toBeDefined();
  });

  it("lets affordable jobs run behind an unfunded job and persists mid-cycle", () => {
    const { world, state, circuits } = yard();
    const mud = { x: 16, y: 9 };
    paintExpansion(state, world, [mud], "mud");
    paintExpansion(state, world, [shore], "field");
    state.enabled = true;
    expect(stepExpansion(state, circuits, world, 1.5 * tick)).toBe(1);
    const saved = JSON.parse(JSON.stringify({ state, circuits, world: saveWorld(world) }));
    const resume = readExpansion(saved.state);
    const stock = readCircuits(saved.circuits);
    const land = loadWorld(parseWorld(saved.world));
    expect(plotAt(land, shore.x, shore.y)).toBeDefined();
    expect(grindOne(stock, [0, 0, 0, 0, 1], 4)).toBe(true);
    expect(stepExpansion(resume, stock, land, tick / 2)).toBe(1);
    expect(terrainAt(land, mud.x, mud.y)).toBe("mud");
    expect(stock.fill.mud).toBe(0);
    expect(resume.built).toBe(2);
    expect(resume.enabled).toBe(false);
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

  it("rejects malformed and duplicate orders, protected ground and map overflows", () => {
    const site = { ...shore, terrain: "grass" };
    const state = readExpansion({
      plan: [site, site, null, {}, { ...site, terrain: "lava" }, { ...site, x: -1 }, { ...site, x: COLS },
        { ...site, y: ROWS }, { ...site, y: 10.5 }, { ...site, x: 5, y: 3 }],
      reserve: -1, built: Infinity, elapsed: 200, enabled: "true",
    });
    expect(state).toEqual({ plan: [site], enabled: false, elapsed: 0, built: 0, reserve: 0 });
    expect(readExpansion({ enabled: true })).toEqual(readExpansion());
  });
});
