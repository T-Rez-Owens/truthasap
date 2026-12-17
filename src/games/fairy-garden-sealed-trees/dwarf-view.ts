// A first-person camera on the same tile coordinates used by road placement.
// Ground geometry is clipped in camera space before perspective division.
import type { DwarfTool as Tool } from "./dwarf";
import { findCreatureKind } from "./creatures";
import { drawCreature, ellipse, star } from "./draw";
import { isDarkOcean } from "./geography";
import { dirtColor, drawGrassCrop } from "./globe-tiles";
import { STEP, facingFor, type Facing } from "./iso";
import {
  drawBoulder, drawBramble, drawDigSpot, drawGarage, drawMachine, drawMineDoor, drawPitFountain,
  drawShed, drawShopStall, drawTree, drawWorkshop,
} from "./iso-draw";
import { drawCottage } from "./meadow-art";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM, gemColor, shade } from "./palette";
import { roadAt } from "./roads";
import {
  structureAt, findDesign, heightAt, inMap, indexOfTile, terrainAt, treeAt,
  type Building, type Pos, type Terrain, type World,
} from "./world";

type Ctx = CanvasRenderingContext2D;
type Pose = Pos & { yaw: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

type Point = [x: number, y: number, height?: number];
const CX = 390, HORIZON = 183, FOCAL = 332, NEAR = .15, REACH = 14;
const ORIGIN = { x: 0, y: 0 };
const INK = "#392744";
const DIRECTIONS: [number, number][] = [[0,-1],[1,0],[0,1],[-1,0]];

function elevation(world: World, x: number, y: number) {
  if (terrainAt(world, x, y) === "water") return -.1;
  return heightAt(world, x, y) * .12 + (world.sculpt.get(indexOfTile(x, y)) ?? 0) * .045;
}

function eyeLevel(world: World, { x, y }: Pos) {
  const i = Math.floor(x), j = Math.floor(y);
  const row = (v: number) => elevation(world, i, v) * (i + 1 - x) + elevation(world, i + 1, v) * (x - i);
  return .57 + row(j) * (j + 1 - y) + row(j + 1) * (y - j);
}

export class DwarfCamera {
  readonly sin: number;
  readonly cos: number;

  constructor(readonly pose: Pose, readonly eye: number) {
    this.sin = Math.sin(pose.yaw);
    this.cos = Math.cos(pose.yaw);
  }

  depth(x: number, y: number) {
    return (x - this.pose.x) * this.sin - (y - this.pose.y) * this.cos;
  }

  right(x: number, y: number) {
    return (x - this.pose.x) * this.cos + (y - this.pose.y) * this.sin;
  }

  project(x: number, y: number, z = 0) {
    const d = this.depth(x, y);
    if (d < NEAR) return null;
    const scale = FOCAL / d;
    return { x: CX + this.right(x, y) * scale, y: HORIZON + (this.eye - z) * scale, scale, d };
  }

  facing(f: Facing) {
    const { dx, dy } = STEP[f];
    return facingFor(dx * this.cos + dy * this.sin, dy * this.cos - dx * this.sin);
  }

  polygon(c: Ctx, points: Point[], fill: string, edge?: string, width = 1) {
    c.beginPath();
    const last = points[points.length - 1]!;
    let d0 = this.depth(last[0], last[1]), x0 = this.right(last[0], last[1]), h0 = last[2] ?? 0;
    for (const [x, y, h = 0] of points) {
      const d = this.depth(x, y), side = this.right(x, y);
      if ((d < NEAR) !== (d0 < NEAR)) {
        const t = (NEAR - d0) / (d - d0);
        c.lineTo(CX + (x0 + t * (side - x0)) * FOCAL / NEAR,
          HORIZON + (this.eye - h0 - t * (h - h0)) * FOCAL / NEAR);
      }
      if (d >= NEAR) c.lineTo(CX + side * FOCAL / d, HORIZON + (this.eye - h) * FOCAL / d);
      x0 = side;
      h0 = h;
      d0 = d;
    }
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ellipse(c, x, y, rx, ry);
  c.fillStyle = color;
  c.fill();
}

const shapes = new Map<string, Path2D>();
function stamp(c: Ctx, path: string, fill: string, stroke = "", width = 2) {
  let shape = shapes.get(path);
  if (!shape) {
    shape = new Path2D(path);
    shapes.set(path, shape);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(shape);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(shape);
  }
}

function sky(c: Ctx, bounds: Bounds, yaw: number, time: number) {
  const { left, top, right, bottom } = bounds;
  const wash = c.createLinearGradient(0, Math.min(top, -95), 0, HORIZON);
  wash.addColorStop(0, "#4475cd");
  wash.addColorStop(.55, "#81dffa");
  wash.addColorStop(1, "#ffe4a5");
  c.fillStyle = wash;
  c.fillRect(left, top, right - left, HORIZON - top);
  const sun = CX + 168 - Math.sin(yaw) * 235;
  const halo = c.createRadialGradient(sun, 52, 20, sun, 52, 153);
  halo.addColorStop(0, "#fff5bfb5");
  halo.addColorStop(1, "#fff6ba00");
  c.fillStyle = halo;
  c.fillRect(sun - 153, -101, 306, 306);
  oval(c, sun, 52, 28, 28, "#fffcdc");
  const offset = (yaw * 1440 / (Math.PI * 2) - time * 3) % 1440;
  for (let i = Math.floor((left + offset) / 180); i <= Math.ceil((right + offset) / 180); i++) {
    const x = i * 180 - offset, y = 29 + Math.cos(i * Math.PI * .75) * 40;
    c.save();
    c.translate(x, y);
    const s = .72 + Math.sin(i * Math.PI * .5) * .24;
    c.scale(s, s);
    stamp(c, "M-94 9Q-86-1-50-3Q-37-21-22-14Q-2-52 26-17Q50-19 59-2Q91 1 101 10L-87 11Z", "#f5fffece");
    stamp(c, "M-80 9L58 3L95 10L-38 15Z", "#bbdafa77");
    c.restore();
  }
  // Distant snowy ridges sit behind the active shoreline.
  for (const layer of [0, 1]) {
    const start = yaw * 1600 / (Math.PI * 2);
    for (let i = Math.floor((left + start) / 100) - 1; i < Math.ceil((right + start) / 100) + 2; i++) {
      c.save();
      c.translate(i * 100 - start + layer * 29, HORIZON);
      c.scale(1.25, (.9 + Math.cos(i * Math.PI * .625) * .31) * (layer ? .54 : 1));
      stamp(c, "M-102 0L-54-48L-42-44L-5-99L7-97L35-66L49-69L102 0Z", layer ? "#74bcc5" : "#aba9db");
      stamp(c, "M-5-99L-13-57L-43-44L-11-50L19 0H82L49-69L35-66L7-97Z", layer ? "#5ba8bf" : "#938dcb");
      if (!layer) stamp(c, "M-27-66L-5-99L7-97L35-66L15-76L9-68L-3-82L-10-70L-14-74Z", "#fff8ec");
      c.restore();
    }
  }
  const sea = c.createLinearGradient(0, HORIZON, 0, 555);
  sea.addColorStop(0, "#5ab7de");
  sea.addColorStop(.32, "#199fce");
  sea.addColorStop(1, "#50e1ce");
  c.fillStyle = sea;
  c.fillRect(left, HORIZON - 1, right - left, bottom - HORIZON + 1);
  for (let i = 0; i < 165; i++) {
    const t = (i * 79 % 167) / 167, s = Math.cos(i + time * 2);
    const x = left + (right - left) * ((i * 379 % 503) / 503);
    oval(c, x + 8 * s, HORIZON + t * t * (bottom - HORIZON), 2 + t * (12 + s * 6), .5 + t, "#edffff70");
  }
}

function square(x: number, y: number, h: number, r: number): Point[] {
  return [[x-r,y-r,h], [x+r,y-r,h], [x+r,y+r,h], [x-r,y+r,h]];
}

type Section = { x: number; y: number; nx: number; ny: number };

// A bend is a quadratic through the tile center. Its end normals match both
// neighboring tiles, so separate paving strips and both rails meet precisely.
export function trackSections(x: number, y: number, links: number[]): Section[][] {
  const straight = (i: number, half = false): Section[] => {
    const [dx, dy] = DIRECTIONS[i]!;
    return Array.from({ length: half ? 5 : 9 }, (_, j) => {
      const t = j / 8 - (half ? 0 : .5);
      return { x: x + dx * t, y: y + dy * t, nx: -dy, ny: dx };
    });
  };
  if (links.length < 2) return [straight(links[0] ?? 0)];
  if (links.length >= 3) {
    const lines: Section[][] = [];
    for (const i of [0, 1]) {
      if (links.includes(i) && links.includes(i + 2)) lines.push(straight(i));
      else lines.push(straight(links.includes(i) ? i : i + 2, true));
    }
    return lines;
  }
  const a = links[0]!, b = links[1]!;
  if (Math.abs(a - b) === 2) return [straight(a)];
  const [ax, ay] = DIRECTIONS[a]!, [bx, by] = DIRECTIONS[b]!;
  return [Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, u = 1 - t;
    const dx = t * bx - u * ax, dy = t * by - u * ay;
    const length = Math.hypot(dx, dy);
    return { x: x + (ax * u * u + bx * t * t) / 2, y: y + (ay * u * u + by * t * t) / 2,
      nx: -dy / length, ny: dx / length };
  })];
}

