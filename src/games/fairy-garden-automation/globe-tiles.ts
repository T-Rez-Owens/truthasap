// Ground and crops live on the planet. Standing characters are drawn upright in
// a later pass. Project each texture onto the local axes so the furrows and
// shorelines curve with the garden all the way to the horizon.
import { ellipse, roundRect, star } from "./draw";
import { globePath, globePoint } from "./globe";
import { regionIndex } from "./geography";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM, shade } from "./palette";
import { indexOfTile, cropColor, heightAt, plotAt, terrainAt, type Plot, type World } from "./world";

type Ctx = CanvasRenderingContext2D;
const terrain = {
  grass: ["#71d688", "#84e194"],
  dirt: ["#bd7c54", "#c88558"],
  mud: ["#d09863", "#dbab74"],
  peak: ["#e1def4", "#e8e7f9"],
  rock: ["#aba2c8", "#b7afd1"],
  field: ["#79c15c", "#86c761"],
} as const;

// Raw earth follows each island's mineral colors. Emerald turf always
// stays green so a player can identify planting ground on every shore.
const isleDirt = [
  ["#b07956", "#bf865e"], ["#ce704c", "#dc7c54"], ["#cd8561", "#dc9169"],
  ["#b5807c", "#c18984"], ["#c07869", "#d58072"],
] as const;

export function dirtColor(x: number, y: number): string {
  const shades = isleDirt[regionIndex(x, y)] ?? terrain.dirt;
  return shades[(x + y) % 2 ? 1 : 0];
}

function axes(x: number, y: number) {
  const center = globePoint(x, y);
  const left = globePoint(x - .5, y), right = globePoint(x + .5, y);
  const top = globePoint(x, y - .5), bottom = globePoint(x, y + .5);
  return [
    (right.x - left.x) / 32, (right.y - left.y) / 32,
    (bottom.x - top.x) / 32, (bottom.y - top.y) / 32, center.x, center.y,
  ] as const;
}

const frames: ReturnType<typeof axes>[] = [];

function oval(c: Ctx, x: number, y: number, w: number, h: number, paint: string, turn = 0) {
  ellipse(c, x, y, w, h, turn);
  c.fillStyle = paint;
  c.fill();
}

function tuft(c: Ctx, x: number, y: number, color: string) {
  c.beginPath();
  c.moveTo(x - 4, y - 3);
  c.quadraticCurveTo(x, y - 2, x, y);
  c.quadraticCurveTo(x, y - 4, x + 4, y - 6);
  c.strokeStyle = color;
  c.lineWidth = 1.9;
  c.stroke();
}

function details(c: Ctx, kind: keyof typeof terrain, seed: number) {
  const x = seed % 15 - 7, y = seed % 11 - 5;
  if (kind === "grass" || kind === "field") {
    oval(c, x, y + 3, 5, 1.7, "#28865464");
    tuft(c, x, y + 2, "#158553");
    oval(c, x - 2.6, y - .6, 3.4, 1.7, "#239854", .48);
    oval(c, x + 2.4, y - 2.2, 4.2, 2.4, "#adf968", -.79);
    const sx = x < 0 ? 7 : -7;
    star(c, sx, -y + 1, 4, 4, .5);
    c.fillStyle = "#0b9a72";
    c.fill();
    star(c, sx - .8, -y, 2.6, 4, .42);
    c.fillStyle = "#dcfff0";
    c.fill();
  } else if (kind === "dirt") {
    // Matte clods and dry grains contrast with the puddles on wet mud.
    if (seed % 4 === 0) {
      oval(c, x - 2, y + 3, 7, 2.6, "#93443232", -.17);
      oval(c, x + 6, y + 1, 4.5, 1.7, "#ffda913d", -.21);
    }
    if (seed % 3) {
      const r = 1.4 + (seed % 7) * .27;
      const a = seed % 2 ? -.35 : .28;
      oval(c, x, y + 1, r, r * .65, "#8f4b39a3", a);
      oval(c, x, y, r - .3, r * .55, "#df9c69", a);
    }
    if (seed % 2) oval(c, x + 4.5, y + 1.5, 1.5, 1.1, "#904a3991");
    c.fillStyle = "#f5bd7d99";
    c.fillRect(-x - 3, -y + 4, 1.8, 1.5);
    c.fillRect(-x + 1, -y + 3, 1.2, 1);
  } else if (kind === "mud") {
    const r = 4 + seed % 4;
    oval(c, x, y + 1, r, 4, "#f9d68e");
    oval(c, x, y, r, 4, "#a26a51");
    oval(c, x, y + 1, r - 1, 2.8, "#bf845b");
    oval(c, x + 1, y, r / 2, 1, "#ffe7bc9c");
    oval(c, -x - 2, -y + 5, 2, 1.7, "#9c6546");
  } else {
    const peak = kind === "peak";
    const s = peak ? 11 : 4 + seed % 3;
    const px = peak ? 0 : x, py = peak ? 1 : y;
    c.beginPath();
    c.moveTo(px - s, py + s * .7);
    c.lineTo(px, py - s);
    c.lineTo(px + s, py + s * .7);
    c.lineTo(px + s * .1, py + s);
    c.closePath();
    c.fillStyle = peak ? "#a9a3ce" : "#8d87af";
    c.fill();
    c.beginPath();
    c.moveTo(px - s, py + s * .7);
    c.lineTo(px, py - s);
    c.lineTo(px - 1, py + s);
    c.fillStyle = peak ? "#c2bde3" : "#d7ceec";
    c.fill();
    if (peak) {
      c.beginPath();
      c.moveTo(-6, 0);
      c.lineTo(0, -10);
      c.lineTo(6, 0);
      c.lineTo(2, -2);
      c.lineTo(-1, 1);
      c.lineTo(-3, -2);
      c.fillStyle = "white";
      c.fill();
    }
  }
}

