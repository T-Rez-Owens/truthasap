import { circle, drawGem, ellipse, roundRect } from "./draw";
import { TOP_GEM } from "./palette";
import { BUILDINGS, serviceSite, type Pos, type World } from "./world";

const RIDE = 3;
// Keep the queue finite even if a player leaves a full tray overnight.
// Store gem levels in shipment order, never one animated object per unit.
export const ORE_CAPACITY = 32768;
export interface Ore {
  waiting: number[];
  cargo: number[];
  // Seconds along the cable from the mine. A loaded car travels outward,
  // an empty one returns. Cargo at RIDE waits for free space at the pool.
  position: number;
}

export function newOre(): Ore {
  return { waiting: [], cargo: [], position: 0 };
}

export function oreCount(ore: Ore): number {
  return ore.waiting.length + ore.cargo.length;
}

export function oreRoom(ore: Ore): number {
  return ORE_CAPACITY - oreCount(ore);
}

export function enqueueOre(ore: Ore, gems: number[]): void {
  let room = oreRoom(ore);
  for (const gem of gems) {
    if (room <= 0) break;
    if (!Number.isInteger(gem) || gem < 0 || gem > TOP_GEM) continue;
    ore.waiting.push(gem);
    room--;
  }
}

export function parseOre(raw: unknown): Ore {
  const ore = newOre();
  if (!raw || typeof raw !== "object") return ore;
  const { waiting, cargo, position } = raw as Partial<Ore>;
  if (Array.isArray(cargo)) {
    enqueueOre(ore, cargo.slice(0, ORE_CAPACITY));
    ore.cargo = ore.waiting;
    ore.waiting = [];
  }
  if (Array.isArray(waiting)) enqueueOre(ore, waiting.slice(0, oreRoom(ore)));
  if (typeof position === "number" && position >= 0 && position <= RIDE) ore.position = position;
  return ore;
}

export function stepOre(ore: Ore, dt: number, room: number): number[] {
  const delivered: number[] = [];
  if (!Number.isFinite(dt) || dt <= 0) return delivered;
  const space = room > 0 ? Math.floor(room) : 0;
  // Cross both ends for a long frame or offline step. Only departures can
  // pick up the new batch, and a blocked station cannot bank travel time.
  while (dt > 0) {
    if (!ore.cargo.length) {
      if (ore.position > dt) { ore.position -= dt; break; }
      dt -= ore.position;
      ore.position = 0;
      if (!ore.waiting.length) break;
      ore.cargo = ore.waiting;
      ore.waiting = [];
    }
    const remaining = RIDE - ore.position;
    if (remaining - dt > 1e-9) { ore.position += dt; break; }
    dt -= remaining;
    ore.position = RIDE;
    const count = Math.min(ore.cargo.length, space - delivered.length);
    for (let i = 0; i < count; i++) delivered.push(ore.cargo[i]!);
    ore.cargo.splice(0, count);
    if (ore.cargo.length) break;
  }
  return delivered;
}

type Ctx = CanvasRenderingContext2D;
function pulley(c: Ctx, x: number, y: number, radius: number) {
  circle(c, x, y, radius);
  c.fillStyle = "#573c54";
  c.fill();
  circle(c, x, y, radius * .55);
  c.fillStyle = "#ffd66d";
  c.fill();
}

function post(c: Ctx, p: Pos) {
  c.save();
  c.translate(p.x, p.y);
  ellipse(c, 0, 0, 5, 2.4);
  c.fillStyle = "#431d4a50";
  c.fill();
  c.fillStyle = "#633e52";
  c.fillRect(-1.8, -23, 3.6, 23);
  c.fillStyle = "#e3a35d";
  c.fillRect(-1, -23, 1.2, 22);
  pulley(c, 0, -23, 3.2);
  c.restore();
}

// Always upright after projection. The same quadratic curve locates the
// hanging bucket and its cable as the player spins the globe.
export function drawOre(ctx: Ctx, ore: Ore, time: number, orient: (p: Pos) => Pos, world?: World): void {
  const mine = world ? serviceSite(world, "mine") : BUILDINGS.mine;
  const pit = world ? serviceSite(world, "pit") : BUILDINGS.pit;
  const from = orient({ x: mine.x, y: mine.y + 1 });
  const to = orient({ x: pit.x - 1, y: pit.y });
  const t = ore.position / RIDE;
  const x = from.x + (to.x - from.x) * t;
  const y = from.y + (to.y - from.y) * t - 23 + 32 * t * (1 - t);
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 23);
  ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - 7, to.x, to.y - 23);
  ctx.strokeStyle = "#503851";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.strokeStyle = "#fff1b5";
  ctx.lineWidth = .55;
  ctx.stroke();
  post(ctx, from);
  post(ctx, to);
  if (ore.waiting.length) {
    for (let i = 0; i < Math.min(3, ore.waiting.length); i++) {
      drawGem(ctx, ore.waiting[i]!, from.x + 4 + 3.3 * i, from.y - (i === 1 ? 4 : 2), 2.7, time);
    }
  }
  ctx.translate(x, y);
  pulley(ctx, 0, 0, 2.25);
  ctx.rotate(.07 * Math.sin(time * 5) * Math.sin(t * Math.PI));
  ctx.beginPath();
  ctx.moveTo(-6, 9);
  ctx.lineTo(0, 0);
  ctx.lineTo(6, 9);
  ctx.strokeStyle = "#493453";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ellipse(ctx, 0, 9, 8, 2.2);
  ctx.fillStyle = "#3f395e";
  ctx.fill();
  const shown = Math.min(3, ore.cargo.length);
  for (let i = 0; i < shown; i++) {
    drawGem(ctx, ore.cargo[i]!, 5 * (i - (shown - 1) * .5), shown === 3 && i === 1 ? 5 : 7, 3.8, time);
  }
  roundRect(ctx, -7, 9, 14, 7, 2.4);
  ctx.fillStyle = "#398487";
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, -8, 8.5, 16, 2.4, 1);
  ctx.fillStyle = t === 1 && shown ? "#ff9365" : "#ffce6b";
  ctx.fill();
  ctx.fillStyle = "#94dfcd";
  for (const dx of [-4, 0, 4]) ctx.fillRect(dx - .65, 11.6, 1.3, 3.1);
  ctx.restore();
}
