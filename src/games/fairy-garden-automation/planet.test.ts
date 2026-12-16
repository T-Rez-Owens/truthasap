import { describe, expect, it } from "vitest";
import { PORTS, openRoute, readAtlas, stepAtlas } from "./atlas";
import { chartRoute } from "./atlas-art";
import { freshMeadow, recordPeaches } from "./meadow";
import { planetIslands, planetStatus } from "./planet";
import { newWorld } from "./world";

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

  it("reflects the real orchard, Peach unlock, sailing direction, load and building progress", () => {
    const meadow = freshMeadow(), world = newWorld(meadow), atlas = readAtlas(undefined, true);
    const wallet = { metal: 0 };
    const status = (index: number) => planetStatus(world, atlas, index);
    const boat = () => chartRoute(atlas, 0);
    const half = PORTS[0]!.seconds / 2;
    const run = (t: number) => stepAtlas(atlas, world, wallet, t, (_, amount) => amount);
    expect(status(-1)).toBe("Home · " + world.plots.size + " plots");
    recordPeaches(meadow, 63);
    expect(status(0)).toBe("63/100 Peach/min");
    expect(status(1)).toBe("2 Pine Key trips");
    expect(boat()).toMatchObject({ unlocked: false, progress: null, specialty: 4 });
    recordPeaches(meadow, 37);
    expect(status(0)).toBe("Launch free boat");
    expect(openRoute(atlas, 0, world, wallet)).toBe(true);
    run(half);
    expect(boat()).toMatchObject({ unlocked: true, returning: false, progress: 0.5, cargo: 0 });
    run(half * 2);
    expect(boat()).toMatchObject({ returning: true, progress: 0.5, gem: 4 });
    expect(boat().cargo).toBeGreaterThan(0);
    run(half);
    expect(status(0)).toBe("Boat · 1/5 trips");
    expect(status(1)).toBe("1 Pine Key trip");
    run(half * 16);
    expect(status(0)).toBe("Build a second site");
    atlas.routes[0]!.sites[5] = "depot";
    expect(status(0)).toBe("Complete · 2/9 built");
    expect(boat()).toMatchObject({ level: 2, complete: true });
  });

  it("retains the original Pine Key unlock and gem color on legacy worlds", () => {
    const world = newWorld(), atlas = readAtlas();
    expect(planetStatus(world, atlas, 0)).toBe("Unlock boat");
    expect(chartRoute(atlas, 0).specialty).toBe(2);
  });
});
