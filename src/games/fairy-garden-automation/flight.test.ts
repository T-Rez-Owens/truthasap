import { describe, expect, it, vi } from "vitest";
import { GardenFlight } from "./flight";
import { BUILDINGS, MAX_TILE, MIN_TILE, type Pos } from "./world";

const idle = { x: 0, y: 0 };
const right = { x: 1, y: 0 };
const diagonal = { x: -1, y: 1 };
const distance = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);

function frames(fairy: GardenFlight, ticks: number, input = idle, bearing = 0) {
  for (let i = 0; i < ticks; i++) fairy.step(1 / 60, bearing, input);
}

describe("Garden fairy", () => {
  it("moves in the requested screen direction at every camera heading, without a diagonal boost", () => {
    for (const bearing of [0, Math.PI / 2, Math.PI, -0.83, 5.2]) {
      for (const input of [right, diagonal, { x: 0, y: -1 }]) {
        const fairy = new GardenFlight();
        const start = fairy.pos;
        expect(start).toEqual({ x: 7, y: 8 });
        frames(fairy, 60, input, bearing);
        const dx = fairy.pos.x - start.x, dy = fairy.pos.y - start.y;
        const d = Math.hypot(dx, dy);
        expect(d).toBeGreaterThan(5.7);
        expect(d).toBeLessThan(6);
        const length = Math.hypot(input.x, input.y);
        expect((dx * Math.cos(bearing) - dy * Math.sin(bearing)) / d).toBeCloseTo(input.x / length);
        expect((dy * Math.cos(bearing) + dx * Math.sin(bearing)) / d).toBeCloseTo(input.y / length);
        if (input.x) expect(fairy.facing).toBe(input.x);
        const cruising = fairy.pos;
        frames(fairy, 60, input, bearing);
        expect(distance(cruising, fairy.pos)).toBeCloseTo(6);
      }
    }
  });

  it("follows a moving camera and eases to the same position at different tick rates", () => {
    const fairy = new GardenFlight(), other = new GardenFlight();
    frames(fairy, 30, right);
    const before = fairy.pos;
    frames(fairy, 30, right, Math.PI / 2);
    expect(fairy.pos.x).toBeCloseTo(before.x);
    expect(fairy.pos.y).toBeLessThan(before.y);
    other.step(0.5, 0, right);
    other.step(0.5, Math.PI / 2, right);
    expect(other.pos.x).toBeCloseTo(fairy.pos.x);
    expect(other.pos.y).toBeCloseTo(fairy.pos.y);
  });

  it("lands on every building exactly once, with a short ease at both ends", () => {
    const fairy = new GardenFlight();
    for (const building of Object.values(BUILDINGS)) {
      const arrived = vi.fn();
      fairy.fly(building, arrived);
      expect(fairy.target).toEqual(building);
      expect(fairy.moving).toBe(true);
      const distances: number[] = [];
      while (fairy.moving && distances.length < 67) {
        const before = fairy.pos;
        frames(fairy, 1, idle, distances.length * 0.17);
        distances.push(distance(before, fairy.pos));
      }
      expect(distances.length).toBeGreaterThanOrEqual(19);
      expect(distances.length).toBeLessThanOrEqual(66);
      expect(distances[0]).toBeLessThan(Math.max(...distances) / 3);
      expect(distances.at(-1)).toBeLessThan(Math.max(...distances) / 3);
      expect(fairy.target).toBeNull();
      expect(fairy.pos).toEqual(building);
      frames(fairy, 60);
      expect(arrived).toHaveBeenCalledOnce();
    }
  });

  it("lets keys, a replacement click, or stop cancel an old interaction, and allows chained arrivals", () => {
    const fairy = new GardenFlight(), canceled = vi.fn(), done = vi.fn();
    fairy.fly(BUILDINGS.shop, canceled);
    frames(fairy, 5);
    frames(fairy, 1, right);
    expect(fairy.target).toBeNull();
    fairy.fly(BUILDINGS.garage, canceled);
    frames(fairy, 8);
    fairy.stop();
    const paused = fairy.pos;
    frames(fairy, 120);
    expect(fairy.pos).toEqual(paused);
    fairy.fly(BUILDINGS.pit, canceled);
    fairy.fly(BUILDINGS.mine, () => fairy.fly(BUILDINGS.workshop, done));
    frames(fairy, 180);
    expect(canceled).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledOnce();
    expect(fairy.pos).toEqual(BUILDINGS.workshop);
    fairy.fly(BUILDINGS.workshop, done);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it("can cross the entire signed map, clamps at each edge and never leaves a stale movement trail", () => {
    const fairy = new GardenFlight(), landed = vi.fn();
    const corner = { x: MIN_TILE, y: MAX_TILE };
    frames(fairy, 30, diagonal);
    expect(fairy.trail.length).toBe(16);
    expect(fairy.trail.every((p, i, trail) => !i || trail[i - 1]!.x > p.x)).toBe(true);
    const pause = fairy.pos;
    frames(fairy, 8);
    expect(fairy.moving).toBe(false);
    expect(fairy.trail.length).toBe(8);
    frames(fairy, 8);
    expect(fairy.trail).toEqual([]);
    expect(fairy.pos).toEqual(pause);
    frames(fairy, 1200, diagonal);
    expect(fairy.pos).toEqual(corner);
    expect(fairy.moving).toBe(false);
    fairy.fly({ x: MAX_TILE + 5, y: MIN_TILE - 5 }, landed);
    frames(fairy, 66);
    expect(landed).toHaveBeenCalledOnce();
    expect(fairy.pos).toEqual({ x: MAX_TILE, y: MIN_TILE });
  });

  it("chooses the closest in-range building, including exact boundaries, and keeps the first tie", () => {
    const fairy = new GardenFlight();
    const points = [{ x: 7, y: 10 }, { x: 6, y: 8 }, { x: 8, y: 8 }];
    expect(fairy.near(points, 3)).toBe(1);
    expect(fairy.near(points, 1)).toBe(1);
    expect(fairy.near(points, 0.99)).toBe(-1);
    expect(fairy.near([], 4)).toBe(-1);
    frames(fairy, 2, right);
    expect(fairy.near(points, 1)).toBe(2);
  });
});
