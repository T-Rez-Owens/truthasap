// Excavator camera. All ground faces, tool joints and click targets use
// the same perspective. Coordinates are in tiles, with z pointing up.
import { drawCreature, drawGem, ellipse, star } from "./draw";
import { findCreatureKind } from "./creatures";
import { isDarkOcean } from "./geography";
import { dirtColor, drawGrassCrop } from "./globe-tiles";
import { STEP, type Facing } from "./iso";
import {
  drawBoulder, drawBramble, drawDigSpot, drawGarage, drawMachine, drawMineDoor,
  drawPitFountain, drawShed, drawShopStall, drawTree, drawWorkshop,
} from "./iso-draw";
import { gemColor, shade } from "./palette";
import { roadAt } from "./roads";
import { REACH, problem, relief } from "./sandbox";
import { drawRoadRibbon, roadColor } from "./track-art";
import {
  structureAt, heightAt, inMap, indexOfTile, plotAt, spotAt, terrainAt, treeAt,
  type Machine, type Pos, type Terrain, type World,
} from "./world";

type Ctx = CanvasRenderingContext2D;
type Bounds = { left: number; right: number; top: number; bottom: number };
type Tool = "scoop" | "dump";
type Motion = { at: Pos; kind: Tool; progress: number };
interface Projected extends Pos { scale: number }
const TAU = Math.PI * 2;
const LEVEL = 0.34;
const TILE = 77;
const HORIZON = 86;
const PITCH = 0.58, VERTICAL = Math.sqrt(1 - PITCH ** 2), DISTANCE = 12;
const FACES: Facing[] = ["ne", "se", "sw", "nw"];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function ease(n: number) {
  const t = Math.min(1, Math.max(n, 0));
  return t * t * (3 - 2 * t);
}

export function sandboxStep(angle: number, direction: Facing): Facing {
  const turns = Math.round(4 * angle / TAU) % 4;
  return FACES[(FACES.indexOf(direction) - turns + 4) % 4]!;
}

function surface(world: World, x: number, y: number): number {
  if (!inMap(x, y) || terrainAt(world, x, y) === "water") return -0.25;
  return LEVEL * (heightAt(world, x, y) + relief(world, { x, y }));
}

// Follow the chassis continuously over ledges instead of jumping a whole
// layer as soon as a track crosses a cell boundary.
function floor(world: World, p: Pos): number {
  const x = Math.floor(p.x), y = Math.floor(p.y);
  const row = (j: number) => mix(surface(world, x, j), surface(world, x + 1, j), p.x - x);
  return mix(row(y), row(y + 1), p.y - y);
}

function camera(world: World, m: Machine, angle: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const height = floor(world, m);
  const depth = (x: number, y: number) => (x - m.x) * sin + (y - m.y) * cos;
  function project(x: number, y: number, z: number): Projected {
    const u = (x - m.x) * cos - (y - m.y) * sin;
    const v = depth(x, y);
    const h = z - height;
    const scale = DISTANCE / (DISTANCE - VERTICAL * v - PITCH * h);
    return { x: 390 + u * TILE * scale, y: 300 + (v * PITCH - h * VERTICAL) * TILE * scale, scale };
  }
  return { height, depth, project, cos, sin, m, world };
}
type Camera = ReturnType<typeof camera>;

export function sandboxPoint(world: World, machine: Machine, angle: number, tile: Pos): Pos {
  return camera(world, machine, angle).project(tile.x, tile.y, floor(world, tile));
}

function quad(c: Camera, x: number, y: number, z: number, half = 0.5) {
  return [
    c.project(x - half, y - half, z), c.project(x + half, y - half, z),
    c.project(x + half, y + half, z), c.project(x - half, y + half, z),
  ] as const;
}

interface Cell extends Pos {
  z: number;
  depth: number;
  at: Projected;
  terrain: Terrain;
}

function cells(c: Camera, b: Bounds): Cell[] {
  const list: Cell[] = [];
  const cx = Math.round(c.m.x), cy = Math.round(c.m.y);
  for (let y = cy - 15; y <= cy + 15; y++) {
    for (let x = cx - 15; x <= cx + 15; x++) {
      const depth = c.depth(x, y);
      if (depth > 9 || depth < -11) continue;
      // Reject distant columns before querying terrain or allocating vertices.
      const u = (x - c.m.x) * c.cos - (y - c.m.y) * c.sin;
      const width = TILE * DISTANCE / (DISTANCE - depth * VERTICAL);
      if (390 + u * width < b.left - width * 2 || 390 + u * width > b.right + width * 2) continue;
      const z = surface(c.world, x, y);
      const at = c.project(x, y, z);
      if (at.y < b.top - 150 || at.y > b.bottom + 160 * at.scale) continue;
      const terrain = inMap(x, y) && c.world.paths.has(indexOfTile(x, y)) ? "road" : terrainAt(c.world, x, y);
      list.push({ x, y, z, depth, at, terrain });
    }
  }
  return list.sort((a, b) => a.depth - b.depth);
}

