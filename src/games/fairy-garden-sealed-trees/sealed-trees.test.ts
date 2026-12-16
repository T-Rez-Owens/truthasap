import { describe, expect, it } from "vitest";

import { replayUrl } from "./app";
import { DIG_COLS, HELIUM, ORE, SPARKLE, createDigRound } from "./dig";
import { destinations } from "./places";
import { newSave, parseSave } from "./save";
import {
  BOAT_METAL,
  BOAT_SECTIONS,
  BOAT_SPARKLES,
  METAL_MILESTONE,
  VISIT_SECONDS,
  addBlueprint,
  blueprintAt,
  canPlan,
  canStartBoat,
  carryRoom,
  depotTile,
  machineBuiltLand,
  metalRate,
  newSlice,
  parseSlice,
  planBox,
  pressBalloon,
  recordMetal,
  saveSlice,
  settleFriend,
  spotPart,
  startBoat,
  stepSlice,
  talkToFriend,
  tidyPlans,
  tinkerLevel,
  type SliceState,
} from "./slice";
import { GLOBE_TILES } from "./globe";
import { neighbors, newWorld, setLand, terrainAt, walkerCanEnter, type World } from "./world";

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

// Open water beside walkable ground, as close to the mine door as it gets.
function waterNearMine(world: World, slice = newSlice()): { x: number; y: number } {
  const depot = depotTile(world);
  let best: { x: number; y: number } | null = null;
  let bestDistance = Infinity;
  for (const { x, y } of GLOBE_TILES) {
    if (canPlan(slice, world, "land", x, y) !== "ok") continue;
    if (!neighbors(x, y).some((p) => walkerCanEnter(world, p.x, p.y))) continue;
    const distance = Math.abs(x - depot.x) + Math.abs(y - depot.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { x, y };
    }
  }
  if (!best) throw new Error("no open water next to land");
  return best;
}

function slipSpot(world: World, slice: SliceState): { x: number; y: number } {
  for (const { x, y } of GLOBE_TILES) if (canPlan(slice, world, "slip", x, y) === "ok") return { x, y };
  throw new Error("nowhere for a slip");
}

function meetPeka(slice: SliceState, visits: number): void {
  for (let i = 0; i < visits; i += 1) {
    slice.friend.wait = 0;
    talkToFriend(slice);
  }
}

function runSlice(slice: SliceState, world: World, stock: { metal: number }, seconds: number, step = 0.1): string[] {
  const kinds: string[] = [];
  for (let t = 0; t < seconds; t += step) {
    for (const event of stepSlice(slice, world, stock, step, () => 0.3)) kinds.push(event.kind);
  }
  return kinds;
}

describe("Sealed Trees blueprints on the v2.6.0 world", () => {
  it("starts Peka on ground she can walk on, next to the mine door", () => {
    for (const world of [newWorld(), newWorld()]) {
      const slice = newSlice();
      settleFriend(slice, world);
      expect(walkerCanEnter(world, Math.round(slice.friend.x), Math.round(slice.friend.y))).toBe(true);
    }
  });

  it("lays new land only on open water, and boat slips only on open ground", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    expect(terrainAt(world, water.x, water.y)).toBe("water");
    const ground = slipSpot(world, slice);
    expect(canPlan(slice, world, "land", ground.x, ground.y)).toBe("notWater");
    expect(canPlan(slice, world, "slip", water.x, water.y)).toBe("notGround");
    expect(addBlueprint(slice, world, "land", water.x, water.y)?.kind).toBe("land");
    expect(canPlan(slice, world, "land", water.x, water.y)).toBe("taken");
  });

  it("fills a dragged box with land blueprints, skipping tiles that aren't open water", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    const made = planBox(slice, world, { x: water.x - 1, y: water.y - 1 }, { x: water.x + 1, y: water.y + 1 });
    let open = 0;
    const empty = newSlice();
    for (let y = water.y - 1; y <= water.y + 1; y += 1) {
      for (let x = water.x - 1; x <= water.x + 1; x += 1) if (canPlan(empty, world, "land", x, y) === "ok") open += 1;
    }
    expect(made).toBe(open);
    expect(slice.blueprints.length).toBe(open);
  });

  it("never turns into land by itself", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    addBlueprint(slice, world, "land", water.x, water.y);
    slice.dirt = 10;
    runSlice(slice, world, { metal: 0 }, 60);
    expect(terrainAt(world, water.x, water.y)).toBe("water");
  });

  it("turns into raw dirt once Peka carries its dirt over from the mine door", () => {
    const world = newWorld();
    const slice = newSlice();
    settleFriend(slice, world);
    const water = waterNearMine(world);
    addBlueprint(slice, world, "land", water.x, water.y);
    meetPeka(slice, 1);
    slice.dirt = 1;
    const stock = { metal: 0 };
    runSlice(slice, world, stock, 90);
    expect(terrainAt(world, water.x, water.y)).toBe("water");
    expect(blueprintAt(slice, water.x, water.y)?.dirt).toBe(1);
    slice.dirt = 1;
    const events = runSlice(slice, world, stock, 90);
    expect(events).toContain("built");
    expect(terrainAt(world, water.x, water.y)).toBe("dirt");
    expect(blueprintAt(slice, water.x, water.y)).toBeUndefined();
  });

  it("builds a boat slip from dirt and metal, and keeps metal it didn't need", () => {
    const world = newWorld();
    const slice = newSlice();
    settleFriend(slice, world);
    const spot = slipSpot(world, slice);
    addBlueprint(slice, world, "slip", spot.x, spot.y);
    meetPeka(slice, 2);
    expect(carryRoom(slice.friend)).toBe(2);
    slice.dirt = 10;
    const stock = { metal: 20 };
    const events = runSlice(slice, world, stock, 600);
    expect(events).toContain("built");
    expect(slice.buildings).toEqual([{ id: 1, kind: "slip", x: spot.x, y: spot.y }]);
    expect(slice.dirt).toBe(6);
    expect(stock.metal).toBe(14);
  });

  it("counts a land blueprint as done when a machine's Add land fills it", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    addBlueprint(slice, world, "land", water.x, water.y);
    expect(machineBuiltLand(slice, water.x + 50, water.y)).toBe(false);
    expect(machineBuiltLand(slice, water.x, water.y)).toBe(true);
    expect(slice.blueprints).toEqual([]);
  });

  it("puts away blueprints whose water turned into land another way, and gives back the dirt", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    const plan = addBlueprint(slice, world, "land", water.x, water.y);
    if (!plan) throw new Error("no blueprint");
    plan.dirt = 1;
    setLand(world, { x: water.x, y: water.y, terrain: "grass", height: 0 });
    expect(tidyPlans(slice, world)).toBe(1);
    expect(slice.blueprints).toEqual([]);
    expect(slice.dirt).toBe(1);
  });
});

