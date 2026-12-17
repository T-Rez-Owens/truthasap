import type { GardenCamera } from "./camera";
import { globePoint } from "./globe";
import { findCreatureKind } from "./creatures";
import { circle, drawCreature, ellipse, roundRect, star } from "./draw";
import { spyClue } from "./spy";
import type { Pos, World } from "./world";

type Ctx = CanvasRenderingContext2D;
const pip = { ...findCreatureKind("bunny"), body: "#cde4ff", accent: "#447cef" };
// Animation is visual only. Saving halfway through a hop cannot lose a print.
const hops = new WeakMap<World, Pos & { start: number }>();

function paw(ctx: Ctx, radius: number) {
  ellipse(ctx, 0, radius * .23, radius * .68, radius * .51);
  ctx.fill();
  for (const side of [-1, 0, 1]) {
    ellipse(ctx, radius * side * .58, radius * (side ? -.37 : -.64), radius * .23, radius * .31, side * .52);
    ctx.fill();
  }
}

const badgeWidth = 44, badgeHeight = 13, pawRadius = 12;

// Use a single layout for the upright marker and the clickable "Tap" badge.
// Keep the badge clear of the previous paw so a second tap reaches its occupant.
export function spyMarker(world: World, deepest: number, camera: GardenCamera) {
  const clue = spyClue(world, deepest);
  if (!clue) return;
  const point = (tile: Pos) => camera.orient(globePoint(tile.x, tile.y));
  const here = point(clue), next = point(clue.ahead);
  const dx = next.x - here.x, dy = next.y - here.y;
  const top = dy > 12 ? -26 : 13;
  const prev = clue.previous && point(clue.previous);
  let left = -badgeWidth / 2;
  if (prev && Math.abs(prev.y - here.y - top - badgeHeight / 2) < 11) {
    left = prev.x < here.x ? pawRadius : -pawRadius - badgeWidth;
  }
  return { clue, here, dx, dy, left, top };
}

export function spyHit(world: World, deepest: number, camera: GardenCamera, tap: Pos, labels: boolean) {
  const marker = spyMarker(world, deepest, camera);
  if (!marker) return;
  const { here, clue, left, top } = marker;
  const x = (tap.x - camera.dx) / camera.zoom - here.x;
  const y = (tap.y - camera.dy) / camera.zoom - here.y;
  if (Math.hypot(x, y) <= pawRadius ||
      (labels && x >= left && x <= left + badgeWidth && y >= top && y <= top + badgeHeight)) return clue;
}

// Use the same rotated tile centres as picking. The spy hops exactly one tile
// ahead of the active print, then waits as long as the player needs.
export function drawSpyTrail(
  ctx: Ctx, world: World, deepest: number, time: number,
  camera: GardenCamera, labels: boolean,
): void {
  const marker = spyMarker(world, deepest, camera);
  if (!marker) return;
  const { clue, here, dx, dy, left, top } = marker;
  const { x, y } = clue;
  let hop = hops.get(world);
  if (!hop || hop.x !== x || hop.y !== y) {
    hop = { x, y, start: time };
    hops.set(world, hop);
  }
  const t = Math.min(1, Math.max(0, time - hop.start) / .42);
  const pulse = Math.sin(time * 4) * .5 + .5;
  ctx.save();
  ctx.translate(here.x, here.y);

  // A little pair of tracks points to the spy even after the camera spins.
  ctx.save();
  ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
  for (const side of [-1, 1]) {
    const distance = side === 1 ? 13 : 17;
    if (distance > t * Math.hypot(dx, dy)) continue;
    ctx.save();
    ctx.translate(side * 2.1, -distance);
    ctx.fillStyle = "#1139b4";
    paw(ctx, 2.9);
    ctx.fillStyle = "#80efff";
    paw(ctx, 2);
    ctx.restore();
  }
  ctx.restore();

  // On the near side of the globe, land at the front of the tile so the
  // glowing paw doesn't cover Pip's sunglasses. Turn back to watch the player.
  const near = Math.min(1, Math.max(0, (dy - 6) / 8));
  drawCreature(ctx, pip, t * dx * (1 + .38 * near), t * (dy + 9 * near), 9.2, time, {
    shades: true, hop: t, happy: false, facing: (t < .85 ? dx : -dx) >= 0 ? 1 : -1,
  });

  ctx.save();
  ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
  ctx.scale(.76 + .24 * t, .76 + .24 * t);
  circle(ctx, 0, 0, pawRadius - 2 + pulse * 2);
  ctx.fillStyle = "#29ceff80";
  ctx.fill();
  circle(ctx, 0, 0, 9.1);
  ctx.fillStyle = "#f0feff";
  ctx.fill();
  ctx.strokeStyle = "#0c4199";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#1268f1";
  paw(ctx, 7.25);
  ctx.restore();

  star(ctx, 8, -7, 2.5 + pulse * 1.7, 4, .37);
  ctx.fillStyle = "#fff5a1";
  ctx.fill();
  if (labels) {
    const label = `Tap · ${clue.step}/${clue.total}`;
    ctx.font = "bold 8px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    roundRect(ctx, left, top, badgeWidth, badgeHeight, 6);
    ctx.fillStyle = "#103c90";
    ctx.fill();
    ctx.strokeStyle = "#9dffff";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.fillText(label, left + badgeWidth / 2, top + badgeHeight / 2);
  }
  ctx.restore();
}