const EDGES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
function cliffs(c: Camera, tile: Cell, draw: (a: Pos, b: Pos, low: number, side: number) => void) {
  const { x, y, z } = tile;
  // Only the sides facing this camera can be picked or seen.
  const eyeX = c.m.x + DISTANCE * VERTICAL * c.sin - x;
  const eyeY = c.m.y + DISTANCE * VERTICAL * c.cos - y;
  for (const [dx, dy] of EDGES) {
    if (dx * eyeX + dy * eyeY <= 0.5) continue;
    const low = surface(c.world, x + dx, y + dy);
    if (low >= z) continue;
    const a = { x: x + (dx + dy) / 2, y: y + (dy - dx) / 2 };
    const b = { x: x + (dx - dy) / 2, y: y + (dy + dx) / 2 };
    draw(a, b, low, dx);
  }
}

function inside(p: Pos, face: readonly Pos[]) {
  let pos = false, neg = false;
  for (let i = 0; i < face.length; i++) {
    const a = face[i]!, b = face[(i + 1) % face.length]!;
    const d = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (d > 1e-6) pos = true;
    if (d < -1e-6) neg = true;
  }
  return pos !== neg;
}

export function sandboxPick(world: World, m: Machine, angle: number, screen: Pos): Pos | null {
  if (screen.y < HORIZON) return null;
  const c = camera(world, m, angle);
  const visible = cells(c, { left: screen.x, right: screen.x, top: screen.y, bottom: screen.y });
  for (let i = visible.length - 1; i >= 0; i--) {
    const tile = visible[i]!;
    const { x, y, z } = tile;
    let hit = inside(screen, quad(c, x, y, z));
    if (!hit) cliffs(c, tile, (a, b, low) => {
      if (inside(screen, [c.project(a.x, a.y, z), c.project(b.x, b.y, z),
        c.project(b.x, b.y, low), c.project(a.x, a.y, low)])) hit = true;
    });
    if (hit) return inMap(x, y) ? { x, y } : null;
  }
  return null;
}

