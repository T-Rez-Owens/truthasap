import type { GardenCamera } from "./camera";
import { beltReady, type Belt, type BeltLoad } from "./belts";
import { BASE_BELT_SPEED, beltSpeed } from "./upgrades";
import { circle, drawGem, ellipse, roundRect } from "./draw";
import { LIFT, STEP, TILE_H, TILE_W, tileToScreen, type IsoView, type ScreenPoint } from "./iso";
import { ROAD_COLORS, drawTileDetail, worldBox } from "./iso-draw";
import { globePath, globePoint } from "./globe";
import { roadAt, tileSpeed } from "./roads";
import { drawRoadRibbon, roadColor } from "./track-art";
import { indexOfTile, structureAt, heightAt, type Pos, type World } from "./world";

type Ctx = CanvasRenderingContext2D;
type Thing = { depth: number; draw: () => void };
const DARK = "#493958";
const index = (p: Pos) => indexOfTile(p.x, p.y);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function ease(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

function line(ctx: Ctx, a: ScreenPoint, b: ScreenPoint, width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawRoad(ctx: Ctx, world: World, p: ScreenPoint, x: number, y: number, time: number): void {
  const level = Math.max(world.roads.valley, world.roads.meadows);
  drawTileDetail(ctx, "road", p, x, y, time, level);
  // Edge stones only on the verge. At junctions the paving continues through.
  ctx.save();
  ctx.lineCap = "round";
  const ends: ScreenPoint[] = [];
  for (const { dx, dy } of Object.values(STEP)) {
    const sx = dx - dy;
    const sy = dx + dy;
    if (roadAt(world, x + dx, y + dy) || structureAt(world, x + dx, y + dy)) {
      ends.push({ x: p.x + sx * TILE_W / 4, y: p.y + sy * TILE_H / 4 });
      continue;
    }
    const from = { x: p.x + sx * 20, y: p.y };
    const to = { x: p.x, y: p.y + sy * 10 };
    line(ctx, from, to, 2.2, "rgba(102,67,51,.5)");
    from.y -= 0.5;
    to.y -= 0.5;
    line(ctx, from, to, 1.2, "#fff0ca");
  }
  drawRoadRibbon(ctx, p, ends, roadColor(world, x, y), 5);
  ctx.restore();
}

// Branches share the projected edge midpoint with the adjoining tile.
// Draw all the shoulders before the paving to keep intersections open.
function drawGlobeRoad(ctx: Ctx, world: World, p: ScreenPoint, x: number, y: number): void {
  const level = Math.min(ROAD_COLORS.length - 1, Math.round((tileSpeed(world, x, y) - 1.5) * 4));
  const ends: ScreenPoint[] = [];
  for (const { dx, dy } of Object.values(STEP)) {
    if (roadAt(world, x + dx, y + dy) || structureAt(world, x + dx, y + dy)) {
      ends.push(globePoint(x + dx / 2, y + dy / 2));
    }
  }
  ctx.save();
  globePath(ctx, x, y);
  ctx.clip();
  ctx.lineCap = "round";
  for (const [color, width] of [["#995973", 16], ["#ffdfaa", 14], [ROAD_COLORS[level]!, 11]] as const) {
    circle(ctx, p.x, p.y, width / 2);
    ctx.fillStyle = color;
    ctx.fill();
    for (const end of ends) line(ctx, p, end, width, color);
  }
  const color = roadColor(world, x, y);
  if (color >= 0) drawRoadRibbon(ctx, p, ends, color, 5.8);
  else for (const end of ends) {
    const a = { x: mix(p.x, end.x, 0.44), y: mix(p.y, end.y, 0.44) };
    const b = { x: mix(p.x, end.x, 0.79), y: mix(p.y, end.y, 0.79) };
    line(ctx, a, b, 2, "#fff2cf");
  }
  ctx.restore();
}

// Each neighboring tile contributes half the track, so the map can still
// shade a selected tile and draw vehicles over the belt in normal depth order.
interface Rail {
  next: number;
  dx: number;
  dy: number;
  incoming: boolean;
  accent: string;
  building: boolean;
}

function drawTrack(ctx: Ctx, p: ScreenPoint, rails: Rail[], crop: boolean, distance: number, globe: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!globe) ctx.scale(1, 0.5);
  if (crop) ctx.globalAlpha = 0.72;
  const width = crop ? 10 : 15;
  // Join every branch at the hub before drawing the inner surface.
  ctx.lineJoin = "round";
  for (const rail of rails) {
    const { dx, dy, accent, building } = rail;
    const mid = { x: 0, y: 0 };
    const end = { x: dx, y: dy };
    line(ctx, mid, end, width, building ? "#d49042" : DARK);
    line(ctx, mid, end, width - 2.5, accent);
  }
  for (const { dx, dy, building } of rails) {
    line(ctx, { x: 0, y: 0 }, { x: dx, y: dy }, width - 6, building ? "#bd863c" : "#554c71");
  }
  circle(ctx, 0, 0, (width - 6) / 2);
  ctx.fillStyle = rails[0]!.building ? "#bd863c" : "#554c71";
  ctx.fill();

  for (const { dx, dy, incoming, building, accent } of rails) {
    ctx.save();
    ctx.rotate(Math.atan2(dy, dx));
    const length = Math.hypot(dx, dy);
    const sign = incoming ? -1 : 1;
    const offset = building ? 0.5 : (distance * 4) % 1;
    const r = (width - 6) / 2;
    ctx.fillStyle = building ? "#ffe8af" : "#887f9e";
    for (let i = 0; i < 2; i++) {
      const t = (i + offset) / 2;
      ctx.fillRect((incoming ? 1 - t : t) * length - 0.85, -r, 1.7, 2 * r);
    }
    // One chevron per tile, always pointing toward the destination.
    const phase = distance % 1;
    const travel = (incoming ? 1 - phase : phase) * 2;
    if (!building && travel < 1) {
      const u = travel * length;
      ctx.beginPath();
      ctx.moveTo(u - sign * 2, -r);
      ctx.lineTo(u + sign * 2, 0);
      ctx.lineTo(u - sign * 2, r);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawCargo(ctx: Ctx, at: ScreenPoint, load: BeltLoad, time: number): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  ellipse(ctx, 0, 5, 7, 2.6);
  ctx.fillStyle = "rgba(40,25,61,.28)";
  ctx.fill();
  if (load.gems?.length) {
    const n = Math.min(3, load.gems.length);
    for (let i = 0; i < n; i++) {
      const x = i === 2 || n === 1 ? 0 : i === 0 ? -3.2 : 3.2;
      drawGem(ctx, load.gems[i]!, x, i === 2 ? -4 : 0, n === 1 ? 5 : 3.8, time);
    }
  } else if (load.wood) {
    ctx.lineCap = "round";
    for (let i = 0; i < Math.min(3, load.wood); i++) {
      const x = i === 2 ? 0 : i === 0 ? 2.5 : -2.5;
      const y = i === 2 ? -4 : -x * 0.5;
      const cut = { x: x + 4, y: y + 2 };
      line(ctx, { x: x - 4, y: y - 2 }, cut, 5.6, "#7e4229");
      line(ctx, { x: x - 4, y: y - 3 }, cut, 2.4, "#bf713a");
      ellipse(ctx, cut.x, cut.y, 2.3, 2);
      ctx.fillStyle = "#ffd894";
      ctx.fill();
      circle(ctx, cut.x, cut.y, 0.9);
      ctx.fillStyle = "#b86538";
      ctx.fill();
    }
  } else {
    // A rolled blueprint in a blue sleeve with a pale folded edge.
    ctx.rotate(-0.38);
    roundRect(ctx, -5, -6, 10, 12, 1.5);
    ctx.fillStyle = "#478cef";
    ctx.fill();
    ctx.strokeStyle = "#294884";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#eaf9ff";
    ctx.fillRect(-4.5, -5.5, 9, 2);
    ctx.fillRect(-3, -1, 6, 1);
    ctx.fillRect(-3, 1, 4, 1);
  }
  ctx.restore();
}

// A two-piece boom with telescoping pistons. The gripper closes around the
// real pickup point, carries the load over the base, then reopens to release.
function drawInserter(ctx: Ctx, p: ScreenPoint, pin: ScreenPoint, grip: number, belt: Belt, seeder: boolean): void {
  ctx.save();
  const color = belt.kind === "gem" ? "#f48dcc" : "#ffbe42";
  if (belt.build !== undefined && belt.build < 1) {
    worldBox(ctx, p, 0, 0, 0.29, 0.29, 0, 4, "#ffbd50");
    roundRect(ctx, p.x - 14, p.y - 16, 28, 5, 2);
    ctx.fillStyle = DARK;
    ctx.fill();
    ctx.fillStyle = "#ffe68c";
    ctx.fillRect(p.x - 13, p.y - 15, 26 * belt.build, 3);
    ctx.restore();
    return;
  }
  worldBox(ctx, p, 0, 0, 0.23, 0.23, 0, 5, color);
  if (seeder) {
    // A small green seed hopper beside the pink arm.
    worldBox(ctx, p, -0.2, 0.2, 0.14, 0.14, 0, 7, "#55c788");
    for (const dx of [-3, 0, 3]) {
      circle(ctx, p.x - 9.6 + dx, p.y - (dx ? 7 : 9), 1.8);
      ctx.fillStyle = "#ffeb8c";
      ctx.fill();
    }
  }
  const shoulder = { x: p.x, y: p.y - 7 };
  const elbow = {
    x: mix(p.x, pin.x, 0.45) + 3,
    y: Math.min(pin.y, shoulder.y) - Math.max(5, 12 - Math.abs(pin.x - p.x) * 0.2),
  };
  ctx.lineCap = "round";
  for (const [a, b] of [[shoulder, elbow], [elbow, pin]] as const) {
    line(ctx, a, b, 4, DARK);
    line(ctx, a, b, 2.3, "#e8f9ff");
    const sleeve = { x: mix(a.x, b.x, 0.55), y: mix(a.y, b.y, 0.55) };
    line(ctx, a, sleeve, 6, DARK);
    line(ctx, a, sleeve, 4, color);
  }
  for (const joint of [shoulder, elbow, pin]) {
    circle(ctx, joint.x, joint.y, 3);
    ctx.fillStyle = DARK;
    ctx.fill();
    circle(ctx, joint.x, joint.y, 1.65);
    ctx.fillStyle = joint === shoulder ? belt.draining ? "#ff954a" : "#95ffd0" : "#f6f1ff";
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    const tip = { x: pin.x + side * (7 - 2 * grip), y: pin.y + 4 };
    line(ctx, pin, tip, 2.4, DARK);
    line(ctx, tip, { x: tip.x - grip * side * 1.5, y: tip.y + 3 }, 2.4, DARK);
  }
  ctx.restore();
}

function queueLoads(ctx: Ctx, world: World, view: IsoView | null, time: number, belt: Belt, things: Thing[], camera: GardenCamera): void {
  const project = (p: Pos) => view ? tileToScreen(view, p.x, p.y, heightAt(world, p.x, p.y))
    : camera.orient(globePoint(p.x, p.y));
  const p = project(belt);
  const length = belt.path.length - 1;
  // Reserve a short part of the actual travel time for the arm. A one-tile
  // run has a shorter pickup than a cross-island delivery. Keep this fraction
  // constant so the arm and belt speed up together as load.t advances faster.
  const pickup = Math.min(0.5, 0.5 * BASE_BELT_SPEED / length);
  const side = project(belt.path[1]!).x < p.x ? 1 : -1;
  const rest = { x: p.x + side * 12, y: p.y - 14 + Math.sin(time * 2 + belt.x) };
  let pin = rest;
  let grip = 0;
  let armDepth = p.y;
  for (const load of belt.loads) {
    if (load.t < pickup) {
      const phase = load.t / pickup;
      const at = project(load.from);
      const extend = ease(phase / 0.25);
      const carry = ease((phase - 0.25) / 0.75);
      const cargo = {
        x: mix(at.x, p.x, carry),
        y: mix(at.y - (load.gems ? 7 : 13), p.y - 5, carry) - 11 * Math.sin(carry * Math.PI),
      };
      pin = { x: mix(rest.x, cargo.x, extend), y: mix(rest.y, cargo.y - 6, extend) };
      grip = ease((phase - 0.18) / 0.1) - ease((phase - 0.85) / 0.15);
      armDepth = Math.max(armDepth, at.y);
      things.push({ depth: armDepth + 0.1, draw: () => drawCargo(ctx, cargo, load, time) });
      continue;
    }
    const distance = (load.t - pickup) / (1 - pickup) * length;
    if (distance < 0.65 && load.t < 1) {
      const retract = ease(distance / 0.65);
      pin = { x: mix(p.x, rest.x, retract), y: mix(p.y - 11, rest.y, retract) };
    }
    const i = Math.min(Math.floor(distance), length - 1);
    const a = belt.path[i]!;
    const b = belt.path[i + 1]!;
    const k = distance - i;
    const from = project(a);
    const to = project(b);
    const spot = view ? { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) }
      : project({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) });
    const cargo = { x: spot.x, y: spot.y - 5 };
    things.push({ depth: spot.y + 0.1, draw: () => drawCargo(ctx, cargo, load, time) });
  }
  const seeder = world.upgrades.seeders > 0 && belt.kind === "gem" && beltReady(belt);
  things.push({ depth: armDepth + 0.12, draw: () => drawInserter(ctx, p, pin, grip, belt, seeder) });
}

// Index each shared stretch just once per frame, rather than scanning every
// belt for every tile. Inserters and loads share the map's normal depth sort.
export function prepareTransit(ctx: Ctx, world: World, view: IsoView | null, time: number, things: Thing[], camera: GardenCamera) {
  const distance = time * beltSpeed(world);
  const tracks = new Map<number, Rail[]>();
  for (const belt of world.belts) {
    const accent = belt.kind === "gem" ? "#ffb6ee" : "#ffdc75";
    const progress = (belt.build ?? 1) * (belt.path.length - 1);
    function half(at: Pos, to: Pos, incoming: boolean, building: boolean) {
      const key = index(at);
      const rails = tracks.get(key) ?? [];
      const other = rails.findIndex(rail => rail.next === index(to));
      if (other >= 0 && (!rails[other]!.building || building)) return;
      const dx = to.x - at.x;
      const dy = to.y - at.y;
      const center = globePoint(at.x, at.y);
      const end = globePoint(at.x + dx / 2, at.y + dy / 2);
      const rise = view ? heightAt(world, to.x, to.y) - heightAt(world, at.x, at.y) : 0;
      rails[other < 0 ? rails.length : other] = {
        next: index(to),
        dx: view ? (dx - dy) * TILE_W / 4 : end.x - center.x,
        dy: view ? (dx + dy) * TILE_H / 2 - rise * LIFT : end.y - center.y,
        incoming, accent: building ? "#ffe2a6" : accent, building,
      };
      tracks.set(key, rails);
    }
    for (let i = 1; i < belt.path.length; i++) {
      const from = belt.path[i - 1]!;
      const to = belt.path[i]!;
      half(from, to, false, progress < i);
      half(to, from, true, progress < i);
    }
    queueLoads(ctx, world, view, time, belt, things, camera);
  }
  return (x: number, y: number, p: ScreenPoint): void => {
    const key = indexOfTile(x, y);
    if (!view && roadAt(world, x, y)) drawGlobeRoad(ctx, world, p, x, y);
    if (view && world.paths.has(key)) drawRoad(ctx, world, p, x, y, time);
    const rails = tracks.get(key);
    if (rails) drawTrack(ctx, p, rails, world.plots.has(key), distance, !view);
  };
}
