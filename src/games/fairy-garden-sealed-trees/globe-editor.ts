import { ISLES, buildableZone, regionIndex } from "./geography";
import { drawDarkOcean } from "./crossings-art";
// Shared terrain editor for blueprints and soil. Keep picking in
// planet coordinates at every zoom and draw the same cells that get edited.
import { GLOBE_TILES, drawGlobe, globePath, globePick, globePoint } from "./globe";
import {
  drawBoulder, drawBramble, drawGarage, drawMineDoor, drawPitFountain, drawShed,
  drawShopStall, drawTree, drawWorkshop, terrainColor,
} from "./iso-draw";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { indexOfTile, structureAt, inMap, plotAt, terrainAt, type Pos, type World } from "./world";
import "./expansion.css";

const W = 2272, H = 1792;
const arrows: Record<string, Pos> = {
  ArrowUp: { x: 0, y: -1 }, ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 },
};

export type GlobeMark = string | number | { road: number };

interface Options {
  label: string;
  legend: string;
  cursor: Pos;
  begin?: () => void;
  paint: (tiles: Pos[]) => void;
  preview: (x: number, y: number, dragging: boolean) => GlobeMark | undefined;
  selection?: (tiles: Pos[]) => { tiles: Pos[]; label: string };
  coast?: (i: number) => boolean;
  overlay?: (ctx: CanvasRenderingContext2D, scale: number) => void;
}

function rectangle(a: Pos, b: Pos): Pos[] {
  const points: Pos[] = [];
  for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) {
    for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) points.push({ x, y });
  }
  return points;
}

function gem(ctx: CanvasRenderingContext2D, level: number, p: Pos) {
  if (level !== TOP_GEM) return GEM_LADDER[level]!.fill;
  const fill = ctx.createLinearGradient(p.x - 12, p.y - 6, p.x + 12, p.y + 6);
  RAINBOW_STOPS.forEach((color, i) => fill.addColorStop(i / (RAINBOW_STOPS.length - 1), color));
  return fill;
}