function poly(ctx: Ctx, pts: readonly Pos[], color: string, edge?: string, width = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function stroke(ctx: Ctx, a: Pos, b: Pos, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function dab(ctx: Ctx, p: Pos, w: number, h: number, color: string) {
  ellipse(ctx, p.x, p.y, w, h);
  ctx.fillStyle = color;
  ctx.fill();
}

function sky(ctx: Ctx, b: Bounds, angle: number, t: number) {
  const wash = ctx.createLinearGradient(0, -90, 0, 182);
  wash.addColorStop(0, "#6dbdff");
  wash.addColorStop(0.42, "#ffefd6");
  wash.addColorStop((HORIZON + 90) / 272, "#edfdf7");
  wash.addColorStop(1, "#e9fcf400");
  ctx.fillStyle = wash;
  ctx.fillRect(b.left, b.top, b.right - b.left, 182 - b.top);
  for (let x = b.left - 100; x < b.right + 200; x += 170) {
    const y = -36 + Math.sin(x) * 29;
    const offset = 34 * Math.sin(x + t * 0.05 + angle);
    for (let i = -2; i <= 2; i++) {
      dab(ctx, { x: x + offset + i * 23, y }, 38, 35 - 12 * Math.abs(i), "#ffffff87");
    }
  }
  // Two layers of distant, misty hills behind the working shoreline.
  for (const k of [0, 1]) {
    const hills = ctx.createLinearGradient(0, 30, 0, 116);
    hills.addColorStop(0, k ? "#86cec0" : "#9bc9d6");
    hills.addColorStop(1, "#e9fcf400");
    ctx.beginPath();
    ctx.moveTo(b.left - 10, 116);
    for (let x = b.left - 10; x <= b.right + 32; x += 16) {
      const theta = x / 49 + Math.sin(angle) * (k + 1);
      ctx.lineTo(x, 22 + 24 * k + 10 * Math.cos(theta) + 12 * Math.sin(theta * 0.43 + k));
    }
    ctx.lineTo(b.right + 32, 116);
    ctx.fillStyle = hills;
    ctx.fill();
  }
}

function wall(ctx: Ctx, c: Camera, tile: Cell) {
  const rock = tile.terrain === "peak" || tile.terrain === "rock";
  cliffs(c, tile, (a, b, bottom, side) => {
    const p = (u: Pos, z: number) => c.project(u.x, u.y, z);
    const palette = rock ? ["#b3adcb", "#8f87ab", "#746e95"] : ["#f0b276", "#b97551", "#94534a"];
    let top = tile.z;
    for (let i = 0; top > bottom + 1e-6; i++) {
      const low = Math.max(bottom, top - (i ? 0.29 : 0.11));
      const color = palette[i ? 1 + (i + 1) % 2 : 0]!;
      poly(ctx, [p(a, top), p(b, top), p(b, low), p(a, low)], side ? shade(color, -0.15) : color, "#472a4822");
      if (i && tile.depth > -5) {
        for (const fraction of [0.23, 0.63, 0.85]) {
          const v = fraction + Math.sin(i * 7) * 0.07;
          const s = p({ x: mix(a.x, b.x, v), y: mix(a.y, b.y, v) }, mix(top, low, 0.55));
          dab(ctx, s, 3 * s.scale, 1.35 * s.scale, fraction === 0.63 ? "#673a474d" : "#ffdeab87");
        }
      }
      top = low;
    }
    stroke(ctx, p(a, bottom), p(b, bottom), 2.3, "#49334852");
  });
}

const COLORS: Record<Terrain, string> = {
  dirt: "#e2b185", grass: "#95d369", tree: "#85c966", field: "#a7db73", water: "#58ccdf",
  mud: "#bb7c57", boulder: "#9ed070", bramble: "#90c865", rock: "#bbb4d2", peak: "#d9d9ef", road: "#eec58d",
};

function ground(ctx: Ctx, c: Camera, tile: Cell, t: number) {
  const { x, y, z, terrain, at } = tile;
  const plot = terrain === "field" ? plotAt(c.world, x, y) : undefined;
  const seed = x * 757 + y * 923;
  const amount = Math.sin(seed) * 0.045;
  const cut = z < 0 && terrain !== "water";
  const deep = terrain === "water" && isDarkOcean(x, y);
  const color = deep ? "#334983" : cut ? "#a86b4a" : plot?.soil !== undefined ? gemColor(plot.soil).fill
    : plot && plot.stage !== "wild" ? "#ba7b56" : terrain === "dirt" ? dirtColor(x, y) : COLORS[terrain];
  const corners = quad(c, x, y, z);
  const p = (u: number, v: number) => c.project(x + u, y + v, z);
  const water = terrain === "water";
  const nearby = Math.hypot(x - c.m.x, y - c.m.y) <= REACH;
  poly(ctx, corners, shade(color, amount), deep ? "#3d5289" : water ? "#64d3df" : nearby ? "#48613e4f" : "#74673724", nearby ? 1.4 : 0.9);
  if (water) {
    const q = p(0.23 * Math.sin(t + seed), Math.cos(seed) * 0.27);
    dab(ctx, q, 9 * at.scale, 1.3 * at.scale, "#defffba3");
    for (const [i, [dx, dy]] of EDGES.entries()) {
      if (terrainAt(c.world, x + dx, y + dy) !== "water") {
        stroke(ctx, corners[i]!, corners[(i + 1) % 4]!, (6 + Math.sin(t * 2 + seed) * 2) * at.scale, "#e9fff8c4");
      }
    }
  } else if (terrain === "road" && c.world.tracks.has(indexOfTile(x, y))) {
    const has = (dx: number, dy: number) => inMap(x + dx, y + dy) && c.world.tracks.has(indexOfTile(x + dx, y + dy));
    const vertical = has(0, -1) || has(0, 1);
    for (const alongY of [false, true]) {
      if (alongY ? !vertical : vertical && !has(1, 0) && !has(-1, 0)) continue;
      const rail = (u: number, v: number) => alongY ? p(v, u) : p(u, v);
      for (const u of [-0.33, 0, 0.33]) stroke(ctx, rail(u, -0.34), rail(u, 0.34), 8 * at.scale, "#90614a");
      for (const v of [-0.21, 0.21]) {
        stroke(ctx, rail(-0.5, v), rail(0.5, v), 6 * at.scale, "#544962");
        stroke(ctx, rail(-0.5, v), rail(0.5, v), 2 * at.scale, "#e6ebf8");
      }
    }
  } else if (terrain === "road") {
    for (let i = -1; i <= 1; i++) {
      stroke(ctx, p(-0.48, i / 3 + 0.16), p(0.48, i / 3 + 0.16), 2, "#945a392d");
      const u = 0.17 * (i % 2 ? 1 : -1);
      stroke(ctx, p(u, i / 3 - 0.16), p(u, i / 3 + 0.16), 2, "#945a392d");
    }
    const level = roadColor(c.world, x, y);
    if (level >= 0) {
      const ends: Pos[] = [];
      for (const [dx, dy] of EDGES) {
        if (roadAt(c.world, x + dx, y + dy) || structureAt(c.world, x + dx, y + dy)) {
          ends.push(p(dx / 2, dy / 2));
        }
      }
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i]!.x, corners[i]!.y);
      ctx.clip();
      drawRoadRibbon(ctx, at, ends, level, 14 * at.scale);
      ctx.restore();
    }
  } else if (plot && plot.stage !== "wild") {
    for (const v of [-0.32, 0, 0.32]) {
      stroke(ctx, p(-0.39, v), p(0.39, v), 6 * at.scale, "#6a393541");
      stroke(ctx, p(-0.39, v - 0.05), p(0.39, v - 0.05), 1.8 * at.scale, "#fffcb749");
    }
  } else {
    if (terrain === "mud" || cut) {
      dab(ctx, p(-0.11, 0.17), 19 * at.scale, 6 * at.scale, "#75413448");
      dab(ctx, p(-0.16, 0.12), 8 * at.scale, 1.5 * at.scale, "#ffc7949c");
    }
    for (let i = 0; i < 3; i++) {
      const q = p(0.37 * Math.sin(seed + 3 * i), 0.36 * Math.cos(seed + 2 * i));
      dab(ctx, q, 3.6 * q.scale, 1.6 * q.scale, i % 2 ? "#472a4833" : "#fffcc675");
    }
    if (terrain === "dirt" && !cut && tile.depth > -5) {
      const u = 0.18 * Math.sin(seed);
      stroke(ctx, p(u - 0.21, -0.14), p(u, 0.02), 1.6 * at.scale, "#ad735775");
      stroke(ctx, p(u, 0.02), p(u - 0.07, 0.23), 1.6 * at.scale, "#ad735775");
      stroke(ctx, p(u, 0.02), p(u + 0.2, -0.06), 1.6 * at.scale, "#ad735775");
    }
    if (terrain === "grass" && !cut && tile.depth > -5) {
      const q = p(0.3 * Math.cos(seed), 0.25 * Math.sin(seed * 2));
      for (const d of [-1, 0, 1]) stroke(ctx, q, { x: q.x + d * 4 * q.scale, y: q.y - (d ? 5 : 8) * q.scale }, 2.3 * q.scale, "#508e49a6");
      if (seed % 3 === 1) dab(ctx, { x: q.x, y: q.y - 9 * q.scale }, 3.8 * q.scale, 3.8 * q.scale, "#fff8b9");
    }
  }
  for (const [i, [dx, dy]] of EDGES.entries()) {
    if (surface(c.world, x + dx, y + dy) > z) {
      stroke(ctx, corners[i]!, corners[(i + 1) % 4]!, 6 * at.scale, "#37345227");
    }
  }
}

