import { describe, expect, it } from "vitest";
import { inReach, placeBelt } from "./belts";
import { planArea } from "./blueprints";
import { readExpansion } from "./expansion";
import { ISLES, regionIndex } from "./geography";
import { connectGardens } from "./passages";
import { layoutAt, queueLayout, suggestArm, suggestLayout } from "./layout-guide";
import { freshMeadow } from "./meadow";
import { inLane } from "./road-traffic";
import { newSave } from "./save";
import { ship } from "./shipping";
import { NO_BOOSTS, gemFields, indexOfTile, newWorld, plotAt, setLand, stepWorld, syncWalkers, terrainAt } from "./world";

describe("machine layout lesson", () => {
  it("keeps layout and belt suggestions on the visited island, even with easier options back home", () => {
    const save = newSave();
    const world = newWorld();
    for (const index of ISLES.keys()) Object.assign(save.atlas.routes[index]!, { unlocked: true, trips: 1 });
    connectGardens(save.atlas, world);
    for (const index of ISLES.keys()) {
      world.activeIsland = index;
      const arm = suggestArm(save.expansion, world)!;
      expect(regionIndex(arm.center.x, arm.center.y)).toBe(index);
      const site = suggestLayout(save.expansion, world)!;
      expect(regionIndex(site.center.x, site.center.y)).toBe(index);
      world.activeIsland = -1;
      expect(queueLayout(save.expansion, world, site)).toBe(false);
      world.activeIsland = index;
      expect(queueLayout(save.expansion, world, site)).toBe(true);
    }
  });

  it("shows the same harvesting reach that a real arm uses on either axis", () => {
    for (const vertical of [false, true]) {
      const { lane, fields } = layoutAt({ x: 2, y: 3 }, vertical);
      expect(lane.map(arm => fields.filter(p => inReach(arm, p)).length)).toEqual([4, 6, 4]);
    }
  });

  it("queues only fields before Blue and keeps the center clear", () => {
    const world = newWorld(freshMeadow());
    const state = readExpansion();
    const site = suggestLayout(state, world)!;
    expect(site).toBeDefined();
    expect(state.plan).toHaveLength(0);
    expect(queueLayout(state, world, site)).toBe(true);
    expect(state.plan).toHaveLength(6);
    expect(world.paving.plan).toHaveLength(0);
    expect(site.lane.every(p => !world.planned.has(indexOfTile(p.x, p.y)))).toBe(true);
    expect(state.enabled).toBe(false);
  });

  it("recommends real uncovered crops, respecting both active arms and pending builds", () => {
    const world = newWorld();
    const state = readExpansion();
    const site = suggestArm(state, world)!;
    expect(site.fields).toHaveLength(6);
    expect(site.fields.every(p => inReach(site.center, p))).toBe(true);
    expect(placeBelt(world, "gem", site.center.x, site.center.y)).toBeNull();
    expect(suggestArm(state, world)).toBeUndefined();
    world.belts[0]!.build = 1;
    expect(suggestArm(state, world)).toBeUndefined();
    world.belts[0]!.draining = true;
    expect(suggestArm(state, world)!.fields.length).toBeGreaterThan(0);
  });

  it("uses the normal deliveries and leaves all six plots reachable from a Pink lane", () => {
    const save = newSave();
    const world = newWorld(freshMeadow());
    world.meadow!.blue = true;
    world.traffic.color = 0;
    save.circuits.rules[0]!.ground = save.circuits.ground = 10;
    save.circuits.fill.field = 12;
    save.metal = 3;
    syncWalkers(world, [
      { id: 1, kind: "piglet", home: "muddy", level: 1 },
      { id: 2, kind: "tinker", home: "mountain", level: 1 },
    ], () => 0);
    const site = suggestLayout(save.expansion, world)!;
    expect(site).toBeDefined();
    expect(queueLayout(save.expansion, world, site)).toBe(true);
    expect(world.paving.plan).toHaveLength(3);
    expect(world.paths.size).toBe(0);
    expect(site.fields.every(p => !plotAt(world, p.x, p.y))).toBe(true);
    expect(save.metal).toBe(3);
    expect(save.circuits.fill.field).toBe(12);
    save.expansion.enabled = true;
    const tick = () => stepWorld(world, { drivers: [], dwarfs: 1 }, NO_BOOSTS, .2, 40, () => .5);
    for (let i = 0; i < 900 && save.expansion.enabled; i++) {
      tick();
      ship(save, world, save, .2);
    }
    expect(world.paving.built).toBe(3);
    expect(save.expansion.built).toBe(6);
    expect(save.metal).toBe(0);
    expect(save.circuits.fill.field).toBe(0);
    expect(site.fields.every(p => inLane(world, p.x, p.y) && !!plotAt(world, p.x, p.y))).toBe(true);
    expect(placeBelt(world, "gem", site.center.x, site.center.y)).toBeNull();
    for (let i = 0; i < 180 && !gemFields(world).arms.length; i++) tick();
    expect(site.fields.every(p => gemFields(world).covered.has(plotAt(world, p.x, p.y)!))).toBe(true);
  });

  it("never replaces a player plan, even if it changes after preview", () => {
    const world = newWorld();
    const state = readExpansion();
    const site = suggestLayout(state, world)!;
    planArea(state, world, [site.center], "mud");
    state.enabled = true;
    expect(queueLayout(state, world, site)).toBe(false);
    expect(state.enabled).toBe(true);
    expect(state.plan).toMatchObject([{ ...site.center, terrain: "mud" }]);
    expect(world.paving.plan).toHaveLength(0);
    const next = suggestLayout(state, world);
    if (next) expect([...next.lane, ...next.fields]).not.toContainEqual(site.center);
  });

  it("rejects isolated strips even with room for all nine tiles", () => {
    const world = newWorld();
    const site = layoutAt({ x: -10, y: -9 }, true);
    for (const p of [...site.lane, ...site.ends, ...site.fields]) {
      setLand(world, { ...p, terrain: "dirt", height: 0 });
    }
    expect(queueLayout(readExpansion(), world, site)).toBe(false);
    expect(terrainAt(world, -10, -9)).toBe("dirt");
    expect(world.paving.plan).toHaveLength(0);
  });
});