function connections(world: World, x: number, y: number, rail: boolean) {
  const links: number[] = [];
  DIRECTIONS.forEach(([dx, dy], i) => {
    const a = x + dx, b = y + dy;
    if (inMap(a, b) && (rail ? world.tracks.has(indexOfTile(a, b)) : roadAt(world, a, b))) links.push(i);
  });
  return links;
}

function paving(
  c: Ctx, cam: DwarfCamera, world: World, x: number, y: number, h: number, rail: boolean,
  color = world.traffic.colors.get(indexOfTile(x, y)) ?? -1,
) {
  const gem = GEM_LADDER[color];
  const base = gem ? gem.fill : rail ? "#93736c" : "#e4ae71";
  const border = gem ? shade(base, -.4) : rail ? "#6b5160" : "#926350";
  const links = connections(world, x, y, rail);
  const paths = trackSections(x, y, links);
  const point = (p: Section, offset: number): Point => [p.x + p.nx * offset, p.y + p.ny * offset, h];
  const ribbon = (path: Section[], a: number, b: number, color: string) =>
    cam.polygon(c, [...path.map(p => point(p, a)), ...path.map(p => point(p, b)).reverse()], color);
  for (const path of paths) ribbon(path, -.36, .36, border);
  for (const path of paths) {
    ribbon(path, -.337, .337, base);
    if (color === TOP_GEM) {
      const w = .674 / RAINBOW_STOPS.length;
      RAINBOW_STOPS.forEach((stop, i) => ribbon(path, -.337 + w * i, -.337 + w * (i + 1), stop));
    }
  }
  for (const path of paths) {
    for (let i = 1; i < path.length; i += 2) {
      const p = path[i]!, r = rail ? .048 : .008;
      const cross = (k: number, w: number): Point => [p.x + k*p.ny + w*p.nx, p.y - k*p.nx + w*p.ny, h];
      cam.polygon(c, [cross(-r,-.32),cross(-r,.32),cross(r,.32),cross(r,-.32)], rail ? "#864531" : gem ? "#44235140" : "#c38b5d");
      if (rail) cam.polygon(c, [cross(0,-.32),cross(0,.32),cross(r,.32),cross(r,-.32)], "#cd8650");
    }
    for (const side of [-1, 1]) {
      const d = side * (rail ? .195 : .297);
      ribbon(path, d - .038, d + .038, rail ? "#3b384d" : gem ? border : "#bd7f52");
      ribbon(path, d - .021, d + .021, rail ? "#a6adc2" : gem?.light ?? "#ffe1a0");
      if (rail) ribbon(path, d - .021, d - .011, "#fff9d6");
    }
  }
}