const ORIGIN = { x: 0, y: 0 };
function landmark(ctx: Ctx, c: Camera, tile: Cell, time: number) {
  const { terrain, at, x, y } = tile;
  const building = structureAt(c.world, x, y);
  const spot = terrain === "mud" && spotAt(c.world, x, y);
  const crop = terrain === "field" && plotAt(c.world, x, y);
  if (!building && !spot && !crop && !["tree", "bramble", "boulder"].includes(terrain)) return;
  ctx.save();
  ctx.translate(at.x, at.y);
  const s = at.scale * 1.65;
  ctx.scale(s, s);
  // Close foreground canopies should never hide the operator's controls.
  if (tile.depth > 0 && Math.abs(at.x - 390) < 175 && at.y < 465) ctx.globalAlpha = 0.52;
  if (terrain === "tree") drawTree(ctx, ORIGIN, time, x + y * 13, treeAt(c.world, x, y) ?? 1);
  if (terrain === "boulder") drawBoulder(ctx, ORIGIN);
  if (terrain === "bramble") drawBramble(ctx, ORIGIN, time);
  if (spot) drawDigSpot(ctx, ORIGIN, spot.size, spot.dug, time, false);
  if (crop && (crop.stage === "growing" || crop.stage === "ripe")) {
    ctx.save();
    ctx.transform(1, 0, .06 * Math.sin(time * 2 + x + y), 1, 0, 0);
    ctx.translate(0, -10);
    drawGrassCrop(ctx, crop.grow, crop.stage === "ripe");
    ctx.restore();
  }
  switch (building) {
    case "garage": drawGarage(ctx, ORIGIN); break;
    case "mine": drawMineDoor(ctx, ORIGIN, time); break;
    case "pit": drawPitFountain(ctx, ORIGIN, time); break;
    case "workshop": drawWorkshop(ctx, ORIGIN, time, null); break;
    case "shed": drawShed(ctx, ORIGIN, 0); break;
    case "shop": drawShopStall(ctx, ORIGIN); break;
  }
  ctx.restore();
}

