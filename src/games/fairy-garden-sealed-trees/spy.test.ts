import { describe, expect, it } from "vitest";
import { GardenCamera } from "./camera";
import { station } from "./geography";
import { depotTile } from "./slice";
import { spyHit, spyMarker } from "./spy-art";
import { globePick, globePoint } from "./globe";
import { freshMeadow, machineDepth } from "./meadow";
import { WAYPOINTS } from "./places";
import { loadWorld, newSave, parseSave, saveWorld } from "./save";
import { collectPrint, spyClue, spyHint } from "./spy";
import {
  DESIGNS, canPrint, designFound, findDesign, handWork, newWorld, walkerCanEnter, type Pos,
} from "./world";

describe("Pip’s spy footprints", () => {
  it.each([[0, 1], [.37, 2.6], [Math.PI, 4]])("picks the paw over Peka at angle %s, zoom %s", (angle, zoom) => {
    const world = newWorld(freshMeadow());
    const camera = new GardenCamera();
    const depot = depotTile(world);
    const point = globePoint(depot.x, depot.y);
    camera.spin(angle!);
    camera.centerOn(point, zoom);
    const tap = camera.toScreen(point);
    expect(spyHit(world, 0, camera, tap, true)).toBeUndefined();
    const marker = spyMarker(world, 1, camera)!;
    const badge = {x: tap.x + (marker.left + 22) * camera.zoom, y: tap.y + (marker.top + 6.5) * camera.zoom};
    expect(spyHit(world, 1, camera, badge, false)).toBeUndefined();
    expect(spyHit(world, 1, camera, badge, true)).toMatchObject(depot);
    expect(spyHit(world, 1, camera, tap, false)).toMatchObject(depot);
    expect(collectPrint(world, 1, depot.x, depot.y)).toBeTruthy();
    expect(world.pieces.tiller).toBe(1);
    expect(spyHit(world, 1, camera, tap, true)).toBeUndefined();
  });

  it("keeps muddy supplies separate from spy progress in both old and new gardens", () => {
    for (const world of [newWorld(), newWorld(freshMeadow())]) {
      if (world.meadow) world.meadow.dirt = 1;
      const first = spyClue(world, 1)!;
      const { x, y } = world.spots[0]!;
      for (let tap = 0; tap < 3; tap++) handWork(world, x, y, 0);
      expect(world.plans).toBe(1);
      expect(world.shed.tiller).toBe(0);
      expect(spyClue(world, 1)).toEqual(first);
    }
  });

  it("reveals a trail after a clear, pays one piece per distinct tap, and preserves the Blue gate", () => {
    const world = newWorld(freshMeadow());
    expect(spyClue(world, 0)).toBeNull();
    expect(spyHint(world, 0)).toContain("Clear mine depth 1");
    const first = spyClue(world, 1)!;
    expect(first).toMatchObject({ step: 1, total: 3, design: { kind: "tiller" } });
    expect(collectPrint(world, 0, first.x, first.y)).toBeNull();
    expect(collectPrint(world, 1, first.ahead.x, first.ahead.y)).toBeNull();
    expect(world.pieces.tiller).toBe(0);
    expect(collectPrint(world, 1, first.x, first.y)?.complete).toBe(false);
    expect(collectPrint(world, 1, first.x, first.y)).toBeNull();
    expect(world.pieces.tiller).toBe(1);
    for (const step of [2, 3]) {
      const next = spyClue(world, 1)!;
      expect(next.step).toBe(step);
      expect(collectPrint(world, 1, next.x, next.y)?.complete).toBe(step === 3);
    }
    // The Sprinkle Spreader's trail opens on the same floor.
    for (let step = 1; step <= 4; step++) {
      const next = spyClue(world, 1)!;
      expect(next).toMatchObject({ step, design: { kind: "spreader" } });
      collectPrint(world, 1, next.x, next.y);
    }
    expect(spyClue(world, 1)).toBeNull();
    expect(spyHint(world, 1)).toContain("Raise Metal Mountain");
    expect(designFound(world, "logger")).toBe(true);
    expect(canPrint(world, "tiller", 99, 1)).toBe("blue");
    world.meadow!.blue = true;
    expect(canPrint(world, "tiller", 99, 1)).toBe("ok");
    expect(canPrint(world, "logger", 99, 1)).toBe("ok");
  });

  it("keeps every trail available without recruited spies, even after catching Crabby", () => {
    const saved = newSave();
    saved.crabbyCaught = true;
    saved.deepest = saved.world.meadow!.depth = 9;
    const parsed = parseSave(JSON.stringify(saved));
    expect(parsed.residents.every(r => !r.spy)).toBe(true);
    const world = loadWorld(parsed.world);
    const trail = new Set<string>();
    const camera = new GardenCamera();
    let ahead: Pos | undefined;
    for (const design of DESIGNS) {
      if (design.kind === "logger") continue;
      const depth = machineDepth(design.kind);
      expect(spyClue(world, depth - 1)).toBeNull();
      for (let i = 1; i <= design.pieces; i++) {
        const clue = spyClue(world, parsed.deepest)!;
        expect(clue).toMatchObject({ design, step: i });
        const { x, y } = clue;
        expect(walkerCanEnter(world, x, y), `Trail tile ${x}, ${y}`).toBe(true);
        expect(station(x, y)).toBe(-1);
        expect(WAYPOINTS).not.toContainEqual({ x, y });
        if (ahead) expect({ x, y }).toEqual(ahead);
        ahead = clue.ahead;
        expect(Math.abs(x - ahead.x) + Math.abs(y - ahead.y)).toBe(1);
        camera.spin(.37);
        const hit = camera.toMap(camera.toScreen(globePoint(x, y)));
        expect(globePick(hit.x, hit.y)).toEqual({ x, y });
        expect(trail.has(x + "," + y)).toBe(false);
        trail.add(x + "," + y);
        expect(collectPrint(world, parsed.deepest, x, y)?.complete).toBe(i === design.pieces);
      }
    }
    expect(DESIGNS.every(d => designFound(world, d.kind))).toBe(true);
    expect(spyClue(world, 9)).toBeNull();
    expect(spyHint(world, 9)).toContain("All spy trails complete");
  });

  it("resumes legacy partial drawings on the next footprint and skips completed designs on reload", () => {
    const old = newWorld();
    old.pieces.tiller = findDesign("tiller").pieces;
    old.pieces.spreader = 3;
    const saved = parseSave(JSON.stringify({ version: 2, deepest: 3, world: saveWorld(old) }));
    const world = loadWorld(saved.world);
    const next = spyClue(world, saved.deepest)!;
    expect(next).toMatchObject({ design: { kind: "spreader" }, step: 4 });
    expect(collectPrint(world, saved.deepest, next.x, next.y)?.complete).toBe(true);
    saved.world = saveWorld(world);
    const restored = loadWorld(parseSave(JSON.stringify(saved)).world);
    expect(spyClue(restored, saved.deepest)).toMatchObject({ design: { kind: "harvester" }, step: 1 });
    expect(collectPrint(restored, saved.deepest, next.x, next.y)).toBeNull();
  });
});