function ground(
  c: Ctx, cam: DwarfCamera, world: World, x: number, y: number, terrain: Terrain, h: number, d: number, time: number,
) {
  const seed = Math.abs(139 * x + 61 * y + 13 * x * y);
  const even = (x + y) % 2 === 0;
  const rock = terrain === "peak" || terrain === "rock";
  const mud = terrain === "mud";
  const dirt = terrain === "dirt" || terrain === "road" || terrain === "bramble" || terrain === "boulder" || terrain === "tree";
  const grass = even ? "#a9d96c" : "#a0d466";
  const plot = world.plots.get(indexOfTile(x, y));
  const soil = plot && plot.stage !== "wild";
  const color = rock ? terrain === "peak" ? "#d5d1ea" : even ? "#afa8c9" : "#bcb4d3" :
    mud ? even ? "#d09863" : "#dbab74" : soil ? "#a36b45" : dirt ? dirtColor(x, y) : grass;
  // Draw the exposed wall down to the neighboring terrace, including beaches.
  for (const [dx, dy] of DIRECTIONS) {
    if ((cam.pose.x - x) * dx + (cam.pose.y - y) * dy < .5) continue;
    const low = elevation(world, x + dx, y + dy);
    if (low >= h) continue;
    const a = x + (dx - dy) * .5, b = y + (dy + dx) * .5;
    const u = x + (dx + dy) * .5, v = y + (dy - dx) * .5;
    cam.polygon(c, [[a,b,h],[u,v,h],[u,v,low],[a,b,low]], rock ? "#716591" : low < 0 ? "#ffd694" : "#98694a");
    if (low < 0) {
      const tide = .07 + .024 * Math.cos(time * 2 + seed);
      cam.polygon(c, [[a,b,low],[u,v,low],[u+dx*tide,v+dy*tide,low],[a+dx*tide,b+dy*tide,low]], "#d2fff7be");
    }
  }
  cam.polygon(c, square(x, y, h, .5), color, color, 1);
  const rail = world.tracks.has(indexOfTile(x, y));
  if (rail || roadAt(world, x, y)) {
    paving(c, cam, world, x, y, h, rail);
  } else if (soil) {
    for (let i = -.36; i < .4; i += .24) {
      cam.polygon(c, [[x+i-.08,y-.48,h],[x+i+.08,y-.48,h],[x+i+.08,y+.48,h],[x+i-.08,y+.48,h]], "#c9884e");
    }
    if (plot.soil != null) cam.polygon(c, square(x, y, h, .49), gemColor(plot.soil).fill + "60");
  } else if (d < 6) {
    // World-anchored flecks break up the terrain without crawling as the dwarf turns.
    for (let i = 0; i < (d < 3 ? 13 : 4); i++) {
      const a = x + ((seed * 17 + i * 29) % 89 - 44) / 100;
      const b = y + ((seed * 31 + i * i * 13) % 89 - 44) / 100;
      const size = .013 + .007 * (i % 4);
      cam.polygon(c, [[a-size,b,h],[a,b-size*.7,h],[a+size,b,h],[a,b+size*.7,h]], i % 2 ? "#fff3c96b" : "#3d3b4d26");
      if (dirt && i % 4 === 0) {
        const r = .04 + i * .001;
        cam.polygon(c, [[a-r,b,h],[a,b-r,h],[a+r,b,h],[a,b+r,h]], "#894832");
        cam.polygon(c, [[a-r,b,h],[a,b-r,h],[a+r,b,h],[a,b,h+.025]], "#e6a573");
      } else if (!rock && !mud && !dirt && i % 3 === 0) {
        const p = cam.project(a, b, h);
        if (!p) continue;
        c.save();
        c.translate(p.x, p.y);
        c.scale(p.scale / 250, p.scale / 250);
        stamp(c, "M-9-6L-1-1L1-12L3-3L10-6L4 1H-4Z", "#609e48");
        if ((i + seed) % 5 === 0) {
          oval(c, -2, -10, 4, 3, "#fff9de");
          oval(c, -1, -10, 2, 2, "#ffae40");
        }
        c.restore();
      }
    }
  }
}

