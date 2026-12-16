import { describe, expect, it } from "vitest";
import { DwarfBuilder } from "./dwarf";
import { DwarfCamera, trackSections } from "./dwarf-view";
import { newWorld, setLand } from "./world";

describe("First-person dwarf view", () => {
  it("aims at the builder's actual adjacent tile for every heading on a signed island", () => {
    const world = newWorld();
    for (let x = -6; x <= -2; x++) for (let y = -10; y <= -6; y++) {
      setLand(world, { x, y, height: 0, terrain: "grass" });
    }
    const dwarf = new DwarfBuilder(world, { x: -4, y: -8 });
    for (let i = 0; i < 4; i++) {
      const cam = new DwarfCamera(dwarf.pose, .57);
      const { x, y } = dwarf.aim;
      const hit = cam.project(x, y)!;
      expect(hit.x).toBeCloseTo(390);
      expect(hit.y).toBeGreaterThan(300);
      expect(hit.y).toBeLessThan(450);
      expect(hit.d).toBeCloseTo(1);
      expect(cam.project(2 * dwarf.pos.x - x, 2 * dwarf.pos.y - y)).toBeNull();
      const beyond = cam.project(2 * x - dwarf.pos.x, 2 * y - dwarf.pos.y)!;
      expect(beyond.scale).toBeCloseTo(hit.scale / 2);
      expect(beyond.y).toBeLessThan(hit.y);
      dwarf.turn(1);
      dwarf.step(1);
    }
  });

  it("rotates through fractional headings, with perspective height and vehicle facing", () => {
    const camera = new DwarfCamera({ x: 2, y: 2, yaw: Math.PI / 4 }, .6);
    const far = camera.project(3, 1)!;
    expect(far.x).toBeCloseTo(390);
    expect(camera.project(3, 2)!.x).toBeGreaterThan(390);
    expect(camera.project(2, 1)!.x).toBeLessThan(390);
    expect(camera.project(3, 1, .2)!.y).toBeLessThan(far.y);
    expect(camera.project(2, 2)).toBeNull();
    const east = new DwarfCamera({ x: 0, y: 0, yaw: Math.PI / 2 }, .57);
    expect(east.facing("se")).toBe("ne");
    expect(east.facing("ne")).toBe("nw");
  });

  it("clips a tile crossing the near plane before dividing, and emits nothing for a tile behind", () => {
    const cam = new DwarfCamera({ x: 0, y: 0, yaw: 0 }, .57);
    const points: number[][] = [];
    const ctx = {
      beginPath() {}, closePath() {}, fill() {},
      lineTo(x: number, y: number) { points.push([x, y]); },
    } as unknown as CanvasRenderingContext2D;
    cam.polygon(ctx, [[-1,1],[1,1],[1,0],[-1,0]], "blue");
    expect(points).toHaveLength(0);
    cam.polygon(ctx, [[-1,0],[1,0],[1,-1],[-1,-1]], "green");
    expect(points).toHaveLength(4);
    expect(points.flat().every(Number.isFinite)).toBe(true);
    expect(points.every(([, y]) => y! > 300)).toBe(true);
  });

  it("joins all connected edges, with perpendicular ends and continuous rail normals through every bend", () => {
    const edges = [[0, -.5], [.5, 0], [0, .5], [-.5, 0]] as const;
    for (let mask = 1; mask < 16; mask++) {
      const links = [0, 1, 2, 3].filter(i => mask & (1 << i));
      const paths = trackSections(-2, 5, links);
      for (const link of links) {
        const [x, y] = edges[link]!;
        const end = paths.flatMap(path => [path[0]!, path.at(-1)!]).find(p => p.x === x - 2 && p.y === y + 5);
        expect(end).toBeDefined();
        expect(end!.nx * x + end!.ny * y).toBeCloseTo(0);
      }
      for (const path of paths) for (const p of path) {
        expect(Math.hypot(p.nx, p.ny)).toBeCloseTo(1);
        expect(Math.abs(p.x + 2)).toBeLessThanOrEqual(.5);
        expect(Math.abs(p.y - 5)).toBeLessThanOrEqual(.5);
      }
    }
  });
});