export function globeEditor(world: World, options: Options) {
  // The square-to-disc projection bows near the poles. Fit the *projected*
  // footprint instead of centering a fixed-size box on the landing tile.
  const local = (x: number, y: number) => regionIndex(x, y) === world.activeIsland && buildableZone(world, x, y);
  const cells = GLOBE_TILES.filter(p => local(p.x, p.y));
  const xs = cells.map(p => p.point.x), ys = cells.map(p => p.point.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const whole = Math.min(W * .93 / (right - left + 44), H * .85 / (bottom - top + 44));
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  let cursor = local(options.cursor.x, options.cursor.y) ? options.cursor : ISLES[world.activeIsland] ?? { x: 8, y: 8 };
  let drag: { from: Pos; id: number } | null = null;
  let scale = whole, dx = W / 2 - scale * middle.x, dy = H / 2 - scale * middle.y;

  const board = document.createElement("div");
  board.className = "fgst-coast-board";
  const canvas = document.createElement("canvas");
  canvas.className = "fgst-coast-map";
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", options.label + ". Arrow keys move. Space marks a tile.");
  const ctx = canvas.getContext("2d")!;
  const coord = document.createElement("span");
  coord.className = "fgst-coast-coord";
  const legend = document.createElement("span");
  legend.className = "fgst-coast-legend";
  legend.textContent = options.legend;
  const zoom = document.createElement("button");
  zoom.className = "fgst-coast-zoom";
  zoom.type = "button";
  zoom.textContent = "Zoom in";
  zoom.onclick = () => {
    scale = scale === whole ? whole * 2.5 : whole;
    focus(cursor);
    zoom.textContent = scale === whole ? "Zoom in" : "Full island";
    draw();
  };
  board.append(canvas, coord, legend, zoom);

  function focus(tile: Pos, closeUp = false) {
    if (!local(tile.x, tile.y)) return;
    if (closeUp) {
      // Keep a three-tile example legible on the full world map, including
      // on phones. The usual zoom button still returns to the wide view.
      scale = whole * 4;
      zoom.textContent = "Full island";
    }
    cursor = tile;
    const point = scale === whole ? middle : globePoint(cursor.x, cursor.y);
    dx = W / 2 - scale * point.x;
    dy = H / 2 - scale * point.y;
  }

  function draw() {
    ctx.resetTransform();
    ctx.fillStyle = "#221a45";
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(scale, 0, 0, scale, dx, dy);
    ctx.save();
    drawGlobe(ctx, 0);
    drawDarkOcean(ctx);
    ctx.restore();
    const area = drag && rectangle(drag.from, cursor);
    const selection = area && options.selection?.(area);
    const preview = area && new Set((selection?.tiles ?? area).map(p => indexOfTile(p.x, p.y)));
    for (const { x, y, point: p } of cells) {
      if (p.x * scale + dx < -40 * scale || p.x * scale + dx > W + 40 * scale ||
          p.y * scale + dy < -40 * scale || p.y * scale + dy > H + 70 * scale) continue;
      const i = indexOfTile(x, y);
      const terrain = world.paths.has(i) ? "road" : terrainAt(world, x, y);
      const paint = options.preview(x, y, preview?.has(i) ?? false);
      const road = typeof paint === "object" ? paint.road : undefined;
      const mark = typeof paint === "object" ? paint.road < 0 ? "#c9bce0" : paint.road : paint;
      const soil = plotAt(world, x, y)?.soil;
      const field = terrain === "field";
      const coast = options.coast?.(i);
      globePath(ctx, x, y);
      if (mark !== undefined || coast || terrain !== "water") {
        ctx.fillStyle = typeof mark === "number" ? gem(ctx, mark, p) : mark ??
          (coast ? "#ffec98" : soil !== undefined ? gem(ctx, soil, p) : field ? "#fff3d1" : terrainColor(terrain, x, y));
        ctx.fill();
      }
      ctx.strokeStyle = mark !== undefined ? "#51296e" : field ? "#774468" :
        coast ? "#cb8d41" : terrain === "water" ? "#e0faff50" : "#526c7550";
      ctx.lineWidth = mark !== undefined ? 3 : field ? 2 : 1;
      ctx.stroke();
      if (road !== undefined) {
        ctx.fillStyle = "#493457";
        ctx.fillRect(p.x - 7, p.y - 4, 14, 8);
        ctx.fillStyle = "white";
        ctx.fillRect(p.x - 5, p.y - 1, 4, 2);
        ctx.fillRect(p.x + 1, p.y - 1, 4, 2);
      } else if (mark !== undefined) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "white";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (!structureAt(world, x, y) && !["tree", "boulder", "bramble"].includes(terrain)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(0.65, 0.65);
      ctx.translate(-p.x, -p.y);
      if (terrain === "tree") drawTree(ctx, p, 0, i, 0.7);
      if (terrain === "boulder") drawBoulder(ctx, p);
      if (terrain === "bramble") drawBramble(ctx, p, 0);
      switch (structureAt(world, x, y)) {
        case "mine": drawMineDoor(ctx, p, 0); break;
        case "garage": drawGarage(ctx, p); break;
        case "workshop": drawWorkshop(ctx, p, 0, null); break;
        case "shop": drawShopStall(ctx, p); break;
        case "pit": drawPitFountain(ctx, p, 0); break;
        case "shed": drawShed(ctx, p, 0); break;
      }
      ctx.restore();
    }
    const { x, y } = cursor;
    globePath(ctx, x, y);
    ctx.strokeStyle = "#28114c";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (!drag) options.overlay?.(ctx, scale);
    const soil = plotAt(world, x, y)?.soil;
    coord.textContent = selection?.label ?? (x + 1) + ", " + (y + 1) + " · " +
      (soil !== undefined ? GEM_LADDER[soil]!.name + " soil" : terrainAt(world, x, y));
  }

  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W / rect.width - dx) / scale;
    const y = ((e.clientY - rect.top) * H / rect.height - dy) / scale;
    const tile = globePick(x, y);
    return tile && local(tile.x, tile.y) ? tile : null;
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const tile = hit(e);
    if (!tile) return;
    canvas.setPointerCapture(e.pointerId);
    cursor = tile;
    drag = { from: tile, id: e.pointerId };
    options.begin?.();
    draw();
  };
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const tile = hit(e);
    if (tile && (tile.x !== cursor.x || tile.y !== cursor.y)) {
      cursor = tile;
      draw();
    }
  };
  canvas.onlostpointercapture = () => {
    if (drag) {
      drag = null;
      draw();
    }
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const start = drag.from;
    drag = null;
    cursor = hit(e) ?? cursor;
    options.paint(rectangle(start, cursor).filter(p => local(p.x, p.y)));
  };
  canvas.onkeydown = e => {
    const step = arrows[e.key];
    if (step) {
      e.preventDefault();
      const x = cursor.x + step.x, y = cursor.y + step.y;
      if (inMap(x, y)) focus({ x, y });
      draw();
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      options.paint([cursor]);
    }
  };
  return { board, draw, focus };
}
