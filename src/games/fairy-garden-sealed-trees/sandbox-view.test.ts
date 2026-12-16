import { describe, expect, it } from "vitest";
import { STEP } from "./iso";
import { dump, scoop } from "./sandbox";
import { sandboxPick, sandboxPoint, sandboxStep } from "./sandbox-view";
import { MIN_TILE, indexOfTile, makeMachine, newWorld } from "./world";

function scene() {
  const world = newWorld();
  const m = makeMachine(world, "digger", 7, 8);
  m.auto = false;
  return { world, m };
}

describe("excavator camera", () => {
  it("keeps arrows screen-relative through quarter turns in either direction", () => {
    const { world, m } = scene();
    for (let turn = -8; turn <= 8; turn++) {
      const angle = Math.PI * turn / 2;
      for (const facing of ["ne", "se", "sw", "nw"] as const) {
        const { dx, dy } = STEP[sandboxStep(angle, facing)];
        const p = sandboxPoint(world, m, angle, { x: m.x + dx, y: m.y + dy });
        expect((p.x - 390) / 77).toBeCloseTo(STEP[facing].dx);
        expect(Math.round((p.y - 300) / 45) || 0).toBe(STEP[facing].dy);
      }
    }
  });

  it("picks actual visible tile centers when rotating and moving", () => {
    const { world, m } = scene();
    m.x += 0.32;
    for (const angle of [0, 0.48, -0.90, Math.PI / 2, Math.PI * 1.7]) {
      const center = sandboxPoint(world, m, angle, m);
      expect(center).toMatchObject({ x: 390, y: 300 });
      for (const x of [6, 7, 8, 9]) for (const y of [7, 8, 9]) {
        const tile = { x, y };
        const point = sandboxPoint(world, m, angle, tile);
        expect(sandboxPick(world, m, angle, point)).toEqual(tile);
      }
    }
  });

  it("reprojects the same target as a scoop lowers it and a dump fills it", () => {
    const { world, m } = scene();
    const at = { x: 8, y: 9 };
    const before = sandboxPoint(world, m, 0, at);
    expect(scoop(world, m, at)).toBeNull();
    const low = sandboxPoint(world, m, 0, at);
    expect(low.y).toBeGreaterThan(before.y + 15);
    expect(sandboxPick(world, m, 0, low)).toEqual(at);
    expect(dump(world, m, at)).toBeNull();
    expect(sandboxPoint(world, m, 0, at)).toEqual(before);
  });

  it("selects a tall mound by either its top or the visible cliff", () => {
    const { world, m } = scene();
    const at = { x: 8, y: 9 };
    const before = sandboxPoint(world, m, 0, at);
    world.sculpt.set(indexOfTile(at.x, at.y), 3);
    const top = sandboxPoint(world, m, 0, at);
    expect(top.y).toBeLessThan(before.y - 55);
    expect(sandboxPick(world, m, 0, top)).toEqual(at);
    expect(sandboxPick(world, m, 0, { x: top.x, y: before.y + 10 })).toEqual(at);
  });

  it("distinguishes expandable sea from the decorative water beyond the map", () => {
    const { world, m } = scene();
    m.x = MIN_TILE;
    m.y = MIN_TILE;
    const inside = { x: MIN_TILE + 1, y: MIN_TILE };
    const outside = { x: MIN_TILE - 1, y: MIN_TILE };
    expect(sandboxPick(world, m, 0, sandboxPoint(world, m, 0, inside))).toEqual(inside);
    expect(sandboxPick(world, m, 0, sandboxPoint(world, m, 0, outside))).toBeNull();
    expect(sandboxPick(world, m, 0, { x: 390, y: 68 })).toBeNull();
    expect(sandboxPick(world, m, 0, { x: 1e4, y: 1e4 })).toBeNull();
  });
});