function activity(ctx: Ctx, c: Camera, t: number, angle: number) {
  const near = (p: Pos) => Math.hypot(p.x - c.m.x, p.y - c.m.y) < 7;
  const point = (p: Pos) => c.project(p.x, p.y, floor(c.world, p));
  for (const belt of c.world.belts) {
    for (let i = 1; i < belt.path.length; i++) {
      const a = belt.path[i - 1]!, b = belt.path[i]!;
      if (!near(a) || !near(b)) continue;
      const p = point(a), q = point(b);
      stroke(ctx, p, q, 17 * p.scale, "#483963");
      stroke(ctx, p, q, 12 * p.scale, belt.kind === "gem" ? "#b6b1ec" : "#d1a985");
      const f = t * 3 % 1;
      dab(ctx, { x: mix(p.x, q.x, f), y: mix(p.y, q.y, f) }, 4 * p.scale, 3 * p.scale, "#fffef8");
    }
  }
  for (const pile of c.world.piles) if (near(pile)) {
    const p = point(pile);
    pile.gems.slice(0, 4).forEach((level, i) => {
      drawGem(ctx, level, p.x + Math.sin(i * 4) * p.scale * 11, p.y - (6 + 4 * i) * p.scale, 8 * p.scale, t);
    });
  }
  for (const machine of c.world.machines) {
    if (machine === c.m || !near(machine)) continue;
    const p = point(machine);
    drawMachine(ctx, machine.kind, p, sandboxStep(-angle, machine.facing), t,
      { working: !!machine.job, cargo: machine.logs, gems: machine.gems, driver: null, selected: false, scale: p.scale * 1.85 });
  }
  for (const friend of c.world.walkers) if (near(friend) && friend.kind) {
    const p = point(friend);
    drawCreature(ctx, findCreatureKind(friend.kind), p.x, p.y, p.scale * 15, t,
      { hop: friend.path.length ? Math.abs(Math.sin(t * 6)) : 0, facing: 1, happy: false });
  }
}

function target(ctx: Ctx, c: Camera, tile: Pos, kind: Tool, active: boolean, t: number) {
  const { x, y } = tile;
  // Orbiting can push a previously hovered distant tile behind the eye.
  if (!inMap(x, y) || c.depth(x, y) > 9) return;
  const z = surface(c.world, x, y);
  const ok = active || !problem(c.world, c.m, tile, kind);
  const color = !ok ? "#ff6374" : kind === "dump" ? "#ffd15e" : "#67faff";
  const p = c.project(x, y, z);
  const ring = quad(c, x, y, z, 0.465);
  poly(ctx, ring, color + "48", "#392657a8", 6);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  const radius = (10 + Math.sin(5 * t) * 2) * p.scale;
  ellipse(ctx, p.x, p.y, radius, 0.58 * radius);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!ok) {
    for (const sign of [-1, 1]) stroke(ctx, { x: p.x - 8, y: p.y + 6 * sign },
      { x: p.x + 8, y: p.y - 6 * sign }, 3.5, color);
  }
}

type Point = (u: number, v: number, height: number) => Projected;
const INK = "#3e304e";
const STEEL = "#655779";

function frame(c: Camera, dx: number, dy: number): Point {
  return (u, v, z) => c.project(c.m.x + u * dx - v * dy, c.m.y + u * dy + v * dx, c.height + z);
}

