import { EMBER, PORTS } from "./atlas";
import { findCreatureKind } from "./creatures";
import { drawCreature, drawGem, ellipse, star } from "./draw";
import { shade } from "./palette";

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

// The canvas and its pointer events share a single 800 × 540 coordinate system.
// Inverse isometric projection keeps the corner triangles of each lot clickable.
const X = 400, Y = 268, DX = 87, DY = 47;

export function portHit(x: number, y: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const u = (x - X) / DX, v = (y - Y) / DY;
  const column = Math.floor(1.5 + (v + u) / 2);
  const row = Math.floor(1.5 + (v - u) / 2);
  return column >= 0 && row >= 0 && column < 3 && row < 3 ? row * 3 + column : null;
}

const BIOMES = [
  { sky: "#64c8ff", horizon: "#fff5bd", sea: "#32bbd6", turf: "#99d863", plot: "#daefa1", cliff: "#bb7961", accent: "#338760", friend: "fawn" },
  { sky: "#f39891", horizon: "#ffe7b0", sea: "#579ebd", turf: "#de974d", plot: "#ffda89", cliff: "#9b4f48", accent: "#bf543b", friend: "smelter" },
  { sky: "#9e8be1", horizon: "#ffdcc6", sea: "#9e9ae6", turf: "#98d8c8", plot: "#dcfaed", cliff: "#9380c7", accent: "#346cb0", friend: "duckling" },
  { sky: "#b899f2", horizon: "#ffd5e1", sea: "#7599ce", turf: "#ceb3fc", plot: "#ffe6f9", cliff: "#804780", accent: "#9e64b6", friend: "otter" },
  { sky: "#68c3d9", horizon: "#fff9ea", sea: "#4d96c3", turf: "#96e2e6", plot: "#e0fffa", cliff: "#5576ae", accent: "#6d82c2", friend: "crystal" },
  { sky: "#241748", horizon: "#f56869", sea: "#ff793d", turf: "#915878", plot: "#dc8b87", cliff: "#512c5f", accent: "#632c67", friend: "dragonling" },
  { sky: "#243569", horizon: "#5cd5e4", sea: "#667bce", turf: "#76bdda", plot: "#e2faff", cliff: "#5567b1", accent: "#695893", friend: "unicorn" },
] as const;
const ink = "#523858";
const sun = "#ffe495";

// All path data is constant. Reuse the tiny vector stamps between frames.
const paths = new Map<string, Path2D>();
function path(c: Ctx, data: string, fill: Paint | null, outline?: string, width = 2) {
  let shape = paths.get(data);
  if (!shape) {
    shape = new Path2D(data);
    paths.set(data, shape);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(shape);
  }
  if (outline) {
    c.lineWidth = width;
    c.strokeStyle = outline;
    c.stroke(shape);
  }
}

function oval(c: Ctx, x: number, y: number, w: number, h: number, color: Paint, angle = 0) {
  ellipse(c, x, y, w, h, angle);
  c.fillStyle = color;
  c.fill();
}

function wash(c: Ctx, y: number, h: number, top: string, base: string) {
  const gradient = c.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, base);
  return gradient;
}

function at(c: Ctx, x: number, y: number, size: number, paint: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  paint();
  c.restore();
}

