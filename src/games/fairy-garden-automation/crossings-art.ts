// Travel is drawn in the same coordinate system as crops, buildings and
// blueprint tiles. Only the sea turns with the surface. Banners and riders
// stay upright while the player rotates the garden.
import { PORTS, type Atlas } from "./atlas";
import { chartRoute, cloud, drawIslet, pier, vehicle, type Course } from "./atlas-art";
import type { GardenCamera } from "./camera";
import { ellipse, roundRect, star } from "./draw";
import { ISLES, ORIGINS, STATIONS, regionIndex } from "./geography";
import { GLOBE_RADIUS, GLOBE_TILES, globePoint } from "./globe";
import { gemColor, RAINBOW_STOPS } from "./palette";
import { terrainAt, type World, type Pos } from "./world";

type Ctx = CanvasRenderingContext2D;

let ocean: HTMLCanvasElement | undefined;
const span = 2 * GLOBE_RADIUS + 4;
const left = 390 - span / 2, top = 300 - span / 2;

// Each lagoon is a rectangular plot on the grid, curved by the globe. Trace
// just the perimeter instead of filling and stroking 25,600 individual tiles.
function coastline({ x, y }: Pos) {
  const path = new Path2D();
  const index = regionIndex(x, y);
  while (regionIndex(x - 1, y) === index) x--;
  while (regionIndex(x, y - 1) === index) y--;
  const p = globePoint(x - .5, y - .5);
  path.moveTo(p.x, p.y);
  for (const [dx, dy] of [[1,0], [0,1], [-1,0], [0,-1]] as const) {
    do {
      const point = globePoint(x + (dx + dy) / 2, y + (dy - dx) / 2);
      path.lineTo(point.x, point.y);
      if (regionIndex(x + dx, y + dy) !== index) break;
      x += dx;
      y += dy;
    } while (true);
  }
  path.closePath();
  return path;
}

function oceanLayer(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  // Cap the cache below 15 MiB even for a 3,500-unit globe.
  canvas.width = canvas.height = Math.min(1920, span);
  const c = canvas.getContext("2d")!;
  const scale = canvas.width / span;
  c.scale(scale, scale);
  c.translate(-left, -top);
  const water = c.createRadialGradient(360, 214, 415, 390, 300, GLOBE_RADIUS);
  water.addColorStop(0, "#2465a8");
  water.addColorStop(.35, "#194e96");
  water.addColorStop(.77, "#203477");
  water.addColorStop(.96, "#1e205a");
  water.addColorStop(1, "#395dac");
  c.fillStyle = water;
  c.beginPath();
  c.arc(390, 300, GLOBE_RADIUS, 0, 2 * Math.PI);
  c.fill();
  // Leave home transparent so its original moving sun glints shine through.
  const edge = coastline({ x: 8, y: 8 });
  const shallows = c.createRadialGradient(390, 300, 170, 390, 300, 690);
  shallows.addColorStop(0, "#fff");
  shallows.addColorStop(.48, "#ffffffdd");
  shallows.addColorStop(1, "#ffffff29");
  c.fillStyle = shallows;
  c.globalCompositeOperation = "destination-out";
  c.fill(edge);
  c.globalCompositeOperation = "source-over";
  for (const [i, tile] of ISLES.entries()) {
    const path = coastline(tile);
    const p = globePoint(tile.x, tile.y);
    const g = c.createRadialGradient(p.x, p.y, 64, p.x, p.y, 610);
    g.addColorStop(0, ["#95fbd6", "#b1edc6", "#ffdac7", "#fff5ff", "#f4b4ef"][i]!);
    g.addColorStop(.52, ["#57e4ceca", "#53d4c9ca", "#e0a5cdca", "#c4a8ffca", "#c084e1ca"][i]!);
    g.addColorStop(1, "#57bfff33");
    c.fillStyle = g;
    c.fill(path);
    edge.addPath(path);
  }
  const wave = new Path2D();
  for (const { x, y, point } of GLOBE_TILES) {
    const seed = Math.abs((x * 239 + y * 877 + x * y * 37) % 229);
    if (seed % 9 !== 0 || regionIndex(x, y) === -1) continue;
    const n = 3 + seed % 5;
    wave.moveTo(point.x - n, point.y);
    wave.quadraticCurveTo(point.x, point.y + 3, point.x + n, point.y);
    if (seed % 2) {
      wave.moveTo(point.x, point.y + 5);
      wave.lineTo(point.x + n * .8, point.y + 5);
    }
  }
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 1.9;
  c.strokeStyle = "#cbffff59";
  c.stroke(wave);
  c.shadowBlur = 24 * scale;
  c.shadowColor = "#0b2877d9";
  c.strokeStyle = "#175b8a44";
  c.lineWidth = 18;
  c.stroke(edge);
  c.shadowBlur = 0;
  c.strokeStyle = "#3ef2ec44";
  c.lineWidth = 8;
  c.stroke(edge);
  c.strokeStyle = "#cefff6a6";
  c.lineWidth = 1.6;
  c.stroke(edge);
  return canvas;
}

