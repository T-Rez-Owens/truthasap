import { describe, expect, it } from "vitest";
import { freshMeadow } from "./meadow";
import {
  HIRE_FOOD, MEAL_INTERVAL, blanketAt, canPlaceBlanket, parsePicnic, picnicCapacity,
  picnicGuest, picnicGuests, picnicParty, placeBlanket, stepPicnic,
} from "./picnic";
import { loadWorld, parseWorld, saveWorld } from "./save";
import {
  indexOfTile, newWorld, plotAt, protectedTile, setLand, syncWalkers,
  terrainAt, walkerCanEnter, type World,
} from "./world";

const residents = [
  { id: 1, kind: "bunny", home: "emerald", level: 1 },
  { id: 2, kind: "piglet", home: "muddy", level: 1 },
  { id: 3, kind: "tinker", home: "mountain", level: 1 },
] as const;
const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));
const guests = (world: World) => picnicGuests(world).map(g => g.id);

function town() {
  const world = newWorld(freshMeadow());
  syncWalkers(world, residents, () => .5);
  return world;
}

describe("Pasture and picnic space", () => {
  it("starts with six spaces and requires both extra fields and seats to support more friends", () => {
    const world = newWorld(freshMeadow());
    expect(world.plots.size).toBe(6);
    expect(world.picnic.food).toBe(6 * HIRE_FOOD);
    expect(picnicCapacity(world)).toBe(6);
    expect(blanketAt(world, 7, 2)).toBe(true);
    expect(protectedTile(7, 2, world)).toBe(true);
    expect(blanketAt(world, 9, 1)).toBe(false);
    setLand(world, { x: 9, y: 1, height: 0, terrain: "field" });
    expect(picnicCapacity(world)).toBe(6);
    expect(canPlaceBlanket(world, 8, 2)).toBe(true);
    expect(placeBlanket(world, { x: 8, y: 2 })).toBeNull();
    expect(canPlaceBlanket(world, 8, 2)).toBe(false);
    expect(blanketAt(world, 8, 2)).toBe(true);
    expect(picnicCapacity(world)).toBe(7);
    expect(picnicCapacity(reload(world))).toBe(7);
    setLand(world, { x: 9, y: 1, height: 0, terrain: "dirt" });
    expect(picnicCapacity(world)).toBe(6);
  });

  it("preserves existing fields, buildings, water, grass, plans and blankets", () => {
    const world = newWorld(freshMeadow());
    world.planned.add(indexOfTile(8, 2));
    for (const [x, y] of [[7, 2], [10, 1], [5, 3], [30, 30], [8, 1], [8, 2]] as const) {
      expect(canPlaceBlanket(world, x, y)).toBe(false);
      expect(placeBlanket(world, { x, y })).toBeTruthy();
    }
    expect(world.picnic.blankets).toHaveLength(1);
    expect(terrainAt(world, 8, 1)).toBe("grass");
    expect(world.planned.has(indexOfTile(8, 2))).toBe(true);
  });

  it("keeps legacy builds in place and finds a free starter blanket on nearby ground", () => {
    const world = newWorld(freshMeadow());
    setLand(world, { x: 7, y: 2, terrain: "field", height: 0 });
    const loaded = loadWorld(parseWorld({ ...saveWorld(world), picnic: undefined }));
    expect(plotAt(loaded, 7, 2)).toBeDefined();
    expect(blanketAt(loaded, 7, 2)).toBe(false);
    expect(loaded.picnic.blankets).toHaveLength(1);
    const mat = loaded.picnic.blankets[0]!;
    expect(terrainAt(loaded, mat.x, mat.y)).toBe("dirt");
    expect(picnicCapacity(loaded)).toBe(6);
  });

  it("loads valid reclaimed dirt and cleans invalid coordinates without refilling an empty pantry", () => {
    const world = newWorld(freshMeadow());
    const p = { x: 12, y: -1 };
    setLand(world, { ...p, terrain: "dirt", height: 0 });
    expect(placeBlanket(world, p)).toBeNull();
    world.picnic.food = 0;
    const parsed = parsePicnic({
      food: 0, meals: -6, next: Infinity,
      blankets: [null, "a", p, p, { x: 7.2, y: 2 }, { x: 11, y: 1 }],
    }, world);
    expect(parsed).toEqual({ blankets: [p], food: 0, meals: 0, next: 6 });
    expect(reload(world).picnic).toEqual(world.picnic);
  });
});

