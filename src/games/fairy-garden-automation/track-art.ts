import { globePath, globePoint } from "./globe";
import { GEM_LADDER, RAINBOW_STOPS, TOP_GEM } from "./palette";
import { inMap, indexOfTile, type Pos, type World } from "./world";

export function roadColor(world: World, x: number, y: number): number {
  const key = indexOfTile(x, y);
  return world.tracks.has(key) ? -1 : world.traffic.colors.get(key) ?? -1;
}

// Both cameras provide projected midpoints. Outline all branches together so
// intersections stay open and Peach remains distinct from the sandy paving.
export function drawRoadRibbon(ctx: CanvasRenderingContext2D, p: Pos, ends: Pos[], level: number, width: number): void {
  const gem = GEM_LADDER[level];
  if (!gem) return;
  let paint: string | CanvasGradient = gem.fill;
  if (level === TOP_GEM) {
    // Span the road length in its projected direction. An isolated tile
    // gets a round marker with a full rainbow across its diameter.
    const a = ends[0] ?? { x: p.x - width / 2, y: p.y };
    const b = ends[1] ?? (ends.length ? p : { x: p.x + width / 2, y: p.y });
    paint = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    for (const [i, color] of RAINBOW_STOPS.entries()) paint.addColorStop(i / (RAINBOW_STOPS.length - 1), color);
  }
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const end of ends.length ? ends : [p]) {
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(end.x, end.y);
  }
  ctx.strokeStyle = "#633f61";
  ctx.lineWidth = width * 1.42;
  ctx.stroke();
  ctx.strokeStyle = paint;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

// Draw in the rotated terrain pass, before vehicles and workers. Neighboring
// cells share an exact projected midpoint, including around the globe's rim.
export function drawTracks(ctx: CanvasRenderingContext2D, world: World, at: Pos, screen: Pos): void {
  const { x, y } = at;
  const ends: Pos[] = [];
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
    if (inMap(x + dx, y + dy) && world.tracks.has(indexOfTile(x + dx, y + dy))) {
      ends.push(globePoint(x + dx / 2, y + dy / 2));
    }
  }
  const stops: Pos[] = [];
  if (!ends.length) {
    stops.push(globePoint(x, y - 0.35), globePoint(x, y + 0.35));
    ends.push(...stops);
  } else if (ends.length === 1) {
    const end = ends[0]!;
    const stop = { x: screen.x + (screen.x - end.x) * 0.55, y: screen.y + (screen.y - end.y) * 0.55 };
    ends.push(stop);
    stops.push(stop);
  }

  ctx.save();
  globePath(ctx, x, y);
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (ends.length === 2) {
    const [a, b] = ends as [Pos, Pos];
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(screen.x, screen.y, b.x, b.y);
  } else {
    for (const end of ends) {
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(screen.x, screen.y);
    }
  }
  // A dark ballast bed, cedar sleepers and two silver running edges.
  const stroke = (width: number, paint: string) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = paint;
    ctx.stroke();
  };
  stroke(13, "#56405b");
  stroke(11, "#926164");
  ctx.lineCap = "butt";
  ctx.setLineDash([2.4, 2.2]);
  stroke(12, "#ffbf78");
  ctx.setLineDash([]);
  stroke(9, "#412f54");
  stroke(7.6, "#efffff");
  stroke(5, "#493951");
  ctx.setLineDash([2.4, 2.2]);
  stroke(3.7, "#c68558");

  ctx.setLineDash([]);
  ctx.lineCap = "round";
  for (const stop of stops) {
    const angle = Math.atan2(stop.y - screen.y, stop.x - screen.x);
    const dx = -Math.sin(angle) * 4;
    const dy = Math.cos(angle) * 4;
    ctx.beginPath();
    ctx.moveTo(stop.x - dx, stop.y - dy);
    ctx.lineTo(stop.x + dx, stop.y + dy);
    stroke(4, "#52344d");
    stroke(2, "#ffdb65");
  }
  ctx.restore();
}