// Compile a crop only once per soil, growth stage and feeding state. A single
// high-resolution texture sheet avoids hundreds of per-frame gradient builds.
const CELL = 96, RIPE = 8;
let sheet: Ctx | null = null;
const painted = new Set<number>();

// A seedling fans out into blades, then develops three full heads of grain.
// The garden and workshop icons share the same plant silhouette.
export function drawGrassCrop(c: Ctx, growth: number, ripe: boolean) {
  const age = ripe ? 1 : Math.max(0, Math.min(1, growth));
  const height = 6 + age * 13;
  const spread = .54 + .46 * age;
  oval(c, 0, 9.5, 12 * spread, 3.5, "#47234173");
  c.lineJoin = c.lineCap = "round";
  function blade(root: number, tip: number, length: number, color: string) {
    const x = tip * spread, y = 10 - length * height;
    c.beginPath();
    c.moveTo(root - 2, 10);
    c.quadraticCurveTo(x - 2.5, y + (10 - y) * .33, x, y);
    c.quadraticCurveTo(x + 2.8, y + (10 - y) * .34, root + 2, 10);
    c.closePath();
    c.strokeStyle = "#185b43";
    c.lineWidth = 1.35;
    c.stroke();
    c.fillStyle = color;
    c.fill();
  }
  blade(0, 0, 1.14, "#66cd4b");
  for (const side of [-1, 1]) {
    blade(3 * side, 11.5 * side, .8, "#39ac54");
    if (age >= .3) blade(2 * side, 5 * side, .98, "#79e95f");
  }
  if (ripe) {
    for (const side of [-1, 1, 0]) {
      c.save();
      c.translate(3.6 * side, 9);
      c.rotate(.32 * side);
      const tip = side ? -15 : -20;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, tip);
      c.strokeStyle = "#61532d";
      c.lineWidth = 3.3;
      c.stroke();
      c.strokeStyle = "#ffe278";
      c.lineWidth = 1.8;
      c.stroke();
      oval(c, 0, tip + 2.1, 3.8, 6.4, "#90572e");
      oval(c, 0, tip, 2.6, 3.6, "#fff8cd");
      for (const d of [-1, 1]) {
        oval(c, d * 1.6, tip + 2.5, 1.65, 2.45, "#ffdb6c", .59 * d);
        oval(c, d * 1.5, tip + 5.3, 1.65, 2.3, "#ffbd35", .59 * d);
      }
      c.restore();
    }
  }
  if (age >= .15) {
    blade(-3, -12, .42, "#a5ee4b");
    blade(3, 12, .51, "#7adb38");
    blade(0, -3.5, .59, "#bcf858");
  }
}

function crop(c: Ctx, plot: Plot, frame: number) {
  const stage = plot.stage;
  const level = cropColor(plot);
  const dyed = plot.soil !== undefined;
  const color = GEM_LADDER[level]!;
  const rainbow = dyed && level === TOP_GEM;
  const fill = rainbow ? c.createLinearGradient(-14, 11, 14, -11) : null;
  if (fill) RAINBOW_STOPS.forEach((stop, i) => fill.addColorStop(i / (RAINBOW_STOPS.length - 1), stop));
  roundRect(c, -15, -15, 30, 30, 5);
  c.fillStyle = fill ?? (dyed ? color.fill : stage === "wild" ? "#b9e76e" : plot.fed ? "#a1674e" : "#bd8159");
  c.fill();
  c.strokeStyle = dyed ? shade(color.fill, -.38) : stage === "wild" ? "#549453" : "#875442";
  c.lineWidth = 1.6;
  c.stroke();
  if (stage === "wild") {
    tuft(c, -5, -3, "#48834f");
    tuft(c, 6, 1, "#398451");
    tuft(c, -3, 10, "#48834f");
    oval(c, 9, -6, 1.9, 2, "#fffae1");
    oval(c, -7, 7, 1.9, 1.9, "#fff7e8");
    return;
  }
  for (let i = -9; i < 11; i += 6) {
    roundRect(c, -12, i, 24, 3.3, 1.65);
    c.fillStyle = "#fff5ba52";
    c.fill();
    roundRect(c, -12, i, 24, 2.3, 1.15);
    c.fillStyle = "#53234460";
    c.fill();
  }
  if (stage === "tilled") return;
  drawGrassCrop(c, (frame - 2) / (RIPE - 2), stage === "ripe");
  if (plot.fed) {
    oval(c, -10, 10, 3.1, 3.6, "#327ba3", .24);
    oval(c, -10, 9.6, 2.3, 2.8, "#73edff", .24);
    oval(c, -10.6, 9.4, .8, 1.1, "#fff");
  }
}

