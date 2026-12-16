import { describe, expect, it } from "vitest";
import { excavatorPose } from "./excavator";
import { STEP, tileToScreen } from "./iso";

describe("excavator scoop", () => {
  const view = { ox: 390, oy: 78 };
  const base = tileToScreen(view, 12, 12);
  const scale = 1.3;

  it("plants the cutting tooth on the selected terrace in each direction", () => {
    for (const facing of ["ne", "se", "sw", "nw"] as const) {
      const { dx, dy } = STEP[facing];
      for (const height of [-1, 0, 1]) {
        const target = tileToScreen(view, 12 + dx, 12 + dy, height);
        const { pin, angle, side } = excavatorPose(base, facing, scale, 0.3, target);
        const toothX = -7 * Math.cos(angle) - 5 * Math.sin(angle);
        const toothY = -7 * Math.sin(angle) + 5 * Math.cos(angle);
        expect(pin.x + side * scale * toothX).toBeCloseTo(target.x);
        expect(pin.y + scale * toothY).toBeCloseTo(target.y);
      }
    }
  });

  it("curls a load from the rim of an occupied pit, lifts, tips and returns to rest", () => {
    const pose = (phase: number) => excavatorPose(base, "nw", scale, phase, base);
    const cut = pose(0.3);
    const lift = pose(0.62);
    const dump = pose(0.8);
    expect(cut.ground.x).toBeLessThan(base.x);
    expect(cut.soil).toBe(0);
    expect(lift.angle).toBeGreaterThan(cut.angle);
    expect(lift.pin.y).toBeLessThan(cut.pin.y);
    expect(lift.soil).toBe(1);
    expect(dump.angle).toBeLessThan(cut.angle);
    expect(dump.soil).toBe(0);
    expect(pose(1)).toEqual(excavatorPose(base, "nw", scale));
  });
});
