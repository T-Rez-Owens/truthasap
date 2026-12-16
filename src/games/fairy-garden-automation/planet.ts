import { ISLAND_TRIPS, PORTS, hasExtraSite, islandComplete, needsTrips, type Atlas } from "./atlas";
import { bridge, chartRoute, cloud, drawIslet, guide, vehicle, type ChartRoute, type Course } from "./atlas-art";
import { ellipse, roundRect, star } from "./draw";
import { drawGlobe, GLOBE_RADIUS, globePoint } from "./globe";
import { ISLES } from "./geography";
import { PEACH_GOAL, peachRate, pitSize } from "./meadow";
import { gemColor } from "./palette";
import type { World } from "./world";

type Ctx = CanvasRenderingContext2D;
type Bounds = { left: number; top: number; right: number; bottom: number };
type Hit = { index: number; x: number; y: number; r: number };
const TAU = Math.PI * 2;
const CX = 390, CY = 300;
const ORBIT = 182;
const INK = "#282150";
const HOME = -1;

// Keep the same geography as the flat chart, with the garden at the pole.
// The hit radius includes both the art and its upright two-line caption.
export function planetIslands(angle: number): Hit[] {
  const hits = [{ index: HOME, x: CX, y: CY, r: 86 }];
  for (const [index, tile] of ISLES.entries()) {
    const p = globePoint(tile.x, tile.y);
    const bearing = angle + Math.atan2(p.y - CY, p.x - CX);
    hits.push({ index, x: CX + ORBIT * Math.cos(bearing), y: CY + ORBIT * Math.sin(bearing), r: 82 });
  }
  return hits;
}

// A port follows its route around the pole. Keep the ends of each track
// outside the caption on the near shore, even when spinning due north.
function voyage({ x, y, index }: Hit): Course {
  const u = (x - CX) / ORBIT, v = (y - CY) / ORBIT;
  const bend = PORTS[index]!.vehicle === "Train" ? 0 : 21;
  const start = 72, end = ORBIT - 57;
  const middle = (start + end) / 2;
  return [
    CX + start * u, CY + start * v,
    CX + middle * u - bend * v, CY + middle * v + bend * u,
    CX + end * u, CY + end * v,
  ];
}

