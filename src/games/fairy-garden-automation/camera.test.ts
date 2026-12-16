import { describe, expect, it } from "vitest";
import { GardenCamera, HOME_ZOOM, MAX_ZOOM, MIN_ZOOM } from "./camera";
import { GLOBE_TILES, globePick, globePoint } from "./globe";
import { BUILDINGS, COLS, ROWS } from "./world";

const center = { x: 390, y: 300 };

describe("Planet rotation", () => {
  it("picks all four shores and every interior cell during free rotation", () => {
    const camera = new GardenCamera();
    expect(GLOBE_TILES).toHaveLength(COLS * ROWS);
    for (const delta of [Math.PI / 2, 0.314, -2.8, -9.51]) {
      camera.spin(delta);
      camera.pan(19, -4);
      for (const zoom of [MIN_ZOOM, HOME_ZOOM, MAX_ZOOM]) {
        camera.setZoom(zoom);
        let misses = 0;
        for (const tile of GLOBE_TILES) {
          const p = camera.toMap(camera.toScreen(tile.point));
          const hit = globePick(p.x, p.y);
          if (hit?.x !== tile.x || hit.y !== tile.y) misses++;
        }
        expect(misses).toBe(0);
      }
    }
  });

  it("keeps any hub or shoreline in the center through eight smooth steps", () => {
    const camera = new GardenCamera();
    for (const { x, y } of [...Object.values(BUILDINGS), { x: -16, y: 31 }]) {
      const focus = globePoint(x, y);
      const marker = globePoint(x + 0.25, y);
      camera.centerOn(focus, MAX_ZOOM);
      const before = camera.toScreen(marker);
      for (let i = 0; i < 8; i++) {
        camera.turn(1);
        for (let frame = 0; frame < 30; frame++) camera.update(1 / 60);
        expect(camera.toScreen(focus).x).toBeCloseTo(center.x, 8);
        expect(camera.toScreen(focus).y).toBeCloseTo(center.y, 8);
      }
      expect(camera.toScreen(marker).x).toBeCloseTo(before.x, 8);
      expect(camera.toScreen(marker).y).toBeCloseTo(before.y, 8);
    }
  });

  it("opens a southward legacy expansion in view without shrinking the core unnecessarily", () => {
    const camera = new GardenCamera();
    const plots = [globePoint(0, 0), globePoint(0, 20), globePoint(15, 0), globePoint(15, 20)];
    camera.fit(plots);
    expect(camera.zoom).toBeGreaterThan(MIN_ZOOM);
    for (const point of plots) {
      const p = camera.toScreen(point);
      expect(Math.abs(p.x - center.x)).toBeLessThan(265);
      expect(Math.abs(p.y - center.y)).toBeLessThan(265);
    }
  });

  it("spins clockwise on screen, zooms at the pointer, and resets pending motion at Home", () => {
    const camera = new GardenCamera();
    camera.turn(1);
    camera.turn(1);
    camera.update(1 / 60);
    const intermediate = camera.toScreen({ x: 410, y: 300 });
    expect(intermediate.y).toBeGreaterThan(300);
    expect(intermediate.y).toBeLessThan(320);
    camera.update(1);
    expect(camera.toScreen({ x: 410, y: 300 }).y).toBeCloseTo(320);
    expect(camera.mapFacing("se")).toBe("ne");
    const p = globePoint(9, 9);
    const anchor = camera.toScreen(p);
    camera.setZoom(MAX_ZOOM, anchor);
    expect(camera.toScreen(p).x).toBeCloseTo(anchor.x);
    expect(camera.toScreen(p).y).toBeCloseTo(anchor.y);
    for (let i = 0; i < 20; i++) {
      camera.spin(-Math.PI / 4);
      for (const facing of ["se", "sw", "nw", "ne"] as const) {
        expect(camera.mapFacing(camera.screenFacing(facing))).toBe(facing);
      }
    }
    camera.turn(-1);
    camera.home();
    camera.update(1);
    expect(camera.zoom).toBe(HOME_ZOOM);
    expect(camera.toScreen(center)).toEqual(center);
    expect(camera.screenFacing("se")).toBe("se");
  });
});