// Extrude an ordered silhouette across the local axle. Back-facing panels
// are culled after perspective projection, including on the tipped scoop.
type Profile = readonly [number, number][];
function prism(ctx: Ctx, point: Point, outline: Profile, center: number, half: number, color: string, line = 1.6) {
  const a = outline.map(([u, z]) => point(u, center - half, z));
  const b = outline.map(([u, z]) => point(u, center + half, z));
  const side = (face: Pos[], shadeColor: string) => {
    let area = 0;
    for (let i = 0; i < face.length; i++) {
      const p = face[i]!, q = face[(i + 1) % face.length]!;
      area += p.x * q.y - q.x * p.y;
    }
    if (area > 0) poly(ctx, face, shadeColor, INK, line);
  };
  // The outline starts at bottom left, then runs to the right and up.
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    const [u0, z0] = outline[i]!, [u1, z1] = outline[j]!;
    const up = (u0 - u1) / Math.hypot(u1 - u0, z1 - z0);
    side([a[i]!, b[i]!, b[j]!, a[j]!], shade(color, up * 0.3 + (z1 - z0) * 0.15));
  }
  side(a, shade(color, -0.16));
  side(b.reverse(), shade(color, -0.07));
}

function box(ctx: Ctx, point: Point, u: number, v: number, z: number, w: number, d: number, h: number, color: string, line = 1.6) {
  prism(ctx, point, [[u - w, z], [u + w, z], [u + w, z + h], [u - w, z + h]], v, d, color, line);
}

function chassis(ctx: Ctx, c: Camera, facing: Point, time: number, paint: string, pearl: boolean) {
  const { dx, dy } = STEP[c.m.facing];
  const base = frame(c, dx, dy);
  const side = dx * c.cos - dy * c.sin >= 0 ? 1 : -1;
  const tread = pearl ? "#7b6b9b" : "#49475d";
  for (const s of [-side, side]) {
    const v = 0.37 * s;
    prism(ctx, base, [[-0.55, 0], [0.55, 0], [0.68, 0.12], [0.68, 0.25],
      [0.56, 0.36], [-0.56, 0.36], [-0.68, 0.25], [-0.68, 0.12]], v, 0.14, tread, 2);
    for (let i = 0; i < 8; i++) {
      const u = -0.56 + (i + (c.m.path.length ? time * 7 % 1 : 0)) * 0.14;
      stroke(ctx, base(u, v - 0.13, 0.36), base(u, v + 0.13, 0.36), 3.3, "#948da7");
    }
    if (s !== side || Math.abs(dx * c.cos - dy * c.sin) < 0.08) continue;
    for (const u of [-0.48, -0.16, 0.16, 0.48]) {
      for (const r of [0.145, 0.111, 0.041]) {
        const wheel: Projected[] = [];
        for (let j = 0; j < 12; j++) wheel.push(base(u + Math.cos(TAU * j / 12) * r, 0.52 * s, 0.18 + Math.sin(TAU * j / 12) * r));
        poly(ctx, wheel, r > 0.13 ? "#292538" : r > 0.08 ? "#968aa5" : "#f8e9d5", INK);
      }
    }
  }
  box(ctx, facing, 0, 0, 0.33, 0.39, 0.35, 0.11, STEEL);
  prism(ctx, facing, [[-0.53, 0.44], [0.44, 0.44], [0.44, 0.62], [-0.6, 0.62], [-0.6, 0.5]], 0, 0.42, paint, 2);
  const roof = pearl ? "#ff82c0" : "#ffb638";
  box(ctx, facing, -0.46, 0, 0.62, 0.14, 0.37, 0.22, paint);
  for (const s of [-1, 1]) {
    const a = facing(-0.5, 0.38 * s, 0.71);
    if (a.scale > facing(-0.5, 0, 0.71).scale) {
      for (let i = 0; i < 3; i++) {
        const u = -0.56 + 0.071 * i;
        stroke(ctx, facing(u, 0.38 * s, 0.67), facing(u, 0.38 * s, 0.78), 2.2, INK);
      }
    }
  }
  // Cab glazing, safety pillars and roof beacon.
  const cab = -0.18;
  prism(ctx, facing, [[-0.35, 0.62], [0.27, 0.62], [0.17, 1.17], [-0.35, 1.17]], cab, 0.22, pearl ? "#ed8cb3" : paint);
  prism(ctx, facing, [[-0.305, 0.75], [0.229, 0.75], [0.165, 1.115], [-0.305, 1.115]], cab, 0.23, "#75d5e4");
  for (const s of [-1, 1]) {
    const v = cab + s * 0.232;
    if (facing(0, v, 0.9).scale <= facing(0, cab, 0.9).scale) continue;
    stroke(ctx, facing(-0.15, v, 0.77), facing(-0.15, v, 1.11), 3.6, INK);
    stroke(ctx, facing(-0.088, v, 1.04), facing(0.12, v, 1.04), 4, "#ffffffa6");
    stroke(ctx, facing(0.012, v, 0.975), facing(0.108, v, 0.975), 2, "#ffffff93");
  }
  box(ctx, facing, -0.08, cab, 1.14, 0.32, 0.265, 0.083, roof, 2);
  const beacon = facing(-0.09, cab, 1.24);
  if (pearl) {
    const tip = facing(0.055, cab, 1.65);
    poly(ctx, [facing(-0.19, cab, 1.22), facing(0.04, cab, 1.22), tip], "#ffdf63", "#af5b55", 1.8);
    for (const [i, col] of ["#ff76a0", "#ffbf6d", "#72dfb1", "#82a6ff"].entries()) {
      const p = facing(-0.33 - 0.046 * i, cab, 1.2 - 0.09 * i);
      dab(ctx, p, 7.4, 6.6, col);
    }
    star(ctx, tip.x, tip.y, 6 + Math.sin(time * 3) * 2, 4);
    ctx.fillStyle = "#fffbe0";
    ctx.fill();
  } else {
    dab(ctx, beacon, 7.5, 5.5, INK);
    dab(ctx, { x: beacon.x, y: beacon.y - 3 }, 5.5, 6.2, Math.cos(time * 10) > 0.5 ? "#fffba5" : "#ff7143");
    dab(ctx, { x: beacon.x - 2, y: beacon.y - 5 }, 1.8, 2, "#ffefb9");
  }
}

