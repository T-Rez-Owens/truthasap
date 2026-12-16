import { describe, expect, it } from "vitest";
import { GardenCamera, MAX_ZOOM, MIN_ZOOM } from "./camera";
import { pickCreatureKind } from "./creatures";
import { pickTile, tileToScreen } from "./iso";
import { BALLOON_SPOTS } from "./palette";

describe("map camera", () => {
  it("keeps a flower under the pointer and picks the same tile after dragging", () => {
    const camera = new GardenCamera();
    const view = { ox: 390, oy: 78 };
    const flower = tileToScreen(view, 11, 2);
    camera.setZoom(2.5, flower);
    expect(camera.toScreen(flower)).toEqual(flower);
    camera.pan(-70, 30);
    const point = camera.toMap({ x: flower.x - 70, y: flower.y + 30 });
    expect(pickTile(view, point.x, point.y, 32, 32, () => 0)).toEqual({ x: 11, y: 2 });
  });

  it("limits zoom and keeps a machine on the outer shore in view", () => {
    const camera = new GardenCamera();
    camera.setZoom(-1);
    expect(camera.zoom).toBe(MIN_ZOOM);
    camera.setZoom(40);
    expect(camera.zoom).toBe(MAX_ZOOM);
    const far = tileToScreen({ ox: 390, oy: 78 }, 31, 31);
    camera.reveal(far);
    expect(camera.toScreen(far).y).toBeLessThan(500);
  });
});

describe("shop restock", () => {
  it("rotates each stall when there are alternatives, preserving town and gem gates", () => {
    for (const home of BALLOON_SPOTS) {
      const original = pickCreatureKind(home, 1, [], () => 0);
      const next = pickCreatureKind(home, 1, [], () => 0, original.id);
      expect(next.id).not.toBe(original.id);
      expect(next.home).toBe(home);
      expect(next.unlockGem).toBeLessThanOrEqual(1);
    }
    expect(pickCreatureKind("mountain", 0, [], () => 0, "tinker").id).toBe("tinker");
  });
});