describe("Peka, the friend at the mine door", () => {
  it("grows one Tinkerer level each visit, once a minute, up to five", () => {
    const slice = newSlice();
    expect(tinkerLevel(slice.friend)).toBe(0);
    expect(talkToFriend(slice)).toEqual({ kind: "met", level: 1 });
    expect(talkToFriend(slice).kind).toBe("busy");
    slice.friend.wait = 0;
    expect(talkToFriend(slice)).toEqual({ kind: "grew", level: 2 });
    expect(slice.friend.wait).toBe(VISIT_SECONDS);
    meetPeka(slice, 5);
    expect(tinkerLevel(slice.friend)).toBe(5);
    slice.friend.wait = 0;
    expect(talkToFriend(slice).kind).toBe("max");
  });

  it("carries nothing until you've talked with her", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    addBlueprint(slice, world, "land", water.x, water.y);
    slice.dirt = 5;
    runSlice(slice, world, { metal: 0 }, 30);
    expect(slice.dirt).toBe(5);
  });

  it("has her own place by the mine in the garden's dock", () => {
    const actions = destinations(false, false).map((d) => d.action);
    expect(actions).toContain("peka");
    expect(actions).toContain("plans");
    expect(actions).not.toContain("boat");
    expect(destinations(true, true, true).map((d) => d.action)).toContain("boat");
  });
});

describe("the robot mine", () => {
  it("puts helium in the top rows and more metal ore near the bottom", () => {
    let topHelium = 0;
    let bottomHelium = 0;
    let topOre = 0;
    let bottomOre = 0;
    for (let seed = 0; seed < 30; seed += 1) {
      const dig = createDigRound(3, seeded(seed + 1));
      dig.cells.forEach((cell, index) => {
        const row = Math.floor(index / DIG_COLS);
        if (cell === HELIUM) {
          if (row <= 5) topHelium += 1;
          else bottomHelium += 1;
        }
        if (cell === ORE) {
          if (row <= 5) topOre += 1;
          else if (row >= 9) bottomOre += 1;
        }
      });
    }
    expect(topHelium).toBeGreaterThan(bottomHelium * 2);
    expect(bottomOre).toBeGreaterThan(topOre);
  });

  it("always has helium, metal and sparkles enough for every critter", () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const dig = createDigRound(1 + (seed % 8), seeded(seed + 7));
      const count = (kind: number) => dig.cells.filter((cell) => cell === kind).length;
      expect(count(HELIUM)).toBeGreaterThanOrEqual(dig.monsters.length);
      expect(count(ORE)).toBeGreaterThanOrEqual(dig.monsters.length);
      expect(count(SPARKLE)).toBeGreaterThanOrEqual(dig.monsters.length);
    }
  });

  it("presses a balloon from 1 helium, 1 metal and 1 sparkle", () => {
    const slice = newSlice();
    const stock = { metal: 1 };
    expect(pressBalloon(slice, stock)).toBe(false);
    slice.helium = 1;
    slice.sparkles = 2;
    expect(pressBalloon(slice, stock)).toBe(true);
    expect([slice.helium, slice.sparkles, stock.metal]).toEqual([0, 1, 0]);
    expect(pressBalloon(slice, stock)).toBe(false);
  });
});