export function drawDarkOcean(ctx: Ctx): void {
  const m = ctx.getTransform();
  // Do not allocate or draw this layer until the user sees a distant coast.
  const x = 390 * m.a + 300 * m.c + m.e, y = 390 * m.b + 300 * m.d + m.f;
  const farthest = Math.hypot(Math.max(x, ctx.canvas.width - x), Math.max(y, ctx.canvas.height - y));
  if (farthest < 480 * Math.hypot(m.a, m.b)) return;
  ctx.drawImage(ocean ??= oceanLayer(), left, top, span, span);
}

// A growing shore moves its jetty. Boats and the open span of the railroad
// cross the water between dry tiles, without sailing over reclaimed fields.
export function shoreEnds(world: World, i: number): [Pos, Pos] {
  const origin = ORIGINS[i]!, isle = ISLES[i]!;
  const dx = isle.x - origin.x, dy = isle.y - origin.y;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  let start = origin, end = isle;
  for (let j = 1; j < n; j++) {
    const x = Math.round(origin.x + j * dx / n), y = Math.round(origin.y + j * dy / n);
    if (terrainAt(world, x, y) === "water") continue;
    if (regionIndex(x, y) === -1) start = { x, y };
    else {
      end = { x, y };
      break;
    }
  }
  return [start, end];
}

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, r = 2) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function tunnel(ctx: Ctx, p: Pos) {
  ctx.save();
  ctx.translate(p.x, p.y);
  for (const [w, color] of [[13,"#4c3557"],[11,"#edaf70"],[8,"#292044"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -6, w, Math.PI, 2 * Math.PI);
    ctx.lineTo(w, 2);
    ctx.lineTo(-w, 2);
    ctx.fill();
  }
  rect(ctx, "#fff1a6", -3, -19, 6, 6);
  ctx.restore();
}

function track(ctx: Ctx, a: Pos, b: Pos) {
  const len = Math.hypot(b.y - a.y, b.x - a.x);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  rect(ctx, "#15366bb8", 2, -3, len, 11);
  rect(ctx, "#84485d", 0, -5, len, 10);
  ctx.fillStyle = "#efad6a";
  for (let x = 0; x < len; x += 6) ctx.fillRect(x, -6, 3, 12);
  for (const y of [-3.5, 3.5]) {
    ctx.fillStyle = "#592e56";
    ctx.fillRect(0, y - 1, len, 2.5);
    ctx.fillStyle = "#e6e4ff";
    ctx.fillRect(0, y - .7, len, 1);
  }
  ctx.restore();
}

function portal(ctx: Ctx, p: Pos, time: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ellipse(ctx, 0, 0, 16, 8);
  ctx.fillStyle = "#723eaf92";
  ctx.fill();
  ctx.lineWidth = 1.8;
  const n = RAINBOW_STOPS.length, span = 2 * Math.PI / n;
  for (let j = 0; j < n; j++) {
    const a = time * 1.6 + j * span;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7, 0, a, a + span);
    ctx.strokeStyle = RAINBOW_STOPS[j]!;
    ctx.stroke();
    star(ctx, 13 * Math.cos(a), 6 * Math.sin(a) - 8 * (1 - Math.cos(2 * a)), 2.3, 4);
    ctx.fillStyle = "#fffbe6";
    ctx.fill();
  }
  ctx.restore();
}