function sky(c: Ctx, index: number, time: number) {
  const b = BIOMES[index]!;
  const orbit = index >= EMBER, clouds = index === 2;
  c.fillStyle = wash(c, 0, 142, b.sky, b.horizon);
  c.fillRect(0, 0, 800, 540);
  const cx = index === 1 ? 146 : 656;
  oval(c, cx, 59, 54, 54, "#fffcd439");
  oval(c, cx, 59, 42, 42, "#fffadc5a");
  oval(c, cx, 59, 34, 34, orbit ? wash(c, 24, 70, "#fff9ca", "#f59aad") : "#fffde2");
  if (orbit) {
    oval(c, cx, 59, 68, 9, "#fff3cfa1", -0.31);
    for (let i = 0; i < 45; i++) {
      star(c, i * 127 % 800, i * 43 % 115, 2 + 1.5 * Math.sin(time * 2 + i), 4, 0.3);
      c.fillStyle = "#fffad0";
      c.fill();
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = i * 61 - 42, y = i * 29 % 41;
    at(c, x, 123, 0.48 + y / 85, () => {
      if (clouds) {
        oval(c, 0, 4, 66, 56, "#fff7fe83");
        oval(c, 38, 6, 56, 29, "#fff7fe99");
      } else {
        path(c, "M-94 0L-22 -50L-15 -49L14 -86L69 -21L92 0Z", b.accent + "70");
        path(c, "M-6 -61L14 -86L34 -62L19 -68L16 -62L9 -69Z", orbit && index === EMBER ? sun : "#fffee5af");
      }
    });
  }
  if (!orbit) for (let i = 0; i < 9; i++) {
    const x = (64 + i * 261 + time * (5 + i % 4)) % 980 - 90;
    at(c, x, 15 + i * 43 % 57, 0.45 + i % 3 * 0.2, () => {
      path(c, "M-82 4Q-73 -6 -36 -6Q-33 -26 -10 -22Q12 -35 24 -9Q40 -13 48 -3L79 4Z", "#fffdf8a6");
    });
  }
  c.fillStyle = wash(c, 122, 418, shade(b.horizon, 0.2), b.sea);
  c.fillRect(0, 122, 800, 418);
  if (index === EMBER) {
    c.fillStyle = wash(c, 156, 360, "#ff642b", "#b62750");
    c.fillRect(0, 124, 800, 416);
  }
  for (let i = 0; i < 78; i++) {
    const x = (i * 149) % 853 + 6 * Math.sin(time + i), y = 129 + (i * 59) % 417;
    if (clouds) {
      oval(c, x, y, 50, 24, "#fff6f95c");
      oval(c, x + 40, y + 10, 38, 18, "#fff6f95c");
    } else {
      const w = 12 + 6 * Math.sin(time * 1.9 + i);
      oval(c, x, y, w, 1.7, index === EMBER ? "#ffcd4da6" : "#ffffff78");
      oval(c, x + w, y - 6, w / 2, 1, "#ffffff7a");
    }
    if (i % 4 === 1) {
      star(c, x - 15, y - 10, 4 + Math.sin(time * 3 + i) * 3, 4, 0.26);
      c.fillStyle = "#fffcb7";
      c.fill();
    }
  }
}

const coast = "M57 267L86 198L172 144L246 117L335 87Q400 58 462 80L585 118L675 166L739 214L748 271L701 321L626 350L575 393L481 427L422 454L361 454L255 416L169 367L108 350Z";

function pine(c: Ctx, snow: boolean) {
  oval(c, 0, 0, 21, 8, "#43316440");
  path(c, "M-4 -4L-5 -35L5 -35L5 0L-4 1Z", "#96556a", ink, 1);
  for (let i = 0; i < 3; i++) at(c, 0, -11 - 17 * i, 1 - i * 0.15, () => {
    path(c, "M-25 -7L-14 -20L0 -48L16 -18L25 -7Q0 5 -25 -7Z",
      wash(c, -41, 40, snow ? "#b6ffe0" : "#9ae06c", snow ? "#429abb" : "#18745a"), "#275979", 1.5);
    path(c, "M-16 -17L0 -48L9 -29L0 -34L-4 -25L-7 -27Z", snow ? "white" : "#d6fd988f");
  });
}

function rock(c: Ctx, index: number) {
  const b = BIOMES[index]!;
  oval(c, 0, 0, 32, 10, "#44357742");
  path(c, "M-37 -6L-16 -57L-3 -76L12 -72L37 -7L8 1Z", shade(b.cliff, 0.16), b.cliff);
  path(c, "M-3 -76L12 -72L37 -7L8 1Z", b.cliff);
  path(c, "M-26 -30L-6 -69L-10 -48Z", "#ffffff60");
  path(c, "M-10 -8L-17 -29L-7 -43L5 -31L7 -8L21 -37L29 -36L22 -9L5 -3Z",
    index === EMBER ? "#ff8858" : index === 1 ? "#ffbd62" : "#bcfffa", "#fff4ae", 1.4);
}

function landscape(c: Ctx, index: number, time: number) {
  const b = BIOMES[index]!;
  // Repeated outlines form breakers at the foot of a stepped cliff.
  at(c, 0, 40 + 3 * Math.sin(time * 2), 1, () => {
    path(c, coast, "#36407444", "#fff8b658", 37);
    path(c, coast, b.cliff, index === EMBER ? "#ffce53" : "#ffffffad", 9);
  });
  at(c, 0, 23, 1, () => path(c, coast, shade(b.cliff, 0.2), b.cliff, 6));
  at(c, 0, 10, 1, () => path(c, coast, shade(b.turf, -0.28), b.cliff));
  path(c, coast, wash(c, 96, 354, shade(b.turf, 0.3), b.turf), shade(b.turf, 0.6), 4);
  for (let i = 0; i < 56; i++) {
    const a = (i + 0.5) * Math.PI / 28;
    const r = 0.87 + (i * 11 % 5) * 0.025;
    const x = X + Math.cos(a) * 320 * r, y = Y + Math.sin(a) * 167 * r;
    oval(c, x, y, 6, 3, b.accent + "59");
    oval(c, x - 8, y - 3, 3, 2, "#fff7c5a6");
  }
  for (const [x, y, size] of [[250,146,.67],[526,132,.92],[181,166,1.14],[578,163,.8],[657,201,1.15],[130,199,.8],[166,216,.62],[701,238,.67],[97,263,.6],[676,287,.46]] as const) {
    at(c, x, y, size, () => {
      if (index === 2) {
        oval(c, 2, -1, 22, 9, "#337ba341");
        path(c, "M-14 0V-48H14V0Z", "#fff4dd", "#a48abb");
        path(c, "M-23 -45L0 -75L23 -45L0 -37Z", "#526dd0", sun, 3);
        path(c, "M-4 -16V-29Q0 -36 4 -29V-16Z", "#956ec5");
        oval(c, 0, -73, 5, 6, sun);
      } else if (index === 3) {
        oval(c, 0, -1, 31, 9, "#624aa65a");
        path(c, "M-7 -56H6L5 -17L24 -1L10 -3L3 -9L2 2H-4L-5 -11L-20 -1L-12 -12L-26 -8L-6 -23Z", "#934761", ink);
        for (const [dx, dy, r] of [[-17, -39, 17], [17, -44, 16], [0, -56, 24]] as const) {
          oval(c, dx, dy, r, r, "#be59af");
          oval(c, dx - 2, dy - r * 0.27, r * .91, r * .75, "#ff96da");
          oval(c, dx - 6, dy - r * 0.65, 6, 3, "#ffdeea");
        }
      } else if (index === 4) {
        rock(c, index);
        drawGem(c, Math.floor(x) % 7, 0, -61 + 3 * Math.sin(x + time * 2), 13, time);
      } else if (index === 0 || index === EMBER + 1) pine(c, index === EMBER + 1);
      else rock(c, index);
    });
  }
  // A local guide walks the rim facing the direction of travel.
  const walk = time * 0.45, step = time * 2.1;
  const x = 519 + Math.sin(walk) * 77;
  drawCreature(c, findCreatureKind(b.friend), x, 416 - (x - 442) * 0.48, 18, time,
    { facing: Math.cos(walk) > 0 ? 1 : -1, happy: true, hop: Math.abs(Math.cos(walk)) * 0.14 * Math.abs(Math.sin(step)) });
}

function landing(c: Ctx, index: number, time: number) {
  at(c, 190, 372, 1, () => {
    if (index < EMBER) {
      // The long axis of the dock, rail bridge and runway points southwest.
      c.transform(1, 0.52, -1, 0.61, 0, 0);
      if (index === 2) {
        path(c, "M-39 -51H39V250H-39Z", "#746f96", "#f2e6ea", 5);
        for (let i = 0; i < 6; i++) {
          c.fillStyle = "#fff6bc";
          c.fillRect(-3, i * 49 - 22, 6, 22);
        }
        for (let i = 0; i < 8; i++) {
          oval(c, -40, i * 32 - 33, 4, 4, i % 2 ? "white" : "#ff4e50");
          oval(c, 40, i * 32 - 33, 4, 4, i % 2 ? "white" : "#ff4e50");
        }
      } else {
        const boat = PORTS[index]!.vehicle === "Boat";
        const n = boat ? 8 : 18;
        c.fillStyle = "#844e4a";
        c.fillRect(-27, -29, 55, n * 16);
        for (let i = 0; i < n; i++) {
          c.fillStyle = i % 2 ? "#db9053" : "#f7b668";
          c.fillRect(-30, i * 16 - 29, 60, boat ? 14 : 11);
        }
        if (!boat) {
          path(c, "M-17 -30V250M17 -30V250", null, ink, 7);
          path(c, "M-17 -30V250M17 -30V250", null, "#e0dcfb", 3);
        } else {
          for (const x of [-28, 28]) for (const y of [-20, 32, 87]) {
            c.fillStyle = "#764443";
            c.fillRect(x - 4, y - 7, 9, 15);
            oval(c, x, y - 5, 6, 6, "#ffe1a6");
          }
        }
      }
    } else {
      oval(c, 0, 7, 65, 31, ink);
      oval(c, 0, 0, 65, 31, "#978fbe");
      oval(c, 0, 0, 55, 25, "#e8f4ff");
      oval(c, 0, 0, 49, 22, "#575883");
      star(c, 0, 1, 18, 5);
      c.fillStyle = sun;
      c.fill();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        oval(c, Math.cos(a) * 59, Math.sin(a) * 28, 4, 2.5, Math.sin(time * 4 - a) > 0 ? sun : "#6fdfec");
      }
    }
  });
  // Beacon and wind pennant.
  at(c, 111, 318, 1, () => {
    oval(c, 0, 0, 20, 10, "#4b345344");
    path(c, "M-14 0L-9 -37H9L14 0Q0 5 -14 0Z", "#fff9de", ink);
    path(c, "M-12 -10L-11 -22H11L12 -10Z", "#ec6464");
    path(c, "M-11 -36V-51H11V-36ZM-16 -51L0 -65L16 -51Z", sun, ink);
    path(c, "M0 -64V-89", null, ink, 3);
    c.rotate(0.03 * Math.sin(time * 3));
    path(c, "M0 -89L27 -83L0 -76Z", "#fb6078", "#fff9de", 1.5);
  });
}