function building(c: Ctx, world: World, kind: Building, time: number) {
  if (world.meadow && !world.meadow.blue) return drawCottage(c, kind, ORIGIN, time);
  switch (kind) {
    case "workshop": {
      const job = world.printing;
      return drawWorkshop(c, ORIGIN, time, job && { color: findDesign(job.kind).color, t: job.t });
    }
    case "garage": return drawGarage(c, ORIGIN);
    case "shed": return drawShed(c, ORIGIN, Object.values(world.shed).reduce((n, v) => n + v, 0));
    case "shop": return drawShopStall(c, ORIGIN);
    case "mine": return drawMineDoor(c, ORIGIN, time);
    case "pit": return drawPitFountain(c, ORIGIN, time);
  }
}

function preview(c: Ctx, cam: DwarfCamera, world: World, aim: Pos, tool: Tool, valid: boolean, time: number) {
  const { x, y } = aim, h = elevation(world, x, y) + .006;
  const tint = !valid ? "#ff667b" : tool === "remove" ? "#ffc550" : "#77fff0";
  const area = square(x, y, h, .475);
  cam.polygon(c, area, tint + "46", "#292048ad", 5);
  c.save();
  if (valid && tool !== "remove") {
    c.globalAlpha = .64;
    const id = indexOfTile(x, y);
    const color = tool === "rail" && world.paths.has(id) ? world.traffic.colors.get(id) ?? -1 : world.traffic.color;
    paving(c, cam, world, x, y, h, tool === "rail", color);
  }
  c.globalAlpha = 1;
  c.setLineDash([13, 6]);
  c.lineDashOffset = -time * 16;
  cam.polygon(c, area, "", tint, 3.5);
  c.restore();
  if (tool === "remove" || !valid) {
    for (const s of [-1, 1]) {
      cam.polygon(c, [[x-.24,y-.19*s,h],[x-.19,y-.24*s,h],[x+.24,y+.19*s,h],[x+.19,y+.24*s,h]], tint, "#6c2e53", 1.4);
    }
  }
}