function islandWeather(ctx: Ctx, world: World, tile: Pos, i: number, camera: GardenCamera, time: number) {
  if (i < 3) return;
  for (let j = 0; j < 15; j++) {
    const theta = j * 2 * Math.PI / 15;
    const x = tile.x + Math.cos(theta) * 9;
    const y = tile.y + Math.sin(theta) * 9;
    if (terrainAt(world, Math.round(x), Math.round(y)) !== "water") continue;
    const p = camera.orient(globePoint(x, y));
    const t = Math.sin(time + j * 3.4);
    if (i === 3) {
      if (j % 2) cloud(ctx, p.x + t * 4, p.y + t * 2, .34 + j % 3 * .045);
    } else {
      star(ctx, p.x, p.y, 4 + 3 * t, 4, .3);
      ctx.fillStyle = RAINBOW_STOPS[j % RAINBOW_STOPS.length]!;
      ctx.fill();
      ctx.strokeStyle = "#fffcea";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function banner(ctx: Ctx, p: Pos, zoom: number, name: string, detail: string, tint: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const size = Math.max(.65, 1 / zoom);
  ctx.scale(size, size);
  ctx.textAlign = "center";
  ctx.font = "800 12px ui-rounded, system-ui, sans-serif";
  const w = Math.max(ctx.measureText(name).width, ctx.measureText(detail).width) + 23;
  rect(ctx, "#25214be8", -w/2, -16, w, 33, 12);
  rect(ctx, tint, -w/2 + 5, -7, 3.5, 15);
  ctx.fillStyle = "#fffaf2";
  ctx.fillText(name, 2, -2);
  ctx.fillStyle = "#c2efff";
  ctx.font = "650 10.5px ui-rounded, system-ui, sans-serif";
  ctx.fillText(detail, 2, 11);
  ctx.restore();
}

function workBar(ctx: Ctx, p: Pos, progress: number, time: number) {
  rect(ctx, "#412d57", p.x - 17, p.y + 6, 34, 7, 4);
  rect(ctx, "#ffd269", p.x - 15, p.y + 8, 30 * progress, 3);
  star(ctx, p.x - 15 + 30 * progress, p.y + 9, 3 + Math.sin(time * 8), 4);
  ctx.fillStyle = "#fff2ad";
  ctx.fill();
}

export function drawCrossings(
  ctx: Ctx, world: World, atlas: Atlas, time: number, camera: GardenCamera, labels: boolean,
): void {
  const orient = ({ x, y }: Pos) => camera.orient(globePoint(x, y));
  const m = ctx.getTransform();
  const visible = (p: Pos) => {
    const x = m.a * p.x + m.e, y = m.d * p.y + m.f;
    const pad = Math.max(130 * m.a, m.a / camera.zoom * 90);
    return x + pad > 0 && x - pad < ctx.canvas.width && y + pad > 0 && y - pad < ctx.canvas.height;
  };
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  for (const [i, tile] of ISLES.entries()) {
    const route = atlas.routes[i]!, port = PORTS[i]!;
    const landing = orient(tile), reached = route.trips > 0;
    const start = orient(STATIONS[i]!);
    const showIsland = visible(landing);
    if (showIsland) {
      islandWeather(ctx, world, tile, i, camera, time);
      if (!reached) {
        drawIslet(ctx, i, landing.x, landing.y, .8, time, chartRoute(atlas, i), !!route.build);
      } else if (i === 4) {
        portal(ctx, landing, time);
      } else {
        // The flag sits on the clickable landing, leaving the surrounding
        // fields and roads unobstructed even as the island grows.
        rect(ctx, "#5e4066", landing.x - 2, landing.y - 23, 3, 24);
        ctx.beginPath();
        ctx.moveTo(landing.x, landing.y - 23);
        ctx.lineTo(landing.x + 16, landing.y - 18);
        ctx.lineTo(landing.x, landing.y - 12);
        ctx.closePath();
        ctx.fillStyle = gemColor(route.specialty).fill;
        ctx.fill();
        ctx.strokeStyle = "#fff6dd";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    if (route.build) workBar(ctx, start, route.build.progress, time);
    if (route.unlocked || route.build) {
      const [from, to] = i < 2 ? shoreEnds(world, i) : [ORIGINS[i]!, tile];
      const a = orient(from), b = orient(to);
      const dx = b.x - a.x, dy = b.y - a.y;
      const bend = [0, 0, .07, -.1, .06][i]!;
      const course: Course = [a.x, a.y, a.x + dx / 2 - dy * bend, a.y + dy / 2 + dx * bend, b.x, b.y];
      if (i === 0) {
        const angle = Math.atan2(dy, dx);
        for (const p of [a, b]) {
          if (p === b && !reached) break;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(.56, .56);
          pier(ctx, 0, 0, angle);
          ctx.restore();
        }
      } else if (i === 1) {
        const portion = route.build?.progress ?? 1;
        track(ctx, a, { x: a.x + dx * portion, y: a.y + dy * portion });
        tunnel(ctx, a);
        if (reached) tunnel(ctx, b);
      } else if (i === 4) portal(ctx, a, time);
      if (route.unlocked && (route.phase !== "home" || i <= 1)) {
        const size = i === 1 ? Math.min(.58, Math.hypot(dx, dy) / 96) : .55;
        vehicle(ctx, i, chartRoute(atlas, i), time, course, size);
      }
    }
    if (showIsland && labels) {
      const detail = route.build ? "Building " + Math.floor(100 * route.build.progress) + "%"
        : !route.unlocked ? "Needs " + port.vehicle.toLowerCase()
        : !reached ? "First crossing" : "Landing · " + port.vehicle;
      const dy = reached ? -232 - Math.max(20 / camera.zoom, 13) : 45 + 19 / camera.zoom;
      banner(ctx, { x: landing.x, y: landing.y + dy }, camera.zoom, port.name, detail, gemColor(route.specialty).fill);
    }
  }
  ctx.restore();
}