// Solve two rigid boom links from the raised shoulder to the live bucket
// pivot. The linkage stays in a vertical plane on the rotating turntable.
function excavator(ctx: Ctx, c: Camera, aim: Pos, motion: Motion | null, t: number) {
  const { m } = c;
  const dx = aim.x - m.x, dy = aim.y - m.y;
  const distance = Math.hypot(dx, dy);
  const ux = distance ? dx / distance : STEP[m.facing].dx;
  const uy = distance ? dy / distance : STEP[m.facing].dy;
  const p = frame(c, ux, uy);
  const pearl = m.kind === "unicorn";
  const paint = pearl ? "#fff4f7" : "#ff9031";
  const bucket = pearl ? "#ac7bdc" : "#817791";
  const phase = motion?.progress ?? 0;
  const dump = motion?.kind === "dump";
  const reach = ease(phase / 0.4) * (1 - ease((phase - 0.65) / 0.35));
  const dip = ease((phase - 0.21) / 0.32) * (1 - ease((phase - 0.56) / 0.27));
  const groundZ = surface(c.world, aim.x, aim.y);
  const delta = groundZ - c.height;
  const radius = Math.min(REACH, distance);
  const r = mix(Math.min(radius, 1.38), radius, reach);
  const u = Math.max(0.82, r + (dump ? 0.05 : 0.14) - 0.16 * dip);
  const z = mix(Math.max(0.73, delta + 0.65), delta + (dump ? 0.85 : 0.30), dip) + 0.055 * (reach - dip);
  const du = u - 0.23, dz = z - 0.64;
  const length = Math.hypot(du, dz);
  const arm = Math.sqrt(Math.max(0, 1.38 ** 2 - length ** 2 / 4));
  const elbowU = 0.23 + du / 2 - dz * arm / length;
  const elbowZ = 0.64 + dz / 2 + du * arm / length;
  const v = 0.17;
  const shoulder = p(0.23, v, 0.64);
  const elbow = p(elbowU, v, elbowZ);
  const wrist = p(u, v, z);
  const base = p(0, 0, 0);
  const foot = p(u, v, delta);
  dab(ctx, { x: base.x + 5, y: base.y + 3 }, 63, 30, "#36304946");
  dab(ctx, foot, 18 * foot.scale, 7 * foot.scale, "#3e244c42");
  stroke(ctx, base, foot, 9, "#442b482a");

  function link(a: Projected, b: Projected, width: number) {
    const size = (a.scale + b.scale) * 0.5;
    stroke(ctx, a, b, (width + 4) * size, INK);
    stroke(ctx, a, b, width * size, pearl ? "#edb7e3" : "#d56824");
    stroke(ctx, { x: a.x - 1, y: a.y - 2 }, { x: b.x - 1, y: b.y - 2 }, (width - 4) * size, paint);
    const normal = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    const hydraulic = (k: number) => ({
      x: mix(a.x, b.x, k) + Math.cos(normal) * width * 0.64,
      y: mix(a.y, b.y, k) + Math.sin(normal) * width * 0.64,
    });
    stroke(ctx, hydraulic(0.1), hydraulic(0.9), 5, INK);
    stroke(ctx, hydraulic(0.1), hydraulic(0.9), 2.6, "#ddebf4");
    stroke(ctx, hydraulic(0.1), hydraulic(0.53), 7.5, INK);
    stroke(ctx, hydraulic(0.1), hydraulic(0.53), 4.8, pearl ? "#ca82e7" : "#ffc75b");
  }
  function pivot(point: Projected) {
    dab(ctx, point, 8.8 * point.scale, 8.8 * point.scale, INK);
    dab(ctx, point, 6.6 * point.scale, 6.6 * point.scale, "#ffe799");
    dab(ctx, point, 3.3 * point.scale, 3.3 * point.scale, STEEL);
  }
  function boom() {
    link(shoulder, elbow, 17);
    link(elbow, wrist, 13);
    pivot(shoulder);
    pivot(elbow);
    const tilt = dump ? 1.28 * dip : 0.83 * reach - 1.14 * ease((phase - 0.42) / 0.2) * (1 - ease((phase - 0.74) / 0.26));
    const rotated: Point = (a, b, h) =>
      p(u + a * Math.cos(tilt) - h * Math.sin(tilt), v + b, z + a * Math.sin(tilt) + h * Math.cos(tilt));
    prism(ctx, rotated, [[-0.30, -0.31], [0.06, -0.31], [0.20, -0.16], [0.21, 0.03],
      [0.07, 0.10], [-0.055, 0.065], [-0.16, -0.15]], 0, 0.235, bucket, 2);
    for (const edge of [-0.18, 0, 0.18]) {
      stroke(ctx, rotated(-0.27, edge, -0.28), rotated(-0.39, edge, -0.34), 5.8, INK);
      stroke(ctx, rotated(-0.29, edge, -0.27), rotated(-0.38, edge, -0.32), 3.5, "#faf2cf");
    }
    if ((m.bucket ?? 0) > 0 && !(dump && dip > 0.64 && phase > 0.49)) {
      for (let i = 0; i < 5; i++) {
        const dirt = rotated(-0.17 - (i % 2) * 0.045, (i - 2) * 0.078, -0.105 + (i % 2) * 0.02);
        dab(ctx, dirt, 6.4 * dirt.scale, 5.6 * dirt.scale, i % 2 ? "#8e5339" : "#b46b46");
      }
    }
    pivot(wrist);
  }

  const rear = ux * c.sin + uy * c.cos < 0;
  if (rear) boom();
  chassis(ctx, c, p, t, paint, pearl);
  if (!rear) boom();
  // Each clod leaves at a slightly different time and lands on the new
  // surface. Its ground shadow follows its horizontal velocity.
  if (motion) for (let i = 0; i < 18; i++) {
    const n = (phase - (dump ? 0.33 : 0.46) - (i % 6) * 0.033) / (dump ? 0.32 : 0.39);
    if (n < 0 || n > 1) continue;
    const r = n * (0.19 + 0.1 * (i % 5));
    const a = distance + r * Math.cos(i * 2.4);
    const b = r * Math.sin(i * 2.4);
    const y = dump ? (1 - n * n) * 0.59 : (1 + 0.54 * (i % 4)) * n * (1 - n);
    const particle = p(a, b, delta + y);
    const size = (2 + i % 4) * particle.scale * (1 - n * n);
    dab(ctx, p(a, b, delta), size, size / 2, "#3b274a49");
    dab(ctx, particle, size, size * 0.88, i % 2 ? "#ac5c32" : "#f3b767");
  }
}

export function drawSandbox(
  ctx: Ctx, world: World, machine: Machine, aim: Pos, mode: Tool, motion: Motion | null,
  angle: number, time: number, bounds: Bounds,
): void {
  const c = camera(world, machine, angle);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fillStyle = "#46bcd6";
  ctx.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  const visible = cells(c, bounds);
  for (const tile of visible) {
    wall(ctx, c, tile);
    ground(ctx, c, tile, time);
    landmark(ctx, c, tile, time);
  }
  activity(ctx, c, time, angle);
  sky(ctx, bounds, angle, time);
  const spot = motion?.at ?? aim;
  const point = c.project(spot.x, spot.y, surface(world, spot.x, spot.y));
  const behindCab = !motion && Math.abs(point.x - 390) < 60 && point.y > 173 && point.y < 315;
  if (!behindCab) target(ctx, c, spot, motion?.kind ?? mode, !!motion, time);
  excavator(ctx, c, spot, motion, time);
  if (behindCab) {
    ctx.globalAlpha = 0.8;
    target(ctx, c, spot, mode, false, time);
  }
  ctx.restore();
}