function field(c: Ctx, plot: Plot, tick: number) {
  const frame = plot.stage === "wild" ? 0 : plot.stage === "tilled" ? 1
    : plot.stage === "ripe" ? RIPE : 2 + Math.min(RIPE - 3, Math.floor(plot.grow * (RIPE - 2)));
  const column = plot.soil === undefined ? 0 : cropColor(plot) + 1;
  const row = frame + (plot.fed ? RIPE + 1 : 0);
  const id = row * (GEM_LADDER.length + 1) + column;
  if (!sheet && typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = CELL * (GEM_LADDER.length + 1);
    canvas.height = 2 * CELL * (RIPE + 1);
    sheet = canvas.getContext("2d");
  }
  if (sheet) {
    const sx = column * CELL, sy = row * CELL;
    if (!painted.has(id)) {
      sheet.save();
      sheet.translate(sx + CELL / 2, sy + CELL / 2);
      sheet.scale(CELL / 32, CELL / 32);
      sheet.lineCap = "round";
      crop(sheet, plot, frame);
      sheet.restore();
      painted.add(id);
    }
    c.drawImage(sheet.canvas, sx, sy, CELL, CELL, -16, -16, 32, 32);
  } else crop(c, plot, frame);
  if (plot.stage === "ripe") {
    const glint = 3.7 + 2.5 * Math.sin(tick * 4);
    star(c, 10, -11, glint, 4, .33);
    c.fillStyle = "#fff";
    c.fill();
  }
}

const edges = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

function rim(c: Ctx, world: World, x: number, y: number, tick: number) {
  const z = heightAt(world, x, y);
  for (const [dx, dy] of edges) {
    const water = terrainAt(world, x + dx, y + dy) === "water";
    if (!water && (!z || heightAt(world, x + dx, y + dy) >= z)) continue;
    // Work in the edge's own frame. Rock shelves and shores sit entirely
    // within the source tile, so neighboring paint order cannot hide them.
    c.save();
    c.transform(-dy, dx, -dx, -dy, 0, 0);
    c.fillStyle = water ? "#ffd995" : "#59455d69";
    c.fillRect(-16, -16, 32, water ? 3.6 : 2.4);
    c.fillStyle = water ? "#fff2bb" : "#fff0cc7a";
    c.fillRect(-16, water ? -13.4 : -13.6, 32, 1);
    if (water) {
      oval(c, 6 * Math.sin(tick), -15.45, 6.7, .9, "#fffedb");
      oval(c, -9, -14.9, 2.2, .7, "#eed597");
    }
    c.restore();
  }
}

export function drawGround(c: Ctx, world: World, x: number, y: number, time: number, roadLevel: number): void {
  const tile = terrainAt(world, x, y);
  if (tile === "water") return;
  const plot = plotAt(world, x, y);
  const kind = tile === "mud" || tile === "rock" || tile === "peak" || tile === "field" || tile === "grass" ? tile : "dirt";
  // Road ribbons are overlaid in the transport pass. Leave bare shoulders.
  const key = indexOfTile(x, y);
  const local = frames[key] ??= axes(x, y);
  const seed = Math.abs(x * 41 + y * 73 + x * y * 7) % 229;
  const color = kind === "dirt" ? dirtColor(x, y) : terrain[kind][(x + y) % 2 ? 1 : 0];
  c.save();
  globePath(c, x, y);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.stroke();
  c.transform(...local);
  c.lineCap = "round";
  if (plot) field(c, plot, time + seed);
  else if (tile !== "road") details(c, kind, seed);
  else if (roadLevel >= 4) {
    star(c, -12, -11, 2.4 + Math.sin(time * 2 + seed), 4, .4);
    c.fillStyle = "#fff6af";
    c.fill();
  }
  rim(c, world, x, y, time + seed);
  c.restore();
}
