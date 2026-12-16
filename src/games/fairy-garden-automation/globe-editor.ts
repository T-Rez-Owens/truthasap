// Shared terrain editor for the two Garden Isle overlays. Keep picking in
// planet coordinates at every zoom and draw the same cells that get edited.
import { drawGlobe, globePath, globePick, globePoint } from "./globe";
import {
  drawBoulder, drawBramble, drawGarage, drawMineDoor, drawPitFountain, drawShed,
  drawShopStall, drawTree, drawWorkshop, terrainColor,
} from "./iso-draw";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { COLS, ROWS, baseTile, inMap, plotAt, terrainAt, type Pos, type World } from "./world";
import "./expansion.css";

const W = 1420, H = 1120;
const arrows: Record<string, Pos> = {
  ArrowUp: { x: 0, y: -1 }, ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 },
};

interface Options {
  label: string;
  legend: string;
  cursor: Pos;
  begin?: () => void;
  paint: (tiles: Pos[]) => void;
  preview: (x: number, y: number, dragging: boolean) => string | number | undefined;
  coast?: (i: number) => boolean;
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
  let cursor = options.cursor;
  let drag: { from: Pos; id: number } | null = null;
  let scale = 1, dx = W / 2 - 390, dy = H / 2 - 300;

  const board = document.createElement("div");
  board.className = "fga-coast-board";
  const canvas = document.createElement("canvas");
  canvas.className = "fga-coast-map";
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", options.label + ". Arrow keys move. Space marks a tile.");
  const ctx = canvas.getContext("2d")!;
  const coord = document.createElement("span");
  coord.className = "fga-coast-coord";
  const legend = document.createElement("span");
  legend.className = "fga-coast-legend";
  legend.textContent = options.legend;
  const zoom = document.createElement("button");
  zoom.className = "fga-coast-zoom";
  zoom.type = "button";
  zoom.textContent = "Zoom in";
  zoom.onclick = () => {
    scale = scale === 1 ? 2.5 : 1;
    focus(cursor);
    zoom.textContent = scale === 1 ? "Zoom in" : "Full island";
    draw();
  };
  board.append(canvas, coord, legend, zoom);

  function focus(tile: Pos) {
    cursor = tile;
    const point = globePoint(cursor.x, cursor.y);
    dx = W / 2 - scale * (scale === 1 ? 390 : point.x);
    dy = H / 2 - scale * (scale === 1 ? 300 : point.y);
  }

  function draw() {
    ctx.resetTransform();
    ctx.fillStyle = "#221a45";
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(scale, 0, 0, scale, dx, dy);
    ctx.save();
    drawGlobe(ctx, 0);
    ctx.restore();
    const preview = drag ? new Set(rectangle(drag.from, cursor).map(p => p.y * COLS + p.x)) : null;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        const terrain = world.paths.has(i) ? "road" : terrainAt(world, x, y);
        const p = globePoint(x, y);
        const mark = options.preview(x, y, preview?.has(i) ?? false);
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
        if (mark !== undefined) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = "white";
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        if (terrain === "tree") drawTree(ctx, p, 0, i, 0.7);
        if (terrain === "boulder") drawBoulder(ctx, p);
        if (terrain === "bramble") drawBramble(ctx, p, 0);
        switch (baseTile(x, y).building) {
          case "mine": drawMineDoor(ctx, p, 0); break;
          case "garage": drawGarage(ctx, p); break;
          case "workshop": drawWorkshop(ctx, p, 0, null); break;
          case "shop": drawShopStall(ctx, p); break;
          case "pit": drawPitFountain(ctx, p, 0); break;
          case "shed": drawShed(ctx, p, 0); break;
        }
      }
    }
    const { x, y } = cursor;
    globePath(ctx, x, y);
    ctx.strokeStyle = "#28114c";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
    const soil = plotAt(world, x, y)?.soil;
    coord.textContent = (x + 1) + ", " + (y + 1) + " · " +
      (soil !== undefined ? GEM_LADDER[soil]!.name + " soil" : terrainAt(world, x, y));
  }

  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * W / rect.width - dx) / scale;
    const y = ((e.clientY - rect.top) * H / rect.height - dy) / scale;
    return globePick(x, y);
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
    options.paint(rectangle(start, cursor));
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
