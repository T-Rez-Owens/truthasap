import { describe, expect, it } from "vitest";
import { globePath, globePick, globePoint } from "./globe";
import { GardenCamera } from "./camera";
import { MIN_TILE, MAX_TILE, COLS } from "./world";

function trace(x: number, y: number) {
  const points: number[][] = [];
  const ctx = {
    beginPath() { points.length = 0; },
    moveTo(a: number, b: number) { points.push([a, b]); },
    quadraticCurveTo(a: number, b: number, c: number, d: number) { points.push([a, b], [c, d]); },
    closePath() {},
  };
  globePath(ctx as CanvasRenderingContext2D, x, y);
  return points;
}

describe("Garden globe", () => {
  it("keeps tiles on every shore pickable, including the four curved corners", () => {
    let failures = 0;
    for (let y = MIN_TILE; y <= MAX_TILE; y++) {
      for (let x = MIN_TILE; x <= MAX_TILE; x++) {
        for (const dx of [-0.49, 0, 0.49]) for (const dy of [-0.49, 0, 0.49]) {
          const p = globePoint(x + dx, y + dy, 2);
          const hit = globePick(p.x, p.y);
          if (hit?.x !== x || hit?.y !== y) failures++;
        }
      }
    }
    expect(failures).toBe(0);
  });

  it("puts the complete outer shore on the rim and rejects empty space", () => {
    const center = globePoint(7.5, 7.5);
    expect(center).toEqual({ x: 390, y: 300 });
    for (let i = MIN_TILE - 0.5; i <= MAX_TILE + 0.5; i += 0.5) {
      for (const edge of [MIN_TILE - 0.5, MAX_TILE + 0.5]) {
        for (const p of [globePoint(i, edge), globePoint(edge, i)]) {
          const dx = p.x - center.x, dy = p.y - center.y;
          expect(Math.hypot(dx, dy)).toBeCloseTo(COLS * (525 / 48), 8);
          expect(globePick(p.x, p.y)).not.toBeNull();
          expect(globePick(p.x + dx * 0.001, p.y + dy * 0.001)).toBeNull();
        }
      }
    }
    expect(globePick(NaN, 0)).toBeNull();
    expect(globePick(0, Infinity)).toBeNull();
  });

  it("uses identical curved segments on either side of shared tile boundaries", () => {
    for (const [x, y] of [[-16, -16], [-1, -2], [0, 0], [5, 9], [15, 16], [30, 30]] as const) {
      const tile = trace(x, y);
      expect(tile).toHaveLength(9);
      expect(tile[0]).toEqual(tile[8]);
      expect(tile.slice(2, 5)).toEqual(trace(x + 1, y).slice(6).reverse());
      expect(tile.slice(4, 7)).toEqual(trace(x, y + 1).slice(0, 3).reverse());
      const p = globePoint(x + 0.5, y);
      const mid = (axis: number) => (tile[2]![axis]! + 2 * tile[3]![axis]! + tile[4]![axis]!) / 4;
      expect(mid(0)).toBeCloseTo(p.x);
      expect(mid(1)).toBeCloseTo(p.y);
    }
  });

  it("preserves tile identity under map pan and zoom", () => {
    const camera = new GardenCamera();
    for (const scale of [0.5, 1, 1.75, 3]) {
      for (const [x, y] of [[-16, 31], [-12, -10], [3, 2], [10, 1], [9, 9], [22, 26], [31, 0]] as const) {
        const at = globePoint(x, y);
        camera.centerOn(at, scale);
        camera.pan(18, -29);
        const p = camera.toMap(camera.toScreen(at));
        expect(globePick(p.x, p.y)).toEqual({ x, y });
      }
    }
  });
});