function shallows(ctx: Ctx, x: number, y: number, size: number, time: number) {
  const light = ctx.createRadialGradient(x, y, 5, x, y, size);
  light.addColorStop(0, "#c5ffde");
  light.addColorStop(0.69, "#65f2dc8a");
  light.addColorStop(1, "#44ece500");
  ctx.fillStyle = light;
  ellipse(ctx, x, y, size, size * 0.82);
  ctx.fill();
  for (let i = 0; i < 2; i++) {
    const t = (time * 0.32 + i * 0.5) % 1;
    const r = size * (0.63 + t * 0.29);
    ctx.strokeStyle = "#e6ffff";
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.lineWidth = 1.3;
    ellipse(ctx, x, y + 4, r, r * 0.56);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function atmosphere(ctx: Ctx, angle: number, time: number, hits: Hit[]) {
  ctx.save();
  ctx.translate(CX, CY);
  ctx.scale(257 / GLOBE_RADIUS, 257 / GLOBE_RADIUS);
  ctx.translate(-CX, -CY);
  drawGlobe(ctx, time);
  ctx.restore();
  ctx.save();
  ellipse(ctx, CX, CY, 256, 256);
  ctx.fillStyle = "#17257789";
  ctx.fill();
  ctx.clip();
  // Bands of cloud in the gaps between shipping lanes.
  for (let i = 0; i < 10; i++) {
    const bearing = angle + (i + 1.25) * TAU / 5 + 0.06 * Math.sin(i + time * 0.29);
    const radius = (i < 5 ? 226 : 146) + 10 * Math.cos(time * 0.3 + i);
    const x = CX + radius * Math.cos(bearing), y = CY + radius * Math.sin(bearing);
    const size = (i < 5 ? 0.61 : 0.38) + 0.1 * Math.sin(i * 5);
    ellipse(ctx, x + 3, y + 9, size * 52, size * 11);
    ctx.fillStyle = "#28488535";
    ctx.fill();
    ctx.globalAlpha = i < 5 ? 0.85 : 0.57;
    cloud(ctx, x, y, size);
    ctx.globalAlpha = 1;
  }
  for (const hit of hits) shallows(ctx, hit.x, hit.y, hit.index === HOME ? 98 : 79, time + hit.index * 0.79);
  ctx.restore();
}

export function planetStatus(world: World, atlas: Atlas, index: number): string {
  if (index === HOME) return "World · " + world.plots.size + " plots";
  const route = atlas.routes[index]!;
  if (route.suitReady) return "Hop at Gem pool";
  if (route.build) return "Building · " + Math.floor(100 * route.build.progress) + "%";
  if (islandComplete(atlas, index)) return route.farmed ? "Harvest complete" : "Complete";
  if (route.unlocked) {
    const trips = route.trips;
    if (trips >= ISLAND_TRIPS) return "Harvest a field";
    return PORTS[index]!.vehicle + " · " + trips + "/" + ISLAND_TRIPS + " trips";
  }
  if (index === 0 && world.meadow) {
    return world.meadow.peachReady ? "Build with dwarf" :
      peachRate(world.meadow) + "/" + PEACH_GOAL + " grass/min";
  }
  const left = needsTrips(atlas, index);
  if (left) return left + " " + PORTS[index - 1]!.name + (left === 1 ? " trip" : " trips");
  const previous = atlas.routes[index - 1];
  if (previous && !previous.farmed && !hasExtraSite(previous)) return "Harvest " + PORTS[index - 1]!.name;
  if (index === 1 && world.meadow && world.meadow.depth < 2) return "Raise mountain";
  if (index === 2 && world.meadow && pitSize(world.meadow) < 2) return "Expand mud pit";
  return ["Build with dwarf", "Tunnel by train", "Fly over the pit", "Hot air balloon", "Bunny suit hop"][index]!;
}

function label(ctx: Ctx, hit: Hit, caption: string, route?: ChartRoute) {
  const home = hit.index === HOME;
  const w = home ? 126 : 120;
  const highlight = home || route?.complete;
  const locked = route && !route.unlocked;
  ctx.save();
  ctx.translate(hit.x, hit.y + (home ? 40 : 35));
  roundRect(ctx, -w / 2, -16, w, 37, 15);
  ctx.fillStyle = "#22245769";
  ctx.fill();
  roundRect(ctx, -w / 2, -19, w, 37, 15);
  ctx.fillStyle = highlight ? "#ffe89b" : locked ? "#322959f5" : "#fffcf1";
  ctx.fill();
  ctx.strokeStyle = highlight ? "#fff8db" : locked ? "#c1c6fc" : "#413465";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = locked ? "#ffffff" : INK;
  ctx.font = "780 13.8px ui-rounded, system-ui, sans-serif";
  const name = home ? "Garden Isle" : PORTS[hit.index]!.name;
  ctx.fillText(name, locked || highlight ? 7 : 0, -7, w - 30);
  const x = -Math.min(44, ctx.measureText(name).width / 2) - 4;
  if (locked) {
    roundRect(ctx, x - 4.5, -7, 9, 6.8, 1.5);
    ctx.fillStyle = "#ffd585";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, -7.5, 3, Math.PI, TAU);
    ctx.strokeStyle = "#ffd585";
    ctx.stroke();
  } else if (highlight) {
    star(ctx, x, -7, 6, 5);
    ctx.fillStyle = "#b55d2b";
    ctx.fill();
  }
  ctx.fillStyle = locked ? "#e0e3ff" : "#504069";
  ctx.font = "700 11px ui-rounded, system-ui, sans-serif";
  ctx.fillText(caption, 0, 7, w - 13);
  ctx.restore();
}

export function drawPlanet(
  ctx: Ctx, world: World, atlas: Atlas, time: number, angle: number, bounds: Bounds,
): Hit[] {
  const hits = planetIslands(angle);
  const ports = hits.slice(1).map(hit => ({ hit, route: chartRoute(atlas, hit.index), course: voyage(hit) }));
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  // Constrain all sky painting to the physical viewport on wide displays.
  ctx.beginPath();
  ctx.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  ctx.clip();
  atmosphere(ctx, angle, time, hits);
  for (const { hit, route, course } of ports) {
    if (PORTS[hit.index]!.vehicle === "Train" && route.unlocked) bridge(ctx, course, true, 0.36);
    else guide(ctx, course, route.unlocked, false);
  }
  drawIslet(ctx, PORTS.length, CX, CY - 3, 0.70, time, undefined, true);
  for (const { hit, route } of ports) {
    const { index, x, y } = hit;
    drawIslet(ctx, index, x, y - 2, 0.58, time, route, index === 0 && !route.unlocked);
    if (route.unlocked) {
      // The landing beacon carries the port's export color.
      ellipse(ctx, x + 34, y + 5, 3, 3);
      ctx.fillStyle = gemColor(atlas.routes[index]!.color).fill;
      ctx.fill();
      ctx.strokeStyle = "#fff8e1";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  for (const { hit, route, course } of ports) {
    if (route.unlocked) vehicle(ctx, hit.index, route, time, course, 0.47);
  }
  label(ctx, hits[0]!, planetStatus(world, atlas, HOME));
  for (const { hit, route } of ports) label(ctx, hit, planetStatus(world, atlas, hit.index), route);
  ctx.restore();
  return hits;
}
