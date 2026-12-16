import { describe, expect, it } from "vitest";
import { ISLAND_TRIPS, PORTS } from "./atlas";
import { placeBelt } from "./belts";
import { ISLES, regionIndex } from "./geography";
import { islandGuideState } from "./island-guide";
import { suggestArm } from "./layout-guide";
import { connectGardens } from "./passages";
import { buildRoad } from "./roads";
import { loadWorld, newSave } from "./save";
import { spreadSoil } from "./soil";
import { handWork, makeMachine, neighbors, type World } from "./world";

const crops = (world: World, i: number) => [...world.plots.values()].filter(p => regionIndex(p.x, p.y) === i);
function arrive(i: number) {
  const save = newSave();
  const world = loadWorld(save.world);
  world.meadow!.blue = true;
  const route = save.atlas.routes[i]!;
  Object.assign(route, { trips: 1, unlocked: true, auto: true });
  connectGardens(save.atlas, world);
  world.activeIsland = i;
  const progress = () => islandGuideState(world, save, i)!;
  return { save, world, route, progress };
}

describe("island guides", () => {
  it("introduces five teachers and counts only grazing plots at each destination", () => {
    const save = newSave();
    const world = loadWorld(save.world);
    const teachers = new Set<string>();
    const lessons = new Set<string>();
    for (const i of ISLES.keys()) {
      const read = () => islandGuideState(world, save, i);
      expect(read()).toBeUndefined();
      Object.assign(save.atlas.routes[i]!, { trips: 1, unlocked: true });
      connectGardens(save.atlas, world);
      const state = read()!;
      teachers.add(state.teacher.id);
      lessons.add(state.task.title);
      expect(state.name).toBe(PORTS[i]!.name);
      expect(state.native).toBe(crops(world, i).length);
      expect(state.native).toBeGreaterThan(0);
      expect(state.ready).toBeGreaterThan(0);
      expect(state.harvested).toBe(false);
      const grass = crops(world, i).find(p => p.stage === "ripe")!;
      expect(handWork(world, grass.x, grass.y, 8).result).toBe("harvest");
      expect(read()!.harvested).toBe(true);
      expect(read()!.ready).toBe(state.ready - 1);
    }
    expect(teachers.size).toBe(5);
    expect(lessons.size).toBe(5);
    expect(islandGuideState(world, save, -1)).toBeUndefined();
  });

  it("waits for a connected and wired gem arm before completing Otter’s lesson", () => {
    const { save, world, progress } = arrive(0);
    const here = suggestArm(save.expansion, world)!;
    expect(placeBelt(world, "gem", here.center.x, here.center.y)).toBeNull();
    expect(progress().task.done).toBe(false);
    world.belts[0]!.build = 1;
    expect(progress().wired).toBe(here.fields.length);
    expect(progress().task.done).toBe(true);
    world.belts[0]!.draining = true;
    expect(progress().task.done).toBe(false);
  });

  it("measures reach of a gem road and the actual local soil palette", () => {
    const copper = arrive(1);
    const beside = crops(copper.world, 1).flatMap(p => neighbors(p.x, p.y))
      .find(p => buildRoad(copper.world, p.x, p.y) === null)!;
    expect(copper.progress().task.done).toBe(false);
    expect(buildRoad(copper.world, beside.x, beside.y, 0)).toBeNull();
    expect(copper.progress().task.done).toBe(true);
    const { save, world, progress } = arrive(2);
    expect(progress().task.done).toBe(false);
    save.circuits.rules[0]!.ground = 1;
    expect(spreadSoil(save, world, crops(world, 2), 0)).toBe(1);
    expect(progress().task.done).toBe(true);
  });

  it("only credits local Auto workers with real drivers", () => {
    const { world, progress } = arrive(3);
    const { x, y } = ISLES[3]!;
    makeMachine(world, "tiller", 6, 5).driver = 2;
    makeMachine(world, "spreader", x, y).driver = 1;
    expect(progress().task.done).toBe(false);
    const tiller = makeMachine(world, "tiller", x, y + 1);
    expect(progress().task.done).toBe(false);
    tiller.driver = 2;
    expect(progress().task.done).toBe(true);
    tiller.auto = false;
    expect(progress().task.done).toBe(false);
  });

  it("distinguishes the optional six-field challenge from opening Space", () => {
    const { save, world, route, progress } = arrive(4);
    route.trips = ISLAND_TRIPS;
    expect(progress().unlocked).toBe(false);
    const grass = crops(world, 4).find(p => p.stage === "ripe")!;
    handWork(world, grass.x, grass.y, 8);
    connectGardens(save.atlas, world);
    expect(progress().unlocked).toBe(true);
    expect(progress().task.done).toBe(false);
  });
});