function garden(
  c: Ctx, world: World, cam: DwarfCamera, aim: Pos, tool: Tool, valid: boolean, time: number, bounds: Bounds, showPreview: boolean,
) {
  const items: { d: number; draw: () => void }[] = [];
  const prop = (p: Pos, h: number, width: number, render: () => void) => {
    const at = cam.project(p.x, p.y, h);
    if (!at || at.d < .38 || at.d > REACH || at.x + at.scale < bounds.left || at.x - at.scale > bounds.right) return;
    items.push({ d: at.d - .01, draw() {
      c.save();
      c.translate(at.x, at.y);
      c.scale(at.scale / width, at.scale / width);
      c.globalAlpha = Math.min(1, (REACH - at.d) / 3, (at.d - .38) * 4);
      render();
      c.restore();
    } });
  };
  const i = Math.round(cam.pose.x), j = Math.round(cam.pose.y);
  const span = Math.max(CX - bounds.left, bounds.right - CX) / FOCAL;
  for (let y = j - REACH; y <= j + REACH; y++) for (let x = i - REACH; x <= i + REACH; x++) {
    const d = cam.depth(x, y);
    if (d < -.6 || d > REACH || Math.abs(cam.right(x, y)) > 1 + (d + .7) * span) continue;
    const terrain = terrainAt(world, x, y);
    if (terrain === "water") {
      if (isDarkOcean(x, y)) {
        items.push({ d, draw: () => {
          cam.polygon(c, square(x, y, -.1, .5), "#17396dc9", "#17396d80");
          const glint = cam.project(x + .18 * Math.sin(time + y), y, -.1);
          if (glint) oval(c, glint.x, glint.y, glint.scale * .08, .8, "#88c5ff8f");
        } });
      }
      continue;
    }
    const h = elevation(world, x, y);
    items.push({ d, draw: () => ground(c, cam, world, x, y, terrain, h, d, time) });
    const kind = structureAt(world, x, y), p = { x, y };
    if (kind) prop(p, h, 37, () => building(c, world, kind, time));
    else if (terrain === "tree") {
      prop(p, h, 32, () => drawTree(c, ORIGIN, time, x * 3 + y, treeAt(world, x, y) ?? 1));
    } else if (terrain === "boulder") prop(p, h, 39, () => drawBoulder(c, ORIGIN));
    else if (terrain === "bramble") prop(p, h, 32, () => drawBramble(c, ORIGIN, time));
    else if (terrain === "field") {
      const plot = world.plots.get(indexOfTile(x, y));
      if (plot && (plot.stage === "growing" || plot.stage === "ripe")) {
        prop(p, h, 43, () => {
          c.transform(1, 0, .06 * Math.sin(time * 2 + x + y), 1, 0, 0);
          c.translate(0, -10);
          drawGrassCrop(c, plot.grow, plot.stage === "ripe");
        });
      }
    }
  }
  const groundAt = (p: Pos) => elevation(world, Math.round(p.x), Math.round(p.y));
  for (const spot of world.spots) {
    prop(spot, groundAt(spot), 36, () => drawDigSpot(c, ORIGIN, spot.size, spot.dug, time, false));
  }
  for (const walker of world.walkers) {
    prop(walker, groundAt(walker), 37, () => {
      const facing = cam.facing(walker.facing);
      drawCreature(c, findCreatureKind(walker.kind ?? (walker.home === "mountain" ? "tinker" : "bunny")), 0, 0, 7.6, time,
        { hop: walker.path.length ? Math.abs(Math.cos(8 * time)) * .16 : 0, facing: facing === "se" || facing === "ne" ? 1 : -1, happy: true });
    });
  }
  for (const machine of world.machines) {
    prop(machine, groundAt(machine), 44, () => drawMachine(c, machine.kind, ORIGIN, cam.facing(machine.facing), time, {
      cargo: machine.logs + Object.values(machine.cargo).reduce((n, v) => n + v, 0), gems: machine.gems,
      driver: null, working: !!machine.job && !machine.path.length, selected: false, scale: 1,
    }));
  }
  if (showPreview) items.push({ d: cam.depth(aim.x, aim.y) - .005, draw: () => preview(c, cam, world, aim, tool, valid, time) });
  items.sort((a, b) => b.d - a.d);
  for (const item of items) item.draw();
}

