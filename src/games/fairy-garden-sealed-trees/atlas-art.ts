// The same 800 × 540 coordinate system drives illustration, route animation and picking.
import { EMBER, PORTS, islandComplete, total, type Atlas } from "./atlas";
import { ellipse, roundRect, star } from "./draw";
import { gemColor, RAINBOW_STOPS } from "./palette";

export interface ChartRoute {
  unlocked: boolean;
  progress: number | null;
  returning: boolean;
  cargo: number;
  gem?: number;
  level: number;
  specialty: number;
  complete: boolean;
}

export function chartRoute(atlas: Atlas, i: number): ChartRoute {
  const r = atlas.routes[i]!;
  const gem = r.hold.findIndex(n => n > 0);
  return {
    unlocked: r.unlocked, returning: r.phase === "back",
    progress: r.phase === "home" ? null : r.elapsed / PORTS[i]!.seconds,
    cargo: r.phase === "out" ? r.kits.length : total(r.hold),
    gem: gem < 0 ? undefined : gem, specialty: r.specialty,
    level: r.sites.filter(s => s !== "empty").length, complete: islandComplete(atlas, i),
  };
}

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
type Position = { x: number; y: number };
type Place = Position & { id: number; labelY: number };
const HOME = PORTS.length;
const SEA: Place[] = [
  { id: HOME, x: 400, y: 270, labelY: 343 },
  { id: 0, x: 675, y: 175, labelY: 246 },
  { id: 1, x: 130, y: 118, labelY: 189 },
  { id: 2, x: 126, y: 397, labelY: 468 },
  { id: 3, x: 410, y: 94, labelY: 160 },
  { id: 4, x: 644, y: 406, labelY: 477 },
];
const SPACE: Place[] = [
  { id: HOME, x: 372, y: 375, labelY: 497 },
  { id: EMBER, x: 134, y: 135, labelY: 246 },
  { id: EMBER + 1, x: 606, y: 165, labelY: 284 },
];
const TAU = Math.PI * 2;
const WHITE = "#fffefa";
const INK = "#41325f";
const GOLD = "#ffd163";

function plaqueWidth(id: number): number {
  return id === EMBER + 1 ? 198 : 178;
}

export function chartHit(x: number, y: number, selected: number): number | null {
  const space = selected >= EMBER && selected < HOME;
  for (const place of space ? SPACE : SEA) {
    const dx = x - place.x;
    const dy = y - place.y;
    if (Math.abs(dx) <= plaqueWidth(place.id) / 2 && Math.abs(y - place.labelY) <= 24) return place.id;
    const radius = space ? 103 : place.id === HOME ? 96 : 86;
    if ((dx / radius) ** 2 + ((dy + (space ? 0 : 14)) / (space ? 89 : 66)) ** 2 <= 1) return place.id;
  }
  return null;
}

// Only static paths go in this cache, with movement applied to the local coordinates.
const shapes = new Map<string, Path2D>();
function shape(ctx: Ctx, d: string, color: Paint, rim?: string, width = 2): void {
  let path = shapes.get(d);
  if (!path) {
    path = new Path2D(d);
    shapes.set(d, path);
  }
  ctx.fillStyle = color;
  ctx.fill(path);
  if (rim) {
    ctx.lineWidth = width;
    ctx.strokeStyle = rim;
    ctx.stroke(path);
  }
}

function oval(ctx: Ctx, color: Paint, x: number, y: number, rx: number, ry = rx, angle = 0): void {
  ellipse(ctx, x, y, rx, ry, angle);
  ctx.fillStyle = color;
  ctx.fill();
}

