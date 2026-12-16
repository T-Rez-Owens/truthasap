import { describe, expect, it } from "vitest";
import { PORTS, openRoute, readAtlas, stepAtlas } from "./atlas";
import { chartRoute } from "./atlas-art";
import { freshMeadow, recordPeaches } from "./meadow";
import { planetIslands, planetStatus } from "./planet";
import { newWorld, setLand, syncWalkers, terrainAt } from "./world";
import { connectGardens, stepProjects } from "./passages";
import { shoreEnds } from "./crossings-art";
import { ISLES, regionIndex } from "./geography";
import { globePoint } from "./globe";

describe("Planet overview", () => {
  it("keeps only home and the five terrestrial ports clickable throughout a spin", () => {
    for (let i = 0; i < 72; i++) {
      const hits = planetIslands(i * Math.PI / 36);
      expect(hits.map(h => h.index)).toEqual([-1, 0, 1, 2, 3, 4]);
      expect(hits[0]).toMatchObject({ x: 390, y: 300 });
      for (const h of hits) {
        expect(Math.abs(h.x - 390) + h.r).toBeLessThan(284);
        expect(Math.abs(h.y - 300) + h.r).toBeLessThan(280);
        expect(hits.some(k => k !== h && Math.hypot(h.x - k.x, h.y - k.y) <= h.r + k.r)).toBe(false);
        // Far corner of each two-line caption is part of the target.
        expect(Math.hypot(h.index < 0 ? 63 : 60, h.index < 0 ? 58 : 53)).toBeLessThan(h.r);
      }
    }
    const start = planetIslands(0)[1]!, quarter = planetIslands(Math.PI / 2)[1]!;
    expect(quarter.y - 300).toBeCloseTo(start.x - 390);
    expect(quarter.x - 390).toBeCloseTo(300 - start.y);
  });

  it("reflects the grass goal, actual boat construction, sailing direction, cargo and harvest", () => {
    const meadow = freshMeadow(), world = newWorld(meadow), atlas = readAtlas(undefined, true);
    const wallet = { metal: 0 };
    const status = (index: number) => planetStatus(world, atlas, index);
    const boat = () => chartRoute(atlas, 0);
    const half = PORTS[0]!.seconds / 2;
    const run = (t: number) => stepAtlas(atlas, world, wallet, t, (_, amount) => amount);
    expect(status(-1)).toBe("World · " + world.plots.size + " plots");
    recordPeaches(meadow, 63);
    expect(status(0)).toBe("63/100 grass/min");
    expect(status(1)).toBe("2 Pine Key trips");
    expect(boat()).toMatchObject({ unlocked: false, progress: null, specialty: 4 });
    recordPeaches(meadow, 37);
    expect(status(0)).toBe("Build with dwarf");
    syncWalkers(world, [{ id: 3, home: "mountain", kind: "tinker", level: 1 }], () => 0);
    expect(openRoute(atlas, 0, world, wallet)).toBe(true);
    expect(status(0)).toBe("Building · 0%");
    stepProjects(atlas, world, 60);
    run(half);
    expect(boat()).toMatchObject({ unlocked: true, returning: false, progress: 0.5, cargo: 0 });
    run(half * 2);
    expect(boat()).toMatchObject({ returning: true, progress: 0.5, gem: 4 });
    expect(boat().cargo).toBeGreaterThan(0);
    run(half);
    expect(status(0)).toBe("Boat · 1/5 trips");
    expect(status(1)).toBe("1 Pine Key trip");
    run(half * 16);
    expect(status(0)).toBe("Harvest a field");
    expect(status(1)).toBe("Harvest Pine Key");
    atlas.routes[0]!.farmed = true;
    expect(status(0)).toBe("Harvest complete");
    expect(status(1)).toBe("Raise mountain");
    meadow.depth = 2;
    expect(status(1)).toBe("Tunnel by train");
    delete atlas.routes[0]!.farmed;
    atlas.routes[0]!.sites[5] = "depot";
    expect(status(0)).toBe("Complete");
    expect(boat()).toMatchObject({ level: 2, complete: true });
  });

  it("matches the spin overview to each real island bearing", () => {
    const hits = planetIslands(0);
    for (const [i, point] of ISLES.entries()) {
      const p = globePoint(point.x, point.y);
      const h = hits[i + 1]!;
      const delta = Math.atan2(h.y - 300, h.x - 390) - Math.atan2(p.y - 300, p.x - 390);
      expect(Math.cos(delta)).toBeCloseTo(1, 8);
    }
  });

  it("keeps both docks on dry land and advances the boat landing as the garden grows", () => {
    const world = newWorld(freshMeadow()), atlas = readAtlas(undefined, true);
    for (const route of atlas.routes.slice(0, 2)) Object.assign(route, { unlocked: true, trips: 1 });
    connectGardens(atlas, world);
    for (const i of [0, 1]) {
      const [a, b] = shoreEnds(world, i);
      expect(regionIndex(a.x, a.y)).toBe(-1);
      expect(regionIndex(b.x, b.y)).toBe(i);
      for (const p of [a, b]) expect(terrainAt(world, p.x, p.y)).not.toBe("water");
    }
    const [before, arrival] = shoreEnds(world, 0);
    for (let x = 16; x <= 31; x++) for (let y = 5; y <= 8; y++) {
      setLand(world, { x, y, terrain: "dirt", height: 0 });
    }
    const [after, end] = shoreEnds(world, 0);
    expect(after.x).toBeGreaterThan(before.x);
    expect(after.x).toBe(31);
    expect(end).toEqual(arrival);
    expect(regionIndex(after.x + 1, after.y)).toBe(-2);
  });

  it("retains the original Pine Key unlock and gem color on legacy worlds", () => {
    const world = newWorld(), atlas = readAtlas();
    expect(planetStatus(world, atlas, 0)).toBe("Build with dwarf");
    expect(chartRoute(atlas, 0).specialty).toBe(2);
  });
});