// The glove and bracer stay attached to the wrist as the tool pivots.
// Silhouettes have little steps and bevels to match the pewter dwarf art.
function sleeve(c: Ctx) {
  stamp(c, "M-34 14L39 7L73 65L870 1800H360L-24 70Z", "#264364", INK, 5);
  stamp(c, "M-23 43L21 56L624 1800H376Z", "#397e91");
  stamp(c, "M-42 14L33 0L60 44L58 55L-20 79L-30 70Z", "#a05234", INK, 5);
  stamp(c, "M-40 21L37 6L45 17L-36 34Z M-28 57L54 36L61 50L-20 72Z", "#ffb944", INK, 2.5);
  stamp(c, "M-21 56L42 40L45 44L-21 61Z", "#fff09a");
  stamp(c, "M-12 28L1 14L16 21L13 41L-6 42Z", "#ffd269", INK, 3);
  stamp(c, "M-5 28L2 21L10 26L8 35L-2 35Z", "#2adaca", INK);
}

function gauntlet(c: Ctx) {
  stamp(c, "M-29 22L-34-7L-13-38L15-40L36-28L46-8L41 14L28 27L-12 34Z", "#8c4938", INK, 4);
  for (let j = 0; j < 3; j++) {
    c.save();
    c.translate(j === 1 ? 3 : 0, j * 19 - 27);
    stamp(c, "M-14-8L-6-13H22L31-4V7L22 12H-8L-15 5Z", "#c56d40", INK, 3.5);
    stamp(c, "M-10-7L-5-10H18L23-5L-3-4L-9 1Z", "#ffb359");
    stamp(c, "M-8 6L22 3L29-2L28 6L22 10L-7 10Z", "#954630");
    c.restore();
  }
  stamp(c, "M-37 9L-43-8L-36-23L-12-32L-4-27L-3-17L-15-8L-11 5L-20 19Z", "#dd8045", INK, 3.5);
  stamp(c, "M-38-8L-34-19L-12-28L-8-23L-29-15L-34-5Z", "#ffbd61");
}

function mallet(c: Ctx, tool: Tool) {
  stamp(c, "M-11-115H12L14 10L-12 12Z", "#88452c", INK, 4);
  stamp(c, "M-9-111H-1V-12L-8-18Z", "#ec9f50");
  stamp(c, "M-12-87H12V-76H-12Z M-13-60L12-63V-54L-13-50Z", "#ffc74b", INK, 2.5);
  c.translate(0, -122);
  const accent = tool === "remove" ? "#ff6957" : tool === "rail" ? "#6fe7ff" : "#67efbf";
  stamp(c, "M-40-25L37-25L56-13V18L47 28L-49 23L-58 13V-13Z", "#51516f", INK, 5);
  stamp(c, "M-40-23L34-23L53-12L-33-9L-55-13Z", "#e9f6ff");
  stamp(c, "M-33-9L53-12L52 13L-33 16Z", "#879abc");
  stamp(c, "M-58-16L-44-26H-35L-27-12V17L-34 27H-49L-60 15Z", "#8589ab", INK, 3.5);
  stamp(c, "M-58-16L-44-25L-38-24L-32-14L-44-10L-58-8Z", "#d8ebff");
  stamp(c, "M-59-7L-46-10V15L-51 20L-58 13Z", "#abbedd");
  stamp(c, "M-34-24L-25-25L-19-12V20L-26 26L-34 25L-29 17V-11Z M33-26L42-24L53-14V19L46 27L36 26L43 17V-11Z", "#ffc34d", INK, 2.6);
  stamp(c, "M-11-31H13L21-15V17L13 30H-10L-17 17V-16Z", "#e6923a", INK, 3.5);
  stamp(c, "M-11-29H12L17-17H-15Z M-12 15L18 13L12 25L-8 25Z", "#ffe47a");
  stamp(c, "M-15 0L1-19L20 0L2 20Z", accent, INK, 3.5);
  stamp(c, "M-11 0L1-15V-1Z", "#e5ffff");
  stamp(c, "M-11 0H1L14 0L2 15Z", "#4638795f");
}

