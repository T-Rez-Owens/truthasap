import { circle, ellipse, roundRect } from "./draw";
import { gemColor } from "./palette";
import type { Expansion } from "./expansion";
import { GLOBE_RADIUS, globePath, globePoint } from "./globe";
import { terrainAt, type Pos, type World } from "./world";

type Ctx = CanvasRenderingContext2D;
type Delivery = NonNullable<Expansion["job"]>;

export const FILL_COLORS = { grass: "#c28254", field: "#ff95c2", mud: "#e39a57" };

// Thousands of stationary prints share one transparent layer. Rebuild only
// when a brush replaces the plan or a worker completes a tile. The camera
// can still pan, zoom and spin the layer just like the rest of the island.
type Layer = {
  canvas: HTMLCanvasElement;
  fields: Expansion["plan"];
  roads: World["paving"]["plan"];
  count: number;
  land: number;
};
const layers = new WeakMap<World, Layer>();
const span = GLOBE_RADIUS * 2 + 10;
const left = 390 - span / 2, top = 300 - span / 2;

function blueprints(world: World, state: Expansion) {
  const roads = world.paving.plan;
  const count = roads.length + state.plan.length;
  const old = layers.get(world);
  if (old && old.fields === state.plan && old.roads === roads && old.count === count &&
      old.land === world.land.size) return old.canvas;
  const canvas = old?.canvas ?? document.createElement("canvas");
  if (!old) canvas.width = canvas.height = Math.min(2048, Math.ceil(span * 1.5));
  const c = canvas.getContext("2d")!;
  const scale = canvas.width / span;
  c.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  c.clearRect(left, top, span, span);
  const dense = count > 60;
  c.setLineDash(dense ? [2, 5] : [4, 3]);
  c.lineWidth = dense ? .7 : 1.3;
  for (const site of state.plan) {
    if (terrainAt(world, site.x, site.y) === site.terrain) continue;
    globePath(c, site.x, site.y);
    c.fillStyle = FILL_COLORS[site.terrain] + (dense ? "25" : "55");
    c.fill();
    c.strokeStyle = dense ? "#f9edff65" : "#ffffffcb";
    c.stroke();
  }
  for (const road of roads) {
    const color = road.color < 0 ? "#9491c6" : gemColor(road.color).fill;
    globePath(c, road.x, road.y);
    c.fillStyle = color + "85";
    c.fill();
    c.strokeStyle = "#ffffffcc";
    c.stroke();
    const p = globePoint(road.x, road.y);
    c.fillStyle = "#48345b";
    c.fillRect(p.x - 5, p.y - 2, 10, 4);
    c.fillStyle = "#fffceb";
    c.fillRect(p.x - 3, p.y - .7, 6, 1.4);
  }
  layers.set(world, { canvas, fields: state.plan, roads, count, land: world.land.size });
  return canvas;
}

export function drawPlans(ctx: Ctx, world: World, state: Expansion, time: number, hidden = false): void {
  if (!state.plan.length && !world.paving.plan.length) return;
  if (!hidden) ctx.drawImage(blueprints(world, state), left, top, span, span);
  for (const job of [state.job, world.paving.job]) {
    if (!job) continue;
    const worker = world.walkers.find(w => w.id === job.worker);
    if (!worker) continue;
    ctx.save();
    globePath(ctx, job.site.x, job.site.y);
    ctx.fillStyle = "#ffcb7899";
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "#fff1a6";
    ctx.stroke();
    const p = globePoint(worker.x, worker.y);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    for (const step of worker.path) {
      const pt = globePoint(step.x, step.y);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = "#54326794";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([1, 6]);
    ctx.lineDashOffset = -time * 14;
    ctx.strokeStyle = "pickup" in job ? "#fff5b9" : "#b6f6ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
    const goal = job.loaded ? job.site : "pickup" in job ? job.pickup : worker.path.at(-1) ?? worker;
    const to = globePoint(goal.x, goal.y);
    circle(ctx, to.x, to.y, 7 + 2 * Math.sin(time * 5));
    ctx.strokeStyle = "#ffef80";
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBasket(ctx: Ctx, p: Pos, job: Delivery, time: number): void {
  ctx.save();
  ctx.translate(p.x, p.y - 23 + Math.sin(time * 9) * 1.2);
  ctx.strokeStyle = "#61394a";
  ctx.lineWidth = 1.25;
  ctx.fillStyle = "#d8934b";
  roundRect(ctx, -7, -3, 14, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6e402f";
  ellipse(ctx, 0, -3, 7, 2.4);
  ctx.fill();
  ctx.stroke();
  if (job.loaded) {
    ctx.fillStyle = "#a8563d";
    ellipse(ctx, 0, -4, 5.9, 3.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = FILL_COLORS[job.site.terrain];
    ellipse(ctx, -1, -6, 4, 1.7);
    ctx.fill();
  }
  ctx.fillStyle = "#ffe19a";
  ctx.fillRect(-6, 1, 12, 1.6);
  ctx.restore();
}
