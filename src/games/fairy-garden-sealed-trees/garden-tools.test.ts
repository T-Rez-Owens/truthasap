import { describe, expect, it } from "vitest";
import { gardenSite, gardenSuggestions, prepareGarden } from "./garden-tools";
import { freshMeadow } from "./meadow";
import { picnicCapacity } from "./picnic";
import { loadWorld, parseWorld, saveWorld } from "./save";
import { addBlueprint, newSlice, stepSlice, talkToFriend } from "./slice";
import { COLS, ROWS, indexOfTile, newWorld, plotAt, terrainAt, tileAtIndex } from "./world";

const tiles = Array.from({ length: COLS * ROWS }, (_, i) => tileAtIndex(i));
const center = { x: 8, y: 2 };

describe("Hand tools on the first island", () => {
  it("makes a clearing, lays another blanket and grows grass without buying a machine", () => {
    const world = newWorld(freshMeadow());
    const slice = newSlice();
    const food = world.picnic.food;
    const clearing = gardenSuggestions(world, slice, "dirt", tiles, center)[0]!;
    expect(clearing).toBeDefined();
    expect(prepareGarden(world, slice, "dirt", clearing)).toBeNull();
    expect(world.picnic.food).toBe(food + 2);
    expect(prepareGarden(world, slice, "blanket", clearing)).toBeNull();
    expect(picnicCapacity(world)).toBe(6);
    expect(prepareGarden(world, slice, "field", clearing)).toBeTruthy();
    for (let i = 0; i < 6; i++) {
      const plot = gardenSuggestions(world, slice, "field", tiles, center)[0]!;
      expect(plot).toBeDefined();
      expect(prepareGarden(world, slice, "field", plot)).toBeNull();
      expect(plotAt(world, plot.x, plot.y)?.stage).toBe("growing");
      expect(prepareGarden(world, slice, "field", plot)).toBeTruthy();
    }
    expect(picnicCapacity(world)).toBe(12);
    expect(picnicCapacity(loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world))))))).toBe(12);
  });

  it("does not replace a new blueprint or take an occupied picnic seat", () => {
    const world = newWorld(freshMeadow());
    const slice = newSlice();
    const next = gardenSuggestions(world, slice, "blanket", tiles, center)[0]!;
    expect(next).toBeDefined();
    world.planned.add(indexOfTile(next.x, next.y));
    expect(prepareGarden(world, slice, "blanket", next)).toBeTruthy();
    const slipTile = tiles.find(tile => gardenSite(world, slice, "field", tile) && addBlueprint(slice, world, "slip", tile.x, tile.y));
    expect(slipTile).toBeDefined();
    expect(prepareGarden(world, slice, "field", slipTile!)).toBeTruthy();
    expect(world.plots.size).toBe(6);
    expect(prepareGarden(world, slice, "blanket", world.picnic.blankets[0]!)).toBeTruthy();
  });

  it("plans a reachable shore and waits for Peka and both dirt deliveries", () => {
    const world = newWorld(freshMeadow());
    const slice = newSlice();
    const tile = gardenSuggestions(world, slice, "shore", tiles, center)[0]!;
    expect(tile).toBeDefined();
    expect(prepareGarden(world, slice, "shore", tile)).toBeNull();
    expect(terrainAt(world, tile.x, tile.y)).toBe("water");
    talkToFriend(slice);
    slice.dirt = 2;
    const stock = { metal: 0 };
    for (let i = 0; i < 600; i++) stepSlice(slice, world, stock, .1);
    expect(terrainAt(world, tile.x, tile.y)).toBe("dirt");
    expect(prepareGarden(world, slice, "blanket", tile)).toBeNull();
  });
});