function plans(c: Ctx, tool: Tool) {
  stamp(c, "M-41-94L51-95L48-22L-37-13Z", "#2877a9", INK, 4);
  stamp(c, "M-30-84H40V-32L-28-27Z", "", "#89d7e6", 1.8);
  if (tool === "remove") stamp(c, "M-16-74L22-42M-16-42L22-74", "", "#ffdfac", 6);
  else {
    stamp(c, "M-9-78V-37M15-78V-37", "", "#fff3c3", 4);
    if (tool === "rail") stamp(c, "M-18-74H24M-18-64H24M-18-54H24M-18-44H24", "", "#fff3c3", 3);
    else stamp(c, "M3-77V-68M3-63V-54M3-49V-40", "", "#fff3c3", 3);
  }
  stamp(c, "M-43-104H49L57-96L51-86H-44L-51-96Z M-43-26L51-32L57-23L51-14L-42-8L-48-17Z", "#ffcf77", INK, 3.5);
  stamp(c, "M-41-100H47L50-94H-44Z M-41-23L49-29L51-24L-44-17Z", "#fff4bc");
}

function hands(c: Ctx, tool: Tool, progress: number, time: number, bounds: Bounds) {
  const spread = Math.min(265, (bounds.right - bounds.left) * .31);
  const swing = Math.sin(Math.PI * progress) ** 4;
  const bob = Math.sin(time * 2.3) * 2.5;
  c.save();
  c.translate(CX - spread, 471 + bob + swing * 7);
  c.scale(-.91, .91);
  sleeve(c);
  c.rotate(-.19);
  plans(c, tool);
  gauntlet(c);
  c.restore();
  c.save();
  c.translate(CX + spread * (1 - swing) + 96 * swing, 458 - bob - swing * 13);
  sleeve(c);
  c.rotate(-.24 - swing * .65 + Math.sin(time * 1.8) * .02);
  c.save();
  mallet(c, tool);
  c.restore();
  gauntlet(c);
  c.restore();
}

function sight(c: Ctx, x: number, y: number, valid: boolean, progress: number) {
  c.save();
  c.translate(x, y);
  if (progress > .42 && progress < 1) {
    const t = (progress - .42) / .58;
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, r = (i % 4 * 24 + 45) * t;
      star(c, r * Math.sin(a), r * Math.cos(a) * .42 - 97 * t * (1 - t), 9 * (1 - t), 4);
      c.fillStyle = i % 2 ? "#fff8c6" : "#ffa834";
      c.fill();
    }
  }
  const color = progress < 1 ? "#ffe269" : valid ? "#f5ffff" : "#ff8388";
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    stamp(c, "M-2-16H2V-8H-2Z", color, "#292646ac", 1.4);
  }
  oval(c, 0, 0, 3, 3, INK);
  oval(c, 0, 0, 1.7, 1.7, color);
  c.restore();
}

export function drawDwarfView(
  ctx: Ctx, world: World, pose: Pose, aim: Pos, tool: Tool, valid: boolean,
  progress: number, time: number, bounds: Bounds,
): void {
  const cam = new DwarfCamera(pose, eyeLevel(world, pose));
  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  ctx.clip();
  ctx.lineJoin = ctx.lineCap = "round";
  sky(ctx, bounds, pose.yaw, time);
  garden(ctx, world, cam, aim, tool, valid, time, bounds, progress >= 1);
  const center = cam.project(aim.x, aim.y, elevation(world, aim.x, aim.y));
  if (center) sight(ctx, center.x, center.y, valid, progress);
  hands(ctx, tool, progress, time, bounds);
  ctx.restore();
}