function box(ctx: Ctx, color: Paint, x: number, y: number, w: number, h: number, r = 2): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx: Ctx, color: Paint, width: number, x: number, y: number, endX: number, endY: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function gradient(ctx: Ctx, y: number, bottom: number, ...colors: string[]): CanvasGradient {
  const g = ctx.createLinearGradient(0, y, 0, bottom);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

function glow(ctx: Ctx, color: string, x: number, y: number, radius: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  oval(ctx, g, x, y, radius);
}

function glint(ctx: Ctx, x: number, y: number, size: number, color = WHITE): void {
  star(ctx, x, y, size, 4, 0.27);
  ctx.fillStyle = color;
  ctx.fill();
}

export function cloud(ctx: Ctx, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  shape(ctx, "M-58 1Q-58-14-37-13C-41-31-15-39-5-26C11-52 45-37 41-15Q66-14 61 1Q52 9 12 10Q-56 10-58 1Z",
    gradient(ctx, -37, 10, WHITE, "#faffff", "#caebff"));
  oval(ctx, WHITE, -12, -4, 31, 5);
  ctx.restore();
}

function sea(ctx: Ctx, time: number): void {
  ctx.fillStyle = gradient(ctx, 0, 540, "#307eb9", "#296ab4", "#27367d");
  ctx.fillRect(0, 0, 800, 540);
  shape(ctx, "M0 70C190 118 412-19 588 70S790 126 800 88V0H0Z", "#ffffff25");
  shape(ctx, "M0 329C210 249 244 462 464 416S669 233 800 297V540H0Z", "#3069b827");
  // Offshore sand bars.
  for (const { x, y } of SEA) {
    oval(ctx, "#72ffe632", x, y + 13, 162, 85);
    oval(ctx, "#66f6e66b", x, y + 13, 139, 71);
    ellipse(ctx, x, y + 14, 119 + 2 * Math.sin(time * 2), 60);
    ctx.strokeStyle = "#cefffd9c";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // A deterministic scatter avoids shimmer in the short wavelets.
  for (let i = 0; i < 133; i++) {
    const x = ((i * 353 + i * i * 17) % 827) - 10 + 3 * Math.sin(i + time);
    const y = (i * 79 + 11) % 541 + 2 * Math.cos(i * 4 + time);
    if (i % 9 === 0) glint(ctx, x, y, 4 + 2.8 * Math.sin(2.5 * time + i), "#fffedd");
    else {
      const w = 4 + (i % 15);
      line(ctx, i % 4 ? "#e9ffff67" : "#286fb838", 2.6, x, y, x + w, y);
      if (i % 4 === 0) line(ctx, "#d1ffff90", 2, x - 4, y + 4, x + 5, y + 4);
    }
  }
  // Compass rose in the open water.
  ctx.save();
  ctx.translate(272, 74);
  ctx.scale(0.71, 0.71);
  ctx.globalAlpha = 0.66;
  for (const radius of [43, 49]) {
    ellipse(ctx, 0, 0, radius, radius);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#eeffff";
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.save();
    if (i % 2) ctx.scale(0.57, 0.57);
    shape(ctx, "M0-57L-9-8L0 0Z", WHITE);
    shape(ctx, "M0-57L9-8L0 0Z", i === 0 ? "#eb527b" : "#267cad");
    ctx.restore();
    ctx.rotate(TAU / 8);
  }
  oval(ctx, WHITE, 0, 0, 6);
  ctx.restore();
  for (const [x, y, scale] of [[522, 38, 0.66], [746, 293, 0.68], [407, 492, 1.05], [291, 513, 0.42]] as const) {
    const offset = Math.sin(time * 0.24 + x) * 17;
    oval(ctx, "#14519e34", x + offset + 6, y + 15, scale * 51, scale * 9);
    cloud(ctx, x + offset, y, scale);
  }
  for (let i = 0; i < 5; i++) {
    const x = 307 + i * 30 + Math.cos(time * 0.41) * 47;
    const y = 418 + Math.abs(i - 2) * 10 + Math.sin(time * 0.85 + i * 0.5) * 9;
    const wing = y - 3 - Math.sin(4 * time + i * 0.8) * 4;
    line(ctx, WHITE, 3, x - 8, wing, x, y);
    line(ctx, WHITE, 3, x + 8, wing, x, y);
  }
}

function crystal(ctx: Ctx, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  shape(ctx, "M0-16L11-4L8 6L0 14L-8 6L-11-4Z", color, WHITE, 1.6);
  shape(ctx, "M0-16L-2-3L-11-4Z M-11-4L-2-3L0 14L-8 6Z", "#ffffff93");
  shape(ctx, "M-2-3L11-4L0 14Z", "#51257854");
  ctx.restore();
}

function pine(ctx: Ctx, x: number, y: number, scale: number, deep = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  oval(ctx, "#28515c4d", 3, 0, 14, 5);
  box(ctx, "#93545c", -3, -17, 6, 18);
  for (let j = 0; j < 3; j++) {
    ctx.save();
    ctx.translate(0, -j * 13);
    ctx.scale(1 - j * 0.18, 1 - j * 0.08);
    shape(ctx, "M0-38L18-12Q20-8 1-7Q-18-7-18-11Z", deep ? "#22766d" : "#37a36c", "#316465", 1.5);
    shape(ctx, "M0-36L0-14L-15-12Z", deep ? "#43baa0" : "#91db70");
    ctx.restore();
  }
  ctx.restore();
}

function cottage(ctx: Ctx, x: number, y: number, windmill: boolean, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, "#38335b4f", 3, 0, 37, 13);
  shape(ctx, "M-29-29L2-29L2 9L-29 1Z", windmill ? "#f2b187" : "#ac5e45", "#884952");
  shape(ctx, "M2-29L16-46L29-30L29 0L2 9Z", windmill ? "#fff1cb" : "#ed9968", "#884952");
  box(ctx, "#865578", 10, -14, 11, 18, 5);
  box(ctx, GOLD, -20, -19, 12, 13);
  line(ctx, "#a76653", 2, -14, -19, -14, -6);
  const roof = windmill ? "#ff527f" : "#4175a0";
  shape(ctx, "M-36-28L-18-55L16-47L1-20Z", roof, "#744561", 2.3);
  shape(ctx, "M16-47L35-28L29-25L16-39L3-19L-3-21Z", WHITE, "#744561", 2);
  for (let i = 0; i < 3; i++) line(ctx, "#ffffff65", 2, -24 + i * 10, -45 + i * 2, -33 + i * 10, -30 + i * 2);
  if (windmill) {
    ctx.translate(15, -30);
    ctx.rotate(time * 0.74);
    for (let i = 0; i < 4; i++) {
      line(ctx, "#895264", 3, 0, 0, 0, -41);
      shape(ctx, "M0-16L-8-12L-12-41L0-41Z", "#fffbe8", "#874460", 1.3);
      shape(ctx, "M0-30L-10-30L-11-35L0-35Z", roof);
      ctx.rotate(TAU / 4);
    }
    oval(ctx, "#8e4a5d", 0, 0, 7);
    oval(ctx, GOLD, 0, 0, 4);
  }
  ctx.restore();
}

export function drawIslet(
  ctx: Ctx, id: number, x: number, y: number, scale: number, time: number,
  route: ChartRoute | undefined, selected: boolean,
): void {
  const level = route?.unlocked ? route.level : 0;
  const sky = id === 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  oval(ctx, "#1b5e9c52", 4, 20, 99, 41);
  if (selected) {
    ellipse(ctx, 0, 10, 110 + 3 * Math.sin(time * 3), 58 + 2 * Math.sin(time * 3));
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff4a4";
    ctx.stroke();
  }
  const shore = "M-92-11L-30-40Q-7-51 13-43L89-11Q107 1 86 12L21 43Q5 50-17 44L-85 16Q-111 2-92-11Z";
  ctx.save();
  ctx.translate(0, 11);
  shape(ctx, shore, sky ? "#9281de" : "#e79e67", "#fff9e6", 4);
  ctx.restore();
  shape(ctx, shore, sky ? "#c9b9fa" : "#ffe4a1", "#ffefc9", 2);
  ctx.save();
  ctx.scale(0.89, 0.87);
  ctx.translate(0, -5);
  shape(ctx, shore, id === 3 ? "#8256b0" : id === 4 ? "#5596b6" : id === 1 ? "#cd7959" : "#50ae75");
  ctx.translate(0, -6);
  shape(ctx, shore, id === 3 ? "#dfabff" : id === 4 ? "#bdfff7" : id === 1 ? "#faa864" : id === 0 ? "#7ed379" : "#a3e578");
  ctx.restore();

  if (id === 0) {
    pine(ctx, -33, -15, 1.15, true);
    pine(ctx, -7, -23, 1.38);
    pine(ctx, 15, -16, 0.93, true);
    pine(ctx, -62, -6, 0.9);
    cottage(ctx, 33, 3, false, time);
    pine(ctx, -37, 12, 1.1);
    pine(ctx, -16, 23, 0.77, true);
    for (let i = 0; i < 3; i++) {
      const log = 7 + i * 11;
      line(ctx, "#9d5147", 10, log, 23 - i * 3, log + 16, 15 - i * 3);
      oval(ctx, "#ffe497", log, 23 - i * 3, 4.5);
      oval(ctx, "#c17d57", log, 23 - i * 3, 2);
    }
  } else if (id === 1) {
    for (const [dx, dy, s] of [[-23, -21, 0.8], [7, -9, 1.1], [40, 0, 0.75]] as const) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(s, s);
      shape(ctx, "M-43 0L-29-50L-9-91L7-87L38 0Z", "#b45142", "#994447");
      shape(ctx, "M-42 0L-9-90L3-43L-23-17Z", "#fb9154");
      shape(ctx, "M-24-59L-9-91L7-87L18-57L4-64L-2-56L-12-69Z", "#ffeec8");
      ctx.restore();
    }
    shape(ctx, "M-43 7V-14C-43-40-6-40-6-14V7Z", "#512f48", "#f7be67", 7);
    for (const dx of [12, 29, 42]) crystal(ctx, dx, 17 - (dx % 12), dx === 29 ? 1.14 : 0.78, "#ff744a");
    pine(ctx, 65, 0, 0.61, true);
  } else if (sky) {
    cloud(ctx, -58, 14, 0.89);
    cloud(ctx, 53, 14, 0.96);
    cloud(ctx, 5, 36, 0.92);
    box(ctx, "#a881dd", -45, -6, 90, 12, 5);
    box(ctx, WHITE, -40, -12, 80, 9);
    for (const dx of [-30, 30]) {
      box(ctx, "#b6ceff", dx - 6, -52, 12, 40);
      box(ctx, WHITE, dx - 6, -52, 8, 40);
      for (const dy of [-54, -16]) box(ctx, GOLD, dx - 9, dy, 18, 6);
    }
    shape(ctx, "M-48-54Q-20-58 0-86Q20-58 48-54L42-48L-42-48Z", "#7975dc", "#664ea6");
    shape(ctx, "M-39-56Q-15-60 0-84L0-56Z", "#beb1fa");
    line(ctx, GOLD, 4, -44, -51, 44, -51);
    glint(ctx, 0, -85, 13, "#fff993");
    glow(ctx, "#fffbce", 0, -32, 33);
    crystal(ctx, 0, -31 + Math.sin(time * 2) * 3, 1.12, "#ae6dff");
  } else if (id === 2) {
    oval(ctx, "#76edfa", 6, 9, 44, 16);
    for (const [dx, dy, r] of [[-42, -9, 24], [-8, -21, 31], [47, 0, 23], [-50, 10, 17]] as const) {
      line(ctx, "#833f70", 7, dx, dy, dx, dy - r);
      for (const side of [-1, 1]) line(ctx, "#833f70", 4, dx, dy - 9, dx + side * 12, dy);
      oval(ctx, "#b652a6", dx, dy - r * 1.6, r, r);
      oval(ctx, "#ff94d9", dx - 4, dy - r * 1.85, r * 0.92, r * 0.81);
      oval(ctx, "#ffdbf4", dx - r * 0.45, dy - r * 2.2, r * 0.37, r * 0.21, -0.54);
    }
    shape(ctx, "M5 4L12-57H28L35 4Q19 14 5 4Z", WHITE, "#754578");
    shape(ctx, "M8-13L10-29H30L32-13Z M1-58L20-80L39-58Z", "#984797", "#754578");
    box(ctx, GOLD, 13, -55, 14, 12);
    glint(ctx, 20, -49, 11 + 4 * Math.sin(time * 2));
  } else if (id === 4) {
    RAINBOW_STOPS.forEach((color, i) => {
      ctx.beginPath();
      ctx.arc(0, -18, 69 - i * 5, Math.PI, TAU);
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = color;
      ctx.stroke();
    });
    for (const [dx, dy, size, color] of [[-31, -15, 1.4, 5], [30, -11, 1.6, 3], [0, -33, 2.8, 4],
      [-18, 0, 1.35, 0], [22, 5, 1.14, 2], [-54, -4, 0.83, 1]] as const) {
      crystal(ctx, dx, dy, size, RAINBOW_STOPS[color]!);
      glint(ctx, dx - 5, dy - 9, 4 + 2.7 * Math.sin(dx + time * 2));
    }
    glint(ctx, 0, -79, 13);
  } else {
    pine(ctx, -51, -9, 1.1);
    pine(ctx, 53, -4, 1.2, true);
    pine(ctx, -69, 2, 0.71, true);
    cottage(ctx, -5, -10, true, time);
    for (let i = 0; i < 7; i++) {
      const a = i * 15 - 46;
      const b = 22 - Math.abs(a) * 0.28;
      oval(ctx, "#52b872", a + 1, b, 9, 4);
      line(ctx, "#47865b", 2.6, a, b, a, b - 10);
      crystal(ctx, a, b - 11, 0.54, RAINBOW_STOPS[i % RAINBOW_STOPS.length]!);
    }
  }
  if (route) {
    crystal(ctx, -32, 16, 0.9, gemColor(route.specialty).fill);
    if (route.complete) {
      line(ctx, INK, 3, 61, 7, 61, -51);
      shape(ctx, "M61-52L87-43L61-33Z", GOLD, INK);
      glint(ctx, 61, -52, 6);
    }
  }
  // Extra lanterns on the shore track development of a port.
  for (let i = 0; i < Math.min(4, level); i++) {
    const dx = 46 - i * 12, dy = 33 - dx * 0.36;
    line(ctx, "#986055", 3, dx, dy, dx, dy - 11);
    oval(ctx, GOLD, dx, dy - 12, 4);
  }
  ctx.restore();
}