describe("the boat build", () => {
  function readySlice(): SliceState {
    const slice = newSlice();
    slice.buildings.push({ id: 9, kind: "slip", x: 6, y: 6 });
    meetPeka(slice, 3);
    for (let i = 0; i < 12; i += 1) recordMetal(slice, 1);
    return slice;
  }

  it("needs a boat slip, a Tinkerer and steady metal before it starts", () => {
    const slice = newSlice();
    expect(canStartBoat(slice)).toBe("noSlip");
    slice.buildings.push({ id: 9, kind: "slip", x: 6, y: 6 });
    expect(canStartBoat(slice)).toBe("notMet");
    meetPeka(slice, 2);
    expect(canStartBoat(slice)).toBe("notTinkerer");
    meetPeka(slice, 1);
    expect(canStartBoat(slice)).toBe("slowMetal");
    for (let i = 0; i < 6; i += 1) recordMetal(slice, 1);
    expect(metalRate(slice)).toBe(METAL_MILESTONE);
    expect(canStartBoat(slice)).toBe("ok");
  });

  it("stalls when the parts run out, and carries on when more arrive", () => {
    const slice = readySlice();
    const world = newWorld();
    expect(startBoat(slice)).toBe("ok");
    const stock = { metal: 2 };
    slice.sparkles = 0;
    expect(runSlice(slice, world, stock, 30)).toContain("stalled");
    expect(slice.boat.stalled).toBe(true);
    stock.metal = 10;
    slice.sparkles = 10;
    expect(runSlice(slice, world, stock, 90)).toContain("sectionBuilt");
    expect(slice.boat.phase).toBe("inspect");
    expect(stock.metal).toBe(12 - BOAT_METAL);
    expect(slice.sparkles).toBe(10 - BOAT_SPARKLES);
  });

  it("asks you to spot each silly part against the blueprint before the next section", () => {
    const slice = readySlice();
    const world = newWorld();
    startBoat(slice);
    slice.sparkles = 99;
    runSlice(slice, world, { metal: 99 }, 70);
    expect(slice.boat.phase).toBe("inspect");
    const section = BOAT_SECTIONS[0];
    if (!section) throw new Error("no hull");
    const silly = section.parts.filter((part) => slice.boat.silly.includes(part.id));
    expect(silly.map((part) => spotPart(slice, part.x, part.y).kind)).toEqual(["found", "found", "sectionDone"]);
    expect(slice.boat.section).toBe(1);
  });
});

describe("saving Sealed Trees", () => {
  it("keeps blueprints, buildings, Peka's visits, the stock and the boat", () => {
    const world = newWorld();
    const slice = newSlice();
    const water = waterNearMine(world);
    addBlueprint(slice, world, "land", water.x, water.y);
    slice.buildings.push({ id: 7, kind: "slip", x: 6, y: 6 });
    meetPeka(slice, 3);
    slice.dirt = 4;
    slice.helium = 2;
    slice.boat.phase = "inspect";
    slice.boat.silly = ["hull", "stripe"];
    slice.boat.found = ["stripe"];
    const save = newSave();
    save.slice = slice;
    const back = parseSave(JSON.stringify({ ...save, slice: saveSlice(slice) })).slice;
    expect(back.blueprints.length).toBe(1);
    expect(back.buildings).toEqual([{ id: 7, kind: "slip", x: 6, y: 6 }]);
    expect(tinkerLevel(back.friend)).toBe(3);
    expect(back.helium).toBe(2);
    expect(back.boat.found).toEqual(["stripe"]);
    expect(parseSlice({ blueprints: [{ kind: "castle", x: 1, y: 1 }] }).blueprints).toEqual([]);
  });

  it("moves sparkles saved for the old balloon maker into the robot's stock", () => {
    const old = newSave() as unknown as Record<string, unknown>;
    delete old.slice;
    old.balloonParts = 2;
    expect(parseSave(JSON.stringify(old)).slice.sparkles).toBe(2);
  });

  it("remembers that Crabby's origin animation has played", () => {
    const save = newSave();
    expect(save.crabbyOriginSeen).toBe(false);
    save.crabbyOriginSeen = true;
    expect(parseSave(JSON.stringify(save)).crabbyOriginSeen).toBe(true);
    const older = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    delete older.crabbyOriginSeen;
    expect(parseSave(JSON.stringify(older)).crabbyOriginSeen).toBe(false);
  });

  it("gives each replay of Crabby's story its own address so it starts again", () => {
    expect(replayUrl("data:image/gif;base64,R0lG", 1)).toBe("data:image/gif;base64,R0lG");
    expect(replayUrl("data:image/gif;base64,R0lG", 2)).toBe("data:image/gif;play=2;base64,R0lG");
    expect(replayUrl("/assets/crabby.gif", 3)).toBe("/assets/crabby.gif?play=3");
    expect(replayUrl("", 4)).toBe("");
  });
});
