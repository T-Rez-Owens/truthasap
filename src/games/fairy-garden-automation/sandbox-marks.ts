import { globePoint } from "./globe";
import { relief } from "./sandbox";
import { indexOfTile, terrainAt, type Pos, type World } from "./world";

type Ctx = CanvasRenderingContext2D;

function oval(c: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function hollow(c: Ctx, deep: boolean): void {
  // The back wall is exposed. The near lip hides more floor as the cut deepens.
  oval(c, 0, 1, 14, 10.5, "#63352761");
  oval(c, 0, 0, 13.5, 10, "#d38953");
  oval(c, 0, 0, 12.5, 9, "#ffd184");
  oval(c, 0, 0, 11.5, 8, "#75412d");
  oval(c, 0, 1.1, 11, 7, "#a75f3a");
  oval(c, 0, 2, 10.3, 5.8, "#76422e");
  if (deep) {
    oval(c, 0, 3, 9.4, 5, "#9f5b38");
    oval(c, 0, 4, 8.5, 4, "#472839");
  } else {
    oval(c, 0, 3, 9.5, 5, "#b8764f");
    oval(c, -4, 3, 2, 1, "#df9561");
  }
  oval(c, 6, 8, 2.3, 1.4, "#b26940");
  oval(c, 5.7, 7.5, 1.8, 1, "#f3b467");
}

function mound(c: Ctx, loads: number): void {
  oval(c, 1, 5, 14, 6.6, "#613f2773");
  for (let layer = 0; layer < loads; layer++) {
    const y = 3 - layer * 5;
    const r = 12 - layer * 2.4;
    oval(c, 0, y + 1.4, r, 6.4, "#875037");
    oval(c, 0, y, r, 6.2, "#bb7140");
    oval(c, -1, y - 1.5, r - 1, 5.2, "#e79c55");
    oval(c, -3, y - 3, r * .53, 2.4, "#ffd485");
    oval(c, r - 4, y, 1.6, 1.1, "#9d553a");
  }
  oval(c, -9, 9, 2.7, 1.9, "#9c573a");
  oval(c, -9.3, 8.2, 2, 1.3, "#f4ae66");
}

// Follow the same local tangent axes as the ground, including the compressed
// tiles at the planet's edge. Draw before the camera rotates back to actors.
export function drawRelief(c: Ctx, world: World, at: Pos, screen: Pos): void {
  const level = relief(world, at);
  const { x, y } = at;
  if (!level || world.paths.has(indexOfTile(x, y)) || terrainAt(world, x, y) === "tree") return;
  const left = globePoint(x - .5, y), right = globePoint(x + .5, y);
  const top = globePoint(x, y - .5), bottom = globePoint(x, y + .5);
  c.save();
  c.transform((right.x - left.x) / 32, (right.y - left.y) / 32,
    (bottom.x - top.x) / 32, (bottom.y - top.y) / 32, screen.x, screen.y);
  if (level < 0) hollow(c, level === -2);
  else mound(c, level);
  c.restore();
}