function cosmos(ctx: Ctx, time: number): void {
  ctx.fillStyle = gradient(ctx, 0, 540, "#1d204d", "#40316f", "#222356");
  ctx.fillRect(0, 0, 800, 540);
  glow(ctx, "#af51e67f", 291, 54, 283);
  glow(ctx, "#5188f875", 641, 424, 224);
  shape(ctx, "M-20 390Q126 221 300 220T823-103Q636 244 359 261T-20 513Z", "#b075ff21");
  shape(ctx, "M-20 416Q134 241 300 241T823-103Q630 222 358 252T-20 530Z", "#f394ff18");
  for (let i = 0; i < 218; i++) {
    const x = (i * 149 + i * i * 7) % 801;
    const y = (i * 91 + i * i * 3) % 541;
    const pulse = Math.sin(time * 2.4 + i) * 0.5 + 0.5;
    const color = i % 3 ? "#fbfaff" : "#9fb7ff";
    if (i % 11 === 0) glint(ctx, x, y, 3 + pulse * 5, color);
    else oval(ctx, color, x, y, (0.65 + (i % 5) * 0.27) * (0.5 + pulse * 0.5));
  }
  for (const [x, y, s] of [[80, 396, 0.9], [140, 448, 0.45], [168, 369, 0.28], [462, 89, 0.51], [415, 139, 0.23]] as const) {
    ctx.save();
    ctx.translate(x, y + Math.cos(time * 0.56 + s) * 4);
    ctx.rotate(Math.sin(time * 0.23 + x) * 0.4);
    ctx.scale(s, s);
    shape(ctx, "M-34-6L-13-30L11-27L29-8L25 11L-9 22L-29 11Z", "#8172b9");
    shape(ctx, "M-34-6L-13-30L11-27L-11-9L-29 11Z", "#c3ade4");
    shape(ctx, "M-29 11L4 7L29-8L25 11L-9 22Z", "#4a3979");
    oval(ctx, "#5e4b95", 5, -9, 9, 6, -0.45);
    oval(ctx, "#68559e", -12, 0, 5, 3.6, -0.45);
    ctx.restore();
  }
}

