import { describe, expect, it } from "vitest";
import { enqueueOre, newOre, oreCount, oreRoom, ORE_CAPACITY, parseOre, stepOre } from "./ore-cart";

describe("Ore tram", () => {
  it("requires a physical ride and keeps new shipments at the mine until the bucket returns", () => {
    const ore = newOre();
    enqueueOre(ore, [2, 0]);
    expect(stepOre(ore, 1, 10)).toEqual([]);
    enqueueOre(ore, [3, 1]);
    expect(stepOre(ore, 1.99, 10)).toEqual([]);
    expect(stepOre(ore, .01, 10)).toEqual([2, 0]);
    expect(oreCount(ore)).toBe(2);
    expect(stepOre(ore, 5.99, 10)).toEqual([]);
    expect(stepOre(ore, .01, 10)).toEqual([3, 1]);
    expect(stepOre(ore, 3, 10)).toEqual([]);
    expect(ore).toEqual(newOre());
  });

  it("retains cargo at a full tray, across a reload, and on a partial unload", () => {
    const ore = newOre();
    enqueueOre(ore, [6, 4, 1]);
    expect(stepOre(ore, 100, 0)).toEqual([]);
    enqueueOre(ore, [0]);
    const restored = parseOre(JSON.parse(JSON.stringify(ore)));
    expect(restored).toEqual(ore);
    expect(stepOre(restored, .1, 2)).toEqual([6, 4]);
    expect(oreCount(restored)).toBe(2);
    expect(stepOre(restored, .1, 1)).toEqual([1]);
    expect(stepOre(restored, 5.8, 2)).toEqual([]);
    expect(stepOre(restored, .1, 2)).toEqual([0]);
    expect(oreCount(restored)).toBe(0);
  });

  it("keeps one room budget across multiple trips and never banks idle travel", () => {
    const ore = newOre();
    stepOre(ore, 300, 10);
    enqueueOre(ore, [3, 1]);
    expect(stepOre(ore, 1.5, 10)).toEqual([]);
    enqueueOre(ore, [6, 4]);
    const restored = parseOre(JSON.parse(JSON.stringify(ore)));
    expect(stepOre(restored, 9, 3)).toEqual([3, 1, 6]);
    expect(stepOre(restored, .01, 1)).toEqual([4]);
    expect(stepOre(restored, 30, Infinity)).toEqual([]);
  });

  it("bounds the queue, ignores malformed inputs and moves a large batch without lost levels", () => {
    const ore = parseOre({ waiting: ["0", .5, -1, 7, null], cargo: false, position: Infinity });
    expect(ore).toEqual(newOre());
    enqueueOre(ore, [NaN, -1, 1.5, 7]);
    expect(oreCount(ore)).toBe(0);
    const gems = Array.from({ length: ORE_CAPACITY }, (_, i) => i % 7);
    enqueueOre(ore, gems);
    expect(oreRoom(ore)).toBe(0);
    enqueueOre(ore, [2]);
    expect(stepOre(ore, Infinity, Infinity)).toEqual([]);
    expect(stepOre(ore, 3, NaN)).toEqual([]);
    expect(stepOre(ore, .1, Infinity)).toEqual(gems);
    expect(oreCount(ore)).toBe(0);
  });
});