function cabin(c: Ctx, roof: string, door: string) {
  path(c, "M-35 2V-26L-15 -50L4 -32L35 -38V6L3 22Z", "#ffe5aa", ink);
  path(c, "M3 -20L35 -36V6L3 22Z", "#c58058", ink);
  path(c, "M-22 7V-13L-6 -6V15Z", door, ink);
  path(c, "M11 5V-8L26 -15V-2Z", "#ffefab", ink);
  path(c, "M18 -11V1M10 -1L27 -9", null, "#a46458");
  path(c, "M-41 -26L-18 -57L18 -72L42 -34L4 -15L-18 -49L-36 -21Z", roof, ink);
  path(c, "M-18 -57L5 -21L40 -38M-36 -28L-18 -54", null, "#fff6c0", 3);
  path(c, "M-8 -60L12 -30M3 -64L22 -35M12 -68L30 -39", null, "#41235050", 3);
  oval(c, -17, -26, 5, 6, ink);
  oval(c, -17, -26, 3.5, 4.3, "#78dcea");
}

function crate(c: Ctx, x: number, y: number) {
  at(c, x, y, 1, () => {
    path(c, "M-10 -4V-16L0 -21L11 -16V-4L0 1Z", "#e59e4f", ink, 1.5);
    path(c, "M-10 -16L0 -21L11 -16L0 -11Z", "#ffdb83", ink, 1.3);
    path(c, "M0 0V-11M1 -9L10 -5M10 -14L1 -1", null, "#985655", 1.7);
  });
}