function iceRing(ctx: Ctx, front: boolean): void {
  ctx.save();
  ctx.rotate(-0.31);
  for (const [d, color, width] of [[0, "#988dff", 15], [2, "#c7f6ff", 5], [-12, "#d1b6ff", 2], [15, WHITE, 2]] as const) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 119 + d, 32 + d * 0.6, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

function planet(ctx: Ctx, place: Place, time: number, selected: boolean): void {
  const { id, x, y } = place;
  const ember = id === EMBER;
  const ice = id === EMBER + 1;
  const atmosphere = ice ? "#7fceff" : ember ? "#ff8066" : "#61f6ff";
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, atmosphere + "bb", 0, 0, selected ? 143 : 121);
  if (selected) {
    const r = 90 + 3 * Math.sin(time * 2);
    ellipse(ctx, 0, 0, r, r);
    ctx.strokeStyle = "#ffea91";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (ice) iceRing(ctx, false);
  oval(ctx, atmosphere, 0, 0, 80);
  ctx.save();
  ellipse(ctx, 0, 0, 77, 77);
  ctx.clip();
  if (ember) {
    oval(ctx, gradient(ctx, -80, 80, "#ffbb59", "#f34344", "#923453"), 0, 0, 78);
    shape(ctx, "M-88-27L-41-54L-18-46L-7-16L23-14L36 9L95 5V36L54 34L26 63L-5 56L-15 35L-46 46L-87 33Z", "#ae3652");
    shape(ctx, "M-88-17L-49-24L-31-7L-21-13L-2 6L12-2L29 18L70 12L80-3L91 26L35 23L17 43L24 24L9 7L-1 13L-10 8L-23 16L-14 4L-21-6L-34-1L-53-16Z M-58 73L-33 52L-31 38L-15 26L-24 42L-24 56L-37 77Z",
      "#ffda59", "#ff803e", 3);
    for (const [cx, cy, r] of [[-6, -39, 18], [-43, 18, 12], [37, -29, 10], [41, 48, 7], [17, 32, 4]] as const) {
      oval(ctx, "#963750", cx, cy, r, r * 0.62, 0.14);
      oval(ctx, "#ff8a41", cx, cy + 3, r - 2, r * 0.4, 0.14);
      oval(ctx, "#fff093", cx, cy + 3, (r - 2) * (0.6 + 0.15 * Math.cos(time * 2 + r)), r * 0.22, 0.14);
    }
  } else if (ice) {
    oval(ctx, gradient(ctx, -78, 78, "#c9fbff", "#759efd", "#7549b8"), 0, 0, 78);
    shape(ctx, "M-83-3Q0 32 84-39V-20Q9 34-81 15Z M-61 50Q-9 67 68 6V33Q12 70-54 63Z", "#b7ddff");
    shape(ctx, "M-77-28L-42-17L-14-30L2-14L18-37L43-36L65-60L-6-92Z M-48 78L-34 54L2 57L13 32L49 29L65 5L93 45L10 86Z", "#e9f6ff");
    for (let i = 0; i < 7; i++) glint(ctx, i * 15 - 45, Math.sin(i * 3.5) * 47, 5 + 3 * Math.sin(time * 3 + i));
  } else {
    oval(ctx, gradient(ctx, -78, 78, "#74e5fd", "#299cd7", "#324799"), 0, 0, 78);
    shape(ctx, "M-87-28L-54-64L-10-53L-19-35L-40-25L-51-4L-40 13L-14 16L-7 29L-31 68L-40 34L-48 28L-47 15L-61 2L-82-6Z M-5-46L32-65L87-36L51-9L31-11L42 8L21 43L7 33L2 6L-7 3L-3-17L21-31L9-38Z M47 38L60 28L72 43L49 52Z",
      "#8edd73", "#6ce4bf", 3);
    ctx.translate(Math.sin(time * 0.2) * 11, 0);
    shape(ctx, "M-98-38Q-45-21 0-49Q-37-16-98-31 M-55 4Q-14 12 13-1Q-9 20-55 4 M23-5Q43-30 106-39Q53-24 23-5 M-27 59Q23 44 85 7Q36 49-27 59",
      "#faffffcb");
  }
  ctx.restore();
  const shadow = ctx.createRadialGradient(-31, -32, 17, -23, -22, 104);
  shadow.addColorStop(0, "#fff4d752");
  shadow.addColorStop(0.49, "#fff4d700");
  shadow.addColorStop(0.83, "#200a5445");
  shadow.addColorStop(1, "#1b114faf");
  oval(ctx, shadow, 0, 0, 77);
  if (ice) iceRing(ctx, true);
  ctx.restore();
}

// Parameters for the outward journey. Returning vehicles retrace the same curve.
export type Course = [number, number, number, number, number, number];
const COURSES: Course[] = [
  [480, 252, 592, 251, 601, 174],
  [340, 238, 260, 189, 180, 140],
  [329, 288, 199, 301, 184, 369],
  [464, 253, 536, 175, 474, 101],
  [471, 294, 567, 292, 601, 386],
  [336, 320, 291, 118, 207, 123],
  [445, 383, 774, 486, 749, 168],
];

function along([x, y, cx, cy, endX, endY]: Course, t: number) {
  const k = 1 - t;
  return {
    x: k * k * x + 2 * t * k * cx + t * t * endX,
    y: k * k * y + 2 * t * k * cy + t * t * endY,
    angle: Math.atan2(k * (cy - y) + t * (endY - cy), k * (cx - x) + t * (endX - cx)),
  };
}

export function guide(ctx: Ctx, course: Course, unlocked: boolean, selected: boolean): void {
  const [x, y, ...points] = course;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(...points);
  ctx.strokeStyle = "#42296435";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = selected ? "#fff39f" : unlocked ? WHITE : "#ffffff93";
  ctx.lineWidth = selected ? 4.5 : 3;
  ctx.setLineDash(unlocked ? [10, 10] : [2, 11]);
  ctx.stroke();
  ctx.restore();
}

export function pier(ctx: Ctx, x: number, y: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  box(ctx, "#805368", -21, -9, 42, 20);
  for (let j = -18; j <= 18; j += 6) box(ctx, "#ffb275", j - 2.5, -8, 5, 15, 1);
  for (const dx of [-17, 17]) {
    for (const dy of [-7, 7]) {
      line(ctx, "#824864", 5, dx, dy + 1, dx, dy - 6);
      oval(ctx, "#ffe3ab", dx, dy - 6, 3.3, 2.4);
    }
  }
  ctx.restore();
}

export function bridge(ctx: Ctx, course: Course, open: boolean, size = 1): void {
  const [x, y, , , endX, endY] = course;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(endY - y, endX - x));
  ctx.scale(Math.hypot(endY - y, endX - x) / 172, size);
  const span = (a: number, b: number) => {
    for (let i = a + 10; i < b - 4; i += 28) {
      oval(ctx, "#29689c6b", i, 34, 11, 6);
      line(ctx, "#805068", 9, i, 0, i, 32);
      line(ctx, "#d57b54", 3, i - 2, 6, i - 2, 31);
      if (i + 28 < b) {
        line(ctx, "#854a47", 4, i, 30, i + 28, 5);
        line(ctx, "#ae5646", 4, i, 5, i + 28, 30);
      }
    }
    box(ctx, "#70405b", a, -5, b - a, 17);
    box(ctx, "#c5784e", a, -7, b - a, 14);
    for (let i = a + 2; i < b; i += 8) line(ctx, "#f5ac69", 4, i, -6, i, 6);
    line(ctx, INK, 3, a, -4, b, -4);
    line(ctx, INK, 3, a, 4, b, 4);
    line(ctx, "#ded4e6", 1.5, a, 3, b, 3);
  };
  if (open) span(0, 172);
  else {
    span(0, 57);
    span(141, 172);
  }
  ctx.restore();
}

