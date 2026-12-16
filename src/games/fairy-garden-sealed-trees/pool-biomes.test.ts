import { describe, expect, it } from "vitest";
import { findCreatureKind } from "./creatures";
import { addGem, createPit, dropGem, gemRadius, splashPit, stepPit, type Pit } from "./gem-pit";
import { MAX_EMPTY_BALLOONS, PARTS_PER_BALLOON } from "./monsters";
import { GEM_LADDER } from "./palette";
import { MEET_RADIUS, meetCreature, poolBiomes } from "./pool-biomes";
import { loadWorld, newSave } from "./save";
import { newWorld } from "./world";

function seed(pit: Pit, level: number, depth = pit.height, count = 4) {
  const gap = 2 * gemRadius(level) + 16;
  return Array.from({ length: count }, (_, i) => addGem(pit, level,
    pit.width / 2 + gap * (i - (count - 1) / 2), depth - gemRadius(level)));
}

describe("Gem pool habitats", () => {
  it("finds seven distinct species in real bands, ordered by depth instead of gem value", () => {
    const pit = createPit(316, 640);
    for (let level = 0; level < GEM_LADDER.length; level++) seed(pit, level, 620 - level * 85);
    const before = structuredClone(pit);
    const layers = poolBiomes(pit);
    expect(layers.map(b => b.level)).toEqual([6, 5, 4, 3, 2, 1, 0]);
    expect(new Set(layers.map(b => b.name)).size).toBe(7);
    expect(new Set(layers.map(b => b.creature)).size).toBe(7);
    for (const b of layers) {
      expect(findCreatureKind(b.creature).id).toBe(b.creature);
      expect(b.count).toBe(4);
      expect(b.x).toBeCloseTo(158);
      expect(b.bottom).toBeCloseTo(620 - b.level * 85);
      expect(b.y).toBeCloseTo(b.bottom - gemRadius(b.level));
      expect(b.top).toBeCloseTo(b.y - gemRadius(b.level));
    }
    expect(pit).toEqual(before);
  });

  it("lets every color settle into a live band without requiring a match that would merge", () => {
    for (let level = 0; level < GEM_LADDER.length; level++) {
      const pit = createPit(316, 240);
      const centers = seed(pit, level).map(g => g.x);
      pit.gems.length = 0;
      for (const x of centers) dropGem(pit, level, x);
      expect(poolBiomes(pit)).toEqual([]);
      for (let i = 0; i < 90; i++) stepPit(pit, 1 / 60);
      expect(poolBiomes(pit)).toMatchObject([{ level, count: 4 }]);
      splashPit(pit, 1, () => .5);
      expect(poolBiomes(pit)).toEqual([]);
    }
  });

  it("rejects sparse pairs and scattered depths, and follows a sloping layer as gems move", () => {
    const pit = createPit(316, 240);
    const row = seed(pit, 0, 205);
    row[0]!.x = 20;
    row[1]!.x = 60;
    row[2]!.x = 250;
    row[3]!.x = 290;
    expect(poolBiomes(pit)).toEqual([]);
    row.forEach((g, i) => { g.x = 60 + i * 48; g.y = 48 + i * 55; });
    expect(poolBiomes(pit)).toEqual([]);
    row.forEach((g, i) => { g.y = 104 + 7 * i; });
    expect(poolBiomes(pit)).toMatchObject([{ level: 0, count: 4, top: 90, bottom: 139, x: 132, y: 114.5 }]);
    row[0]!.level = 1;
    expect(poolBiomes(pit)).toEqual([]);
  });

  it("selects the strongest concentration and spends the two nearest gems from that band alone", () => {
    const pit = createPit(316, 240);
    const save = newSave(), world = loadWorld(save.world);
    const upper = seed(pit, 0, 60, 5);
    const lower = seed(pit, 0, 210);
    const yellow = addGem(pit, 2, 158, 110);
    const [b] = poolBiomes(pit);
    expect(b).toMatchObject({ level: 0, count: 5, bottom: 60 });
    expect(meetCreature(pit, save, world, 0, 158, 190)).toBeNull();
    expect(meetCreature(pit, save, world, 0, b!.x, b!.y)).toContain("+4 food");
    expect(pit.gems).toEqual([upper[0], upper[3], upper[4], ...lower, yellow]);
    expect(poolBiomes(pit)).toMatchObject([{ level: 0, count: 4, bottom: 210 }]);
    expect(meetCreature(pit, save, world, 0, b!.x, b!.y)).toBeNull();
  });

  it("rechecks proximity and the live layer after a merge, without spending on failure", () => {
    const pit = createPit(316, 240);
    const save = newSave(), world = loadWorld(save.world);
    const row = seed(pit, 3);
    const [b] = poolBiomes(pit);
    const metal = save.metal;
    expect(meetCreature(pit, save, world, 3, b!.x + MEET_RADIUS + 1, b!.y)).toBeNull();
    expect(meetCreature(pit, save, world, 3, NaN, b!.y)).toBeNull();
    expect(meetCreature(pit, save, world, 8, b!.x, b!.y)).toBeNull();
    expect(pit.gems).toHaveLength(4);
    row.forEach((g, i) => { g.x = 60 + i * 2 * g.r; });
    expect(stepPit(pit, 1 / 60)).toMatchObject([{ kind: "merge", level: 4 }]);
    expect(meetCreature(pit, save, world, 3, b!.x, b!.y)).toBeNull();
    expect(save.metal).toBe(metal);
    expect(pit.gems).toHaveLength(1);
  });

  it("credits each reward once to its actual store, with helium going to the robot's stock", () => {
    const save = newSave(), world = loadWorld(save.world);
    const pit = createPit(316, 240);
    const food = world.picnic.food, metal = save.metal, balloons = save.emptyBalloons;
    for (let level = 0; level < GEM_LADDER.length; level++) {
      pit.gems.length = 0;
      seed(pit, level);
      const b = poolBiomes(pit)[0]!;
      const trade = () => meetCreature(pit, save, world, level, b.x - MEET_RADIUS, b.y);
      expect(trade()).toContain(b.reward);
      expect(pit.gems).toHaveLength(2);
      expect(trade()).toBeNull();
    }
    expect(world.picnic.food).toBe(food + 4);
    expect(world.meadow!.dirt).toBe(2);
    expect(world.wood).toBe(3);
    expect(save.metal).toBe(metal + 3);
    expect(save.emptyBalloons).toBe(balloons);
    expect(save.slice.helium).toBe(PARTS_PER_BALLOON);
    expect(world.plans).toBe(3);
    expect(pit.wishStars).toBe(1);
  });

  it("keeps helium in the robot's stock and declines a dirt trade when the destination is absent", () => {
    const save = newSave(), world = newWorld();
    save.emptyBalloons = MAX_EMPTY_BALLOONS;
    const pit = createPit(316, 240);
    seed(pit, 4);
    seed(pit, 1, 100);
    expect(meetCreature(pit, save, world, 1, 158, 100)).toBeNull();
    expect(pit.gems).toHaveLength(8);
    expect(meetCreature(pit, save, world, 4, 158, 215)).toContain("helium");
    expect(save.emptyBalloons).toBe(MAX_EMPTY_BALLOONS);
    expect(save.slice.helium).toBe(PARTS_PER_BALLOON);
  });
});