function producer(c: Ctx, index: number, t: number, color: number) {
  if (index === 0 || index === 3) {
    cabin(c, index === 3 ? "#a14686" : "#359e82", "#8e5750");
    drawGem(c, color, -17, -27, 8, t);
    at(c, -27, 0, .95, () => {
      c.scale(.84, 1);
      c.rotate(t * 1.4);
      oval(c, 0, 0, 16, 16, ink);
      oval(c, 0, 0, 13, 13, "#ffbd52");
      oval(c, 0, 0, 9, 9, "#83534a");
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 4);
        path(c, "M0 -11V11", null, "#ffda86", 3);
      }
      oval(c, 0, 0, 5, 5, ink);
    });
    for (const [x, y] of [[9, 22], [18, 26], [14, 16]] as const) {
      c.save();
      c.translate(x, y);
      path(c, "M-3 -4L19 -15Q28 -17 26 -7L2 5Z", "#b26943", ink, 1.4);
      oval(c, 0, 0, 5, 6, "#ffda93");
      oval(c, 0, 0, 2, 2.6, "#ae6549");
      c.restore();
    }
  } else if (index === 1 || index === 4) {
    rock(c, index);
    drawGem(c, color, 0, -61, index === 4 ? 14 : 10, t);
    path(c, "M-35 4L-23 -27L0 -40L29 -11L38 4L8 20Z", "#8d6472", ink);
    path(c, "M-26 6V-13Q-22 -36 -1 -17L5 -11V17Z", "#382d51", "#ec9755", 5);
    path(c, "M-22 9L-42 18M2 20L-18 29", null, ink, 3);
    at(c, -15 + Math.sin(t * 1.5) * 7, 15 - Math.sin(t * 1.5) * 3, 1, () => {
      for (let i = 0; i < 3; i++) oval(c, i * 8 - 10, -17 + i % 2 * 2, 7, 7, "#ffd057");
      path(c, "M-16 -19L14 -12L10 0L-13 -6Z", "#b6bbdb", ink);
      oval(c, -10, -4, 4, 4, ink);
      oval(c, 7, 0, 4, 4, ink);
    });
  } else if (index === 2) {
    path(c, "M-33 4L0 -10L32 4L0 20Z", "#9dadde", "#544885");
    path(c, "M-23 2V-45H23V2Q0 18 -23 2Z", "#fff5cc", ink);
    path(c, "M-17 3V-37M16 4V-36", null, "#df9c64", 4);
    path(c, "M-34 -39Q-13 -44 0 -76Q12 -46 34 -39Q0 -22 -34 -39Z", "#458bda", ink);
    drawGem(c, color, 0, -73, 10, t);
    at(c, 0, -9 + 2 * Math.sin(t * 2), 1, () => {
      path(c, "M-14 -16H14V11H-14Z", "#4485cc", ink);
      path(c, "M-16 -16H16M-16 11H16", null, sun, 5);
      path(c, "M-7 3V-4L0 -10L7 -4V4H-7Z", null, "#eefff8", 1.6);
    });
  } else {
    oval(c, 0, -1, 37, 19, "#5d487e");
    oval(c, 0, -6, 37, 19, "#ddc5ef");
    oval(c, 0, -6, 31, 15, "#71518e");
    for (const [x, y, scale] of [[0, -53, 1], [-20, -24, .65], [20, -24, .65]] as const) {
      const sway = Math.sin(t * 1.7 + x) * 3;
      c.beginPath();
      c.moveTo(x * .55, -6);
      c.quadraticCurveTo(x * .4, -22, x + sway, y);
      c.strokeStyle = "#378b85";
      c.lineWidth = 6;
      c.stroke();
      at(c, x + sway, y, scale, () => {
        for (let i = 0; i < 8; i++) {
          c.rotate(Math.PI / 4);
          oval(c, 0, -13, 8, 13, index === EMBER ? "#ffca5b" : "#b5f8fe");
          oval(c, 0, -13, 5, 11, "#fffbef");
        }
        drawGem(c, color, 0, 0, 14, t);
      });
    }
  }
}