function load(ctx: Ctx, route: ChartRoute, id: number, x: number, y: number): void {
  if (!route.cargo) return;
  if (route.gem != null && route.gem >= 0) {
    const gem = gemColor(route.gem);
    crystal(ctx, x, y - 8, 0.64, gem.fill);
    if (route.cargo >= 4 && id < 2) crystal(ctx, x - 5, y - 4, 0.38, gem.fill);
  } else if (!route.returning && route.progress != null) {
    box(ctx, "#8c4e42", x - 8, y - 14, 16, 14);
    box(ctx, "#ffc06e", x - 6, y - 12, 12, 10);
    line(ctx, "#ba6f3e", 2, x - 5, y - 11, x + 5, y - 3);
    line(ctx, "#ba6f3e", 2, x + 5, y - 11, x - 5, y - 3);
  } else if (id === 0) {
    for (const [dx, dy] of [[-4, -4], [4, -4], [0, -10]] as const) {
      oval(ctx, "#914938", x + dx, y + dy, 4.8);
      oval(ctx, "#ffe888", x + dx, y + dy, 3);
    }
  } else if (id === 1) {
    shapeOre(ctx, x, y);
  } else {
    crystal(ctx, x, y - 8, 0.59, id === 2 ? "#b943f5" : id === EMBER ? "#ff713c" : "#49c6ff");
  }
}