describe("Picnic rotation", () => {
  it("walks real residents to each blanket and back, charging once per served table", () => {
    const world = town();
    expect(placeBlanket(world, { x: 8, y: 2 })).toBeNull();
    const before = structuredClone(world.walkers);
    stepPicnic(world, residents, 3);
    expect(guests(world)).toEqual([1, 2]);
    for (const v of picnicParty(world)!.visitors) {
      expect(v.path.at(-1)).toEqual(world.picnic.blankets[0]);
      expect(v.path.every(p => walkerCanEnter(world, p.x, p.y))).toBe(true);
    }
    expect(world.picnic.food).toBe(12);
    stepPicnic(world, residents, 3);
    expect(world.picnic).toMatchObject({ meals: 1, next: 45, food: 11 });
    stepPicnic(world, residents, 9);
    expect(picnicParty(world)!.visitors[0]!.path[0]).toEqual(world.picnic.blankets[0]);
    stepPicnic(world, residents, 3);
    expect(guests(world)).toEqual([]);
    stepPicnic(world, residents, 33);
    expect(guests(world)).toEqual([2, 3]);
    expect(picnicParty(world)!.mat).toEqual(world.picnic.blankets[1]);
    expect(world.picnic).toMatchObject({ meals: 2, food: 10 });
    expect(world.walkers).toEqual(before);
  });

  it("releases guests immediately for work or merges and never charges for absent friends", () => {
    const world = town();
    stepPicnic(world, residents, 3);
    world.walkers[0]!.hauling = true;
    world.walkers[1]!.digging = true;
    world.walkers[2]!.project = 0;
    stepPicnic(world, residents, 3);
    expect(guests(world)).toEqual([]);
    expect(world.picnic.food).toBe(12);
    world.walkers[1]!.digging = false;
    world.rockCarrier = 2;
    stepPicnic(world, residents, MEAL_INTERVAL);
    expect(world.picnic.food).toBe(12);
    world.rockCarrier = null;
    stepPicnic(world, residents, MEAL_INTERVAL);
    expect(picnicGuest(world, 2)).toBe(true);
    syncWalkers(world, residents.slice(2));
    stepPicnic(world, residents, .1);
    expect(picnicGuest(world, 2)).toBe(false);
    stepPicnic(world, [], MEAL_INTERVAL);
    expect(world.picnic.food).toBe(11);
  });

  it("persists the countdown between meals, even with no food left", () => {
    const world = town();
    world.picnic.food = 1;
    stepPicnic(world, residents, 10);
    const loaded = reload(world);
    syncWalkers(loaded, residents, () => .5);
    expect(loaded.picnic).toMatchObject({ meals: 1, next: 41, food: 0 });
    stepPicnic(loaded, residents, 41);
    expect(guests(loaded)).toEqual([]);
    expect(loaded.picnic).toMatchObject({ meals: 1, next: 45, food: 0 });
    loaded.picnic.food = 1;
    stepPicnic(loaded, residents, MEAL_INTERVAL);
    expect(guests(loaded)).toEqual([2, 3]);
    expect(loaded.picnic.food).toBe(0);
  });

  it("skips an unreachable table and preserves rotation across large time steps", () => {
    const a = town(), b = town();
    for (const world of [a, b]) {
      const stranded = { x: 16, y: 16 };
      setLand(world, { ...stranded, terrain: "dirt", height: 0 });
      expect(placeBlanket(world, stranded)).toBeNull();
    }
    stepPicnic(a, residents, 51);
    for (let i = 0; i < 51; i++) stepPicnic(b, residents, 1);
    expect(a.picnic).toEqual(b.picnic);
    expect(a.picnic.meals).toBe(2);
    expect(picnicParty(a)).toEqual(picnicParty(b));
    expect(picnicParty(a)!.mat).toEqual(a.picnic.blankets[0]);
  });
});