function building(c: Ctx, index: number, kind: string, t: number, color: number) {
  oval(c, 4, 4, 46, 19, "#31162d40");
  if (kind === "works") producer(c, index, t, color);
  if (kind === "windmill") {
    path(c, "M-23 8L-14 -43L14 -43L23 8Q0 25 -23 8Z", "#ffefd9", ink);
    path(c, "M-21 -40L0 -64L22 -40Q0 -30 -21 -40Z", "#fa7261", ink);
    path(c, "M-7 13V1Q0 -9 7 1V13Z", "#705a81", ink);
    at(c, 0, -34, 1, () => {
      c.rotate(t * 1.5);
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        path(c, "M0 0V-43L-14 -41L-8 -12L0 -14", "#fff8dd", ink);
        path(c, "M-2 -39L-11 -38L-10 -32L-2 -33Z", "#ef6b50");
      }
      oval(c, 0, 0, 8, 8, ink);
      oval(c, 0, 0, 5, 5, sun);
    });
  }
  if (kind === "depot") {
    cabin(c, "#dc5361", "#763c53");
    crate(c, 7, 25);
    crate(c, 30, 14);
    crate(c, 30, 0);
    crate(c, -33, 14);
  }
  if (kind === "pending") {
    path(c, "M-26 9V-51L32 -20V12M-26 -51L32 13M-26 9L32 -20", null, "#855b53", 5);
    path(c, "M-32 -48L-5 -67L39 -44L32 -22Z", "#ffd369", ink);
    path(c, "M-14 -46L19 -30M4 -55L29 -42", null, "#eb8644", 5);
    at(c, -23, 16 + Math.sin(t * 2.6) * 4, 1, () => {
      path(c, "M1 -15L1 -57", null, ink);
      crate(c, 0, 0);
    });
  }
}