function shapeOre(ctx: Ctx, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  shape(ctx, "M-9 0L-5-12L-1-7L5-14L10 0Z", "#e96c2b", "#ffd176", 1.8);
  ctx.restore();
}

function smoke(ctx: Ctx, x: number, y: number, time: number): void {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.79 + i * 0.25) % 1;
    ctx.globalAlpha = 0.92 * (1 - p);
    oval(ctx, WHITE, x - p * 33, y - Math.sqrt(p) * 25, 3 + p * 6);
  }
  ctx.restore();
}

type Rider = (x: number, y: number, scale: number) => void;

function boat(ctx: Ctx, route: ChartRoute, time: number, rider?: Rider): void {
  ctx.translate(0, 1.5 * Math.sin(time * 3));
  oval(ctx, "#106da777", -2, 7, 33, 7);
  box(ctx, INK, -22, -30, 10, 20);
  box(ctx, "#ea535f", -23, -28, 12, 5);
  if (route.progress != null) smoke(ctx, -17, -32, time);
  box(ctx, INK, -18, -24, 22, 24);
  box(ctx, "#fff7d8", -16, -22, 18, 20);
  box(ctx, "#ee5551", -20, -26, 26, 5);
  for (let i = 0; i < 2; i++) box(ctx, "#368bb9", -14 + 8 * i, -19, 6, 8);
  if (rider) rider(12, -13, .79);
  else {
    line(ctx, INK, 2.5, 18, -8, 18, -32);
    shape(ctx, "M18-32L3-27L18-23Z", GOLD, "#ac5758", 1.2);
  }
  load(ctx, route, 0, 14, -5);
  shape(ctx, "M-31-7L14-7L32-11L26 4Q24 9 16 9H-22Z", "#e44b59", INK, 2.4);
  line(ctx, WHITE, 3, -27, -3, 27, -5);
  oval(ctx, "#fff4cc", -11, 0, 6.5);
  oval(ctx, "#e44958", -11, 0, 3);
  for (let i = 0; i < 3; i++) oval(ctx, "#643d67", 1 + i * 8, 1, 2);
  line(ctx, "#cbfffd", 3, -31 + Math.cos(time * 2) * 3, 9, 27, 9);
}

function train(ctx: Ctx, route: ChartRoute, time: number, rider?: Rider): void {
  const moving = route.progress != null;
  line(ctx, INK, 4, -38, -4, 28, -4);
  box(ctx, INK, 5, -36, 22, 28);
  box(ctx, "#42d2b4", 7, -34, 18, 24);
  box(ctx, "#ffe491", 9, -31, 13, 10);
  box(ctx, INK, 2, -39, 28, 6);
  box(ctx, INK, 33, -32, 8, 19);
  box(ctx, INK, 31, -34, 12, 5);
  if (moving) smoke(ctx, 37, -35, time);
  box(ctx, INK, 23, -24, 24, 20, 7);
  box(ctx, "#dc4761", 24, -22, 21, 13, 5);
  box(ctx, "#ffc653", 30, -22, 4, 14);
  oval(ctx, "#fff5a6", 45, -18, 4);
  box(ctx, "#932d57", 1, -10, 47, 6);
  rider?.(-16, -19, .93);
  for (const x of [-37, -12]) {
    box(ctx, INK, x - 11, -17, 22, 13);
    box(ctx, "#dd7747", x - 9, -15, 18, 8);
    if (x > -20 || route.cargo > 1) load(ctx, route, 1, x, -15);
    box(ctx, "#ffb462", x - 11, -18, 22, 4);
  }
  for (const x of [-43, -30, -18, -6, 12, 26, 40]) {
    oval(ctx, INK, x, -4, 5.5);
    oval(ctx, "#fbb650", x, -4, 3.4);
    oval(ctx, WHITE, x + 2 * Math.cos(moving ? time * 10 : 0), -4 + 2 * Math.sin(moving ? time * 10 : 0), 1.3);
  }
}

