import { describe, expect, it } from "vitest";
import { advanceBelts, loadBelt, placeBelt } from "./belts";
import { beside } from "./delivery";
import { coastStrip, expansionCoast, paintExpansion, readExpansion, restoreExpansion, stepExpansion } from "./expansion";
import { transferGems } from "./haul";
import { freshMeadow, launchMud, restoreMudHaul, stepSplashes } from "./meadow";
import { paintPaving, stepPaving } from "./paving";
import { roadAt } from "./roads";
import { loadWorld, newSave, parseSave, parseWorld, saveWorld } from "./save";
import { canPlan, depotTile, newSlice, settleFriend } from "./slice";
import {
  BUILDINGS, makeMachine, newWorld, setBuildingSite, syncWalkers, terrainAt, type World, type WorldEvent,
} from "./world";

const pig = { id: 2, home: "muddy", kind: "piglet", level: 1 } as const;
const site = { x: 8, y: 8 };
const pickup = { x: 8, y: 7 };
const reload = (world: World) => loadWorld(parseWorld(JSON.parse(JSON.stringify(saveWorld(world)))));

describe("Dragonling deliveries", () => {
  it("keeps Peka and a saved mountain haul at the relocated mine", () => {
    const world = newWorld(freshMeadow());
    const slice = newSlice();
    setBuildingSite(world, "mine", site);
    settleFriend(slice, world);
    expect(slice.friend).toMatchObject(depotTile(world));
    expect(beside(slice.friend, site)).toBe(true);
    expect(canPlan(slice, world, "slip", site.x, site.y)).toBe("notGround");

    syncWalkers(world, [pig], () => 0.5);
    world.meadow!.mud = 3;
    expect(launchMud(world, "mountain")).toEqual(site);
    const restored = reload(world);
    expect(restored.meadow?.haul?.to).toEqual(site);
    syncWalkers(restored, [pig]);
    restoreMudHaul(restored);
    const events: WorldEvent[] = [];
    stepSplashes(restored, 20, events);
    expect(events).toEqual([{ kind: "splash", walker: pig.id, ...site }]);
    expect(restored.meadow).toMatchObject({ depth: 2, mud: 0 });
  });

  it("sends belt cargo and truck loads to the new gem pit exactly once", () => {
    const world = newWorld();
    setBuildingSite(world, "pit", site);
    expect(placeBelt(world, "gem", pickup.x, pickup.y)).toBeNull();
    const belt = world.belts[0]!;
    belt.build = 1;
    loadBelt(belt, pickup, { gems: [1] }, []);
    const restored = reload(world);
    expect(restored.belts[0]?.path.at(-1)).toEqual(site);
    const events: WorldEvent[] = [];
    advanceBelts(restored, 5, 10, events);
    advanceBelts(restored, 5, 10, events);
    const truck = makeMachine(restored, "truck", site.x - 1, site.y);
    truck.gems.push(2);
    expect(transferGems(restored, truck, 10, events)).toBe(true);
    expect(truck.gems).toEqual([]);
    expect(events).toEqual([1, 2].map(gem => ({ kind: "harvest", ...site, gems: [gem], food: 0 })));
  });

  it("validates the saved pickup against the moved shed and keeps the coast available", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    setBuildingSite(world, "shed", site);
    syncWalkers(world, [pig], () => 0.5);
    const field = { x: 12, y: 10 };
    paintExpansion(save.expansion, world, [field], "field");
    save.expansion.enabled = true;
    world.meadow!.mud = 2;
    stepExpansion(save.expansion, save.circuits, world, 0.1);
    expect(beside(save.expansion.job!.pickup, site)).toBe(true);
    expect(readExpansion(save.expansion, newWorld()).job).toBeUndefined();
    save.world = saveWorld(world);
    const copy = parseSave(JSON.stringify(save));
    expect(copy.expansion.job).toEqual(save.expansion.job);
    const restored = loadWorld(copy.world);
    syncWalkers(restored, [pig]);
    restoreExpansion(copy.expansion, restored);
    expect(stepExpansion(copy.expansion, copy.circuits, restored, 20)).toBe(1);
    expect(terrainAt(restored, field.x, field.y)).toBe("field");
    expect(restored.meadow!.mud).toBe(0);
    expect(coastStrip(copy.expansion, expansionCoast(restored), "mud", restored)).toHaveLength(8);
  });

  it("persists a new road plan on dirt freed by burning the workshop", () => {
    const world = newWorld();
    setBuildingSite(world, "workshop", null);
    const road = { ...BUILDINGS.workshop, color: -1 };
    paintPaving(world, [road], road.color);
    const restored = reload(world);
    expect(restored.paving.plan).toEqual([road]);
    syncWalkers(restored, [{ id: 9, home: "mountain", level: 1 }], () => 0);
    expect(stepPaving(restored, { metal: 1 }, 20)).toBe(1);
    expect(roadAt(restored, road.x, road.y)).toBe(true);
  });
});