const tile = "M-81 0L0 -43L81 0L0 43Z";

function lot(c: Ctx, index: number, site: number, kind: string, selected: boolean, time: number, color: number) {
  const b = BIOMES[index]!;
  const empty = kind === "empty";
  const t = time + site * 1.13;
  path(c, "M-81 0L0 43L81 0V5L0 48L-81 5Z", shade(b.accent, -0.2));
  const paint = selected ? "#ffe283" : b.plot;
  path(c, tile, wash(c, -43, 86, shade(paint, .24), paint), selected ? "#5c386d" : b.accent, selected ? 6 : 2.5);
  if (selected) path(c, tile, null, "#fff9c7", 3.5);
  if (empty) {
    for (const x of [-48, 48]) {
      oval(c, x, 2, 6, 2, b.accent + "46");
      oval(c, x - 4, -2, 3, 5, b.accent + "88", -.6);
      oval(c, x + 3, -3, 2.7, 6, b.accent + "88", .54);
    }
    oval(c, 0, 2, 19, 17, "#40294847");
    oval(c, 0, -2, 18, 17, selected ? ink : "#fffffff0");
    path(c, "M0 -10V6M-8 -2H8", null, selected ? sun : b.accent, 5);
  } else {
    building(c, index, kind, t, color);
  }
  if (selected) {
    at(c, 0, 35 + Math.sin(time * 4) * 2, 1, () => {
      path(c, "M-10 6L0 -5L10 6Z", sun, ink, 2.5);
    });
  }
}

export function drawPort(
  c: Ctx, index: number, sites: readonly string[], selected: number, time: number,
  color = PORTS[index]?.specialty,
): void {
  if (!BIOMES[index] || color === undefined) return;
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  sky(c, index, time);
  landscape(c, index, time);
  landing(c, index, time);
  // Row-major is also a valid paint order: every site's rear neighbors come first.
  for (let i = 0; i < 9; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    at(c, X + (col - row) * DX, Y + (row + col - 2) * DY, 1,
      () => lot(c, index, i, sites[i] ?? "empty", selected === i, time, color));
  }
  c.restore();
}