function plane(ctx: Ctx, route: ChartRoute, time: number, rider?: Rider): void {
  const moving = route.progress != null;
  shape(ctx, "M-12-5L-24-31Q-23-36-14-34L13-6Z", "#f89a47", INK);
  rider?.(1, -13, .81);
  shape(ctx, "M-30-6L-39-21L-29-22L-16-8Q11-15 24-9Q44-1 23 10Q-2 12-32 4Z", "#fff5e1", INK, 2.6);
  shape(ctx, "M-31-5L-38-20L-30-20L-17-5Z M9-9Q22-12 30-3L14-2Z", "#fa5f58");
  shape(ctx, "M14-7L22-6L25-1L14-1Z", "#357bb4");
  line(ctx, "#f4b53f", 4, -25, 2, 28, 4);
  shape(ctx, "M-4 3L-19 29Q-17 34-7 32L17 4Z", "#ffc244", INK, 2.3);
  line(ctx, "#ec5d51", 5, -12, 24, -4, 26);
  load(ctx, route, 2, -6, 3);
  oval(ctx, INK, 32, 0, 3, moving ? 16 * Math.cos(time * 18) + 17 : 14, 0.19);
  oval(ctx, GOLD, 33, 0, 4);
}

function hotAirBalloon(ctx: Ctx, route: ChartRoute, time: number, rider?: Rider): void {
  ctx.translate(0, 2 * Math.sin(time * 2));
  ctx.rotate(Math.sin(time * 1.5) * .085);
  // Ropes stay attached to the swaying wicker basket and silk envelope.
  const sling = rider ? 24 : 0;
  for (const side of [-1, 1]) line(ctx, INK, 2.2, side * 17, -12, side * 9, 8 + sling);
  const skin = "M-10-7C-27-19-34-40-16-54C-6-62 9-62 19-52Q39-34 10-7Z";
  shape(ctx, skin, gradient(ctx, -55, -9, "#ff9a62", "#f45068", "#ac3075"), INK, 2.4);
  shape(ctx, "M-7-7C-24-34-14-59 1-59Q27-51 8-7Z", "#ffe692");
  shape(ctx, "M-3-7Q-12-41 1-59Q13-39 4-7Z", "#ff7259");
  oval(ctx, "#fff9e7b5", -13, -46, 8, 3, -.9);
  box(ctx, INK, -11, -9, 22, 6);
  shape(ctx, "M-4 6Q-6 1 0-5Q6 2 4 6Z", GOLD);
  ctx.translate(0, sling);
  rider?.(0, 2, .96);
  load(ctx, route, 3, 1, 10);
  shape(ctx, "M-11 7H11L8 21H-8Z", "#cf7549", INK, 2);
  box(ctx, "#ffc571", -12, 7, 24, 4);
  for (const i of [-5, 1, 7]) line(ctx, "#94465a", 2, i, 13, i - 2, 18);
}

// The passenger sits behind the actual bow, wagon, cockpit or basket.
// This view has no freight, and never advances the shipping simulation.
export function passengerCraft(ctx: Ctx, index: number, time: number, rider: Rider): void {
  const moving: ChartRoute = { unlocked: true, progress: 0, returning: false, cargo: 0,
    level: 1, specialty: PORTS[index]!.specialty, complete: false };
  const draw = [boat, train, plane, hotAirBalloon][index];
  ctx.save();
  draw?.(ctx, moving, time, rider);
  ctx.restore();
}

function bunnySuit(ctx: Ctx, route: ChartRoute, t: number): void {
  const hop = Math.abs(Math.sin(5 * Math.PI * t));
  oval(ctx, "#69346967", 1, 7, 20 - hop * 6, 4);
  ctx.translate(0, -16 * hop);
  ctx.rotate(.17 * hop);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(8 * side, -29);
    ctx.rotate(side * .16 - .4 * hop);
    oval(ctx, INK, 0, -9, 7.5, 17);
    oval(ctx, WHITE, 0, -9, 5.7, 15);
    oval(ctx, "#ff98b9", 0, -9, 3, 11);
    ctx.restore();
    oval(ctx, INK, side * 7, 3, 9, 5.5);
    oval(ctx, WHITE, side * 7, 3, 7, 4);
  }
  oval(ctx, INK, -14, -7, 7);
  oval(ctx, WHITE, -14, -7, 5);
  oval(ctx, INK, 0, -8, 14, 13);
  oval(ctx, "#ffc2d9", 0, -8, 12, 11);
  oval(ctx, INK, 0, -23, 19, 16);
  oval(ctx, WHITE, 0, -23, 17, 14);
  oval(ctx, "#ffccb3", 2, -21, 14, 10);
  for (const x of [-4, 9]) {
    oval(ctx, INK, x, -22, 2.4, 3.5);
    oval(ctx, WHITE, x + .65, -23, 1);
    oval(ctx, "#ff899b", x + (x > 0 ? 3 : -3), -18, 2.3, 1.4);
  }
  glint(ctx, -13, -31, 5, GOLD);
  load(ctx, route, 4, 10, 2);
}

function rocket(ctx: Ctx, route: ChartRoute, id: number, time: number): void {
  const accent = id === EMBER ? "#ff5b58" : "#8d6af8";
  if (route.progress != null) {
    ctx.save();
    ctx.scale(0.95 + Math.sin(time * 30) * 0.08, 1);
    glow(ctx, "#ffaa4fbc", -36, 0, 33);
    shape(ctx, "M-21-7Q-32-10-55 0Q-31 10-21 7Z", "#ff9035");
    shape(ctx, "M-21-5L-46 0L-21 5Z", "#fff4a6");
    ctx.restore();
  }
  shape(ctx, "M-20-5L-29-22Q-15-25-2-8V8Q-15 25-29 22L-20 5Z", accent, "#e5b6ff");
  box(ctx, "#afa0d3", -25, -7, 14, 14);
  shape(ctx, "M-19-11Q16-17 33 0Q16 17-19 11Z", gradient(ctx, -11, 11, WHITE, "#ede6ff", "#ad9cda"), INK);
  shape(ctx, "M17-9Q25-8 33 0Q25 8 17 9Z", accent);
  oval(ctx, INK, 7, 0, 7);
  oval(ctx, "#46cdee", 7, 0, 4.5);
  oval(ctx, WHITE, 8, -2, 1.8);
  load(ctx, route, id, -9, 7);
}

export function vehicle(ctx: Ctx, id: number, route: ChartRoute, time: number, course = COURSES[id]!, size = 1): void {
  const kind = PORTS[id]!.vehicle;
  const moving = route.progress != null;
  const progress = route.progress ?? 0;
  const reversed = moving && route.returning;
  const t = reversed ? 1 - progress : progress;
  const { x, y, angle } = along(course, t);
  const direction = reversed ? -1 : 1;
  ctx.save();
  if (moving && kind !== "Train") {
    for (let j = 1; j <= 9; j++) {
      const lag = j * (kind === "Boat" ? 0.025 : 0.021);
      if (lag > progress) break;
      const p = along(course, t - direction * lag);
      ctx.globalAlpha = (10 - j) / 13;
      if (kind === "Boat") {
        for (const side of [-1, 1]) {
          const spread = size * side * (8 + j * 1.5);
          oval(ctx, WHITE, p.x - Math.sin(p.angle) * spread, p.y + Math.cos(p.angle) * spread, 4.5 * size, 2.5 * size);
        }
      } else {
        if (id === 4) glint(ctx, p.x, p.y, (5 + j * .6) * size, RAINBOW_STOPS[j % RAINBOW_STOPS.length]!);
        else oval(ctx, kind === "Plane" ? WHITE : GOLD, p.x, p.y, size * (1 + j * 0.35));
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.translate(x, y);
  ctx.scale(size, size);
  const facing = Math.cos(angle) >= 0 ? 1 : -1;
  if (kind === "Boat") {
    ctx.scale(facing * direction, 1);
    boat(ctx, route, time);
  } else if (kind === "Train") {
    ctx.rotate(angle + (facing < 0 ? Math.PI : 0));
    ctx.scale(0.86 * facing * direction, 0.86);
    train(ctx, route, time);
  } else if (kind === "Plane") {
    const height = moving ? Math.sin(Math.PI * t) : 0;
    oval(ctx, "#183d8754", 3, 12 + height * 40, 27, 7);
    ctx.rotate(angle + (reversed ? Math.PI : 0));
    plane(ctx, route, time);
  } else if (id === 3) {
    hotAirBalloon(ctx, route, time);
  } else if (id === 4) {
    ctx.scale(facing * direction, 1);
    bunnySuit(ctx, route, t);
  } else {
    ctx.rotate(angle + (reversed ? Math.PI : 0));
    rocket(ctx, route, id, time);
  }
  ctx.restore();
}

function plaque(ctx: Ctx, place: Place, selected: boolean, locked: boolean): void {
  const width = plaqueWidth(place.id);
  ctx.save();
  ctx.translate(place.x, place.labelY);
  box(ctx, "#2b225540", -width / 2, -17, width, 46, 24);
  box(ctx, selected ? "#714280" : "#443566", -width / 2, -22, width, 46, 24);
  box(ctx, selected ? "#ffdf72" : "#fffdf2", 3 - width / 2, -19, width - 6, 38, 22);
  ctx.fillStyle = INK;
  ctx.font = "850 22px ui-rounded, 'Nunito', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(place.id === HOME ? "Garden Isle" : PORTS[place.id]!.name, locked ? 12 : 0, 0, width - (locked ? 53 : 21));
  if (locked) {
    const x = 24 - width / 2;
    box(ctx, INK, x - 7, -11, 14, 15, 7);
    box(ctx, selected ? "#ffdf72" : "#fffdf2", x - 4, -8, 8, 10, 5);
    box(ctx, INK, x - 10, -3, 20, 14, 4);
    oval(ctx, GOLD, x, 3, 2.5);
  }
  if (selected) {
    glint(ctx, width / 2 - 5, -13, 12, INK);
    glint(ctx, width / 2 - 5, -13, 8);
  }
  ctx.restore();
}

export function drawChart(ctx: CanvasRenderingContext2D, routes: readonly ChartRoute[], selected: number, time: number): void {
  const space = selected >= EMBER && selected < HOME;
  const places = space ? SPACE : SEA;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (space) cosmos(ctx, time);
  else sea(ctx, time);
  for (const { id } of places) {
    if (id !== HOME) guide(ctx, COURSES[id]!, !!routes[id]?.unlocked, selected === id);
  }
  for (const place of places) {
    if (space) planet(ctx, place, time, selected === place.id);
    else drawIslet(ctx, place.id, place.x, place.y, place.id === HOME ? 0.94 : 0.84,
      time, routes[place.id], selected === place.id);
  }
  if (!space) {
    const [x, y, , , endX, endY] = COURSES[0]!;
    pier(ctx, x, y, -0.05);
    pier(ctx, endX + 4, endY, -0.42);
    bridge(ctx, COURSES[1]!, !!routes[1]?.unlocked, 0.8);
  }
  for (const { id } of places) {
    const route = routes[id];
    if (id !== HOME && route?.unlocked) vehicle(ctx, id, route, time, COURSES[id], space ? 1 : 0.75);
  }
  for (const place of places) plaque(ctx, place, place.id === selected, place.id !== HOME && !routes[place.id]?.unlocked);
  ctx.restore();
}
