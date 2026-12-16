import { drawGem, ellipse, star } from "./draw";
import type { ScreenPoint } from "./iso";

export type LandmarkKey = "claw" | "defense" | "balloons" | "friends" | "music" | "portal";
type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const ink = "#533052", cream = "#fff7ce", gold = "#ffcc58";
const paths = new Map<string, Path2D>();

// Only fixed silhouettes go in this cache. Animate the pieces with transforms.
function shape(c: Ctx, recipe: string, color: Paint, edge: Paint = "", weight = 1.6) {
  let piece = paths.get(recipe);
  if (!piece) {
    piece = new Path2D(recipe);
    paths.set(recipe, piece);
  }
  if (color) {
    c.fillStyle = color;
    c.fill(piece);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.stroke(piece);
  }
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: Paint, edge = "", tilt = 0) {
  ellipse(c, x, y, rx, ry, tilt);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.lineWidth = 1.3;
    c.strokeStyle = edge;
    c.stroke();
  }
}

function fade(c: Ctx, y: number, end: number, light: string, dark: string) {
  const color = c.createLinearGradient(0, y, 0, end);
  color.addColorStop(0, light);
  color.addColorStop(1, dark);
  return color;
}

function glint(c: Ctx, x: number, y: number, r: number, color = cream, points = 4) {
  star(c, x, y, r, points, points === 4 ? .34 : .53);
  c.fillStyle = color;
  c.fill();
}

function claw(c: Ctx, t: number) {
  // The cherry-red cabinet has a glass window and a little cat-ear prize.
  shape(c, "M-14 0V-30H14V0Z", "#fd6c85", ink);
  shape(c, "M-11-8V-28H11V-8Z", fade(c, -27, -8, "#6c4788", "#9fe6ff"), ink);
  shape(c, "M-10-17L-5-27H-1L-9-12Z", "#ffffff4f");
  c.save();
  c.translate(4 * Math.sin(t * 1.8), -23);
  c.rotate(.15 * Math.cos(t * 1.8));
  shape(c, "M0-6V0M-3 6L-6 3L-4 0H4L6 3L3 6", "", ink, 4);
  shape(c, "M0-6V0M-3 6L-6 3L-4 0H4L6 3L3 6", "", "#fff3ac", 2.1);
  c.restore();
  shape(c, "M-7-7L-8-15L-3-12H3L8-15L7-7Z", "#ffbd7b", ink, 1.2);
  oval(c, 0, -10, 2.5, 2.4, "#fff3bf");
  shape(c, "M-16-8H16V-1H-16Z", "#ff8da3", ink);
  shape(c, "M-9-4H-2", "", "#8a4051", 2.7);
  oval(c, 8, -6, 2.5, 2.4, gold, ink);
  shape(c, "M-17-28V-33Q0-41 17-33V-28Z", gold, ink);
  glint(c, 0, -33, 5, "#ed5087", 5);
  for (const side of [-1, 1]) {
    oval(c, 10 * side, -32, 1.8, 1.8, cream);
    oval(c, 13 * side, -18, 1, 2, cream);
  }
}

function rampart(c: Ctx, t: number) {
  shape(c, "M0-9V-21", "", "#216354", 3);
  shape(c, "M0-10Q-12-7-15-18Q-5-18 0-10Q5-20 15-17Q12-7 0-10Z", "#88d447", "#3e7545");
  c.save();
  c.translate(-2, -25 + Math.sin(t * 2.5));
  c.rotate(Math.sin(t * 2) * .16);
  for (let i = 0; i < 7; i++) {
    c.rotate(2 * Math.PI / 7);
    oval(c, 0, -8, 4.5, 5.6, "#ff82ad", "#af3660");
  }
  drawGem(c, 2, 0, 0, 6.8, t);
  c.restore();
  shape(c, "M-16-1L-17-14H-10V-9H-4V-14H4V-9H10V-14H17L16-1Z",
    fade(c, -14, -1, "#fff3d7", "#a692cb"), ink);
  shape(c, "M-15-6H15M-8-5V-2M5-5V-2", "", "#837091", 1.2);
  c.save();
  c.translate(11 + 2 * Math.sin(t * 3.1), -16 + Math.cos(t * 5));
  c.rotate(.48);
  shape(c, "M-6 3L6 3M-6-1H6", "", ink);
  oval(c, 0, 0, 4.3, 5.5, "#f34b38", ink);
  oval(c, 0, -3.7, 3.6, 2.6, "#442839");
  oval(c, -1.6, -4, .8, .8, cream);
  shape(c, "M-2 1L2 3", "", gold, 1.8);
  c.restore();
}

function balloonStall(c: Ctx, t: number) {
  c.save();
  c.translate(1.8 * Math.sin(t * 2.4), 1.1 * Math.cos(t * 2));
  for (const [x, y, color] of [[-10, -23, "#8fd7ff"], [10, -24, "#ffa2b4"], [0, -31, "#ffc44d"]] as const) {
    c.save();
    c.translate(x, y);
    c.rotate(x * .028 + .08 * Math.sin(t * 2 + x));
    shape(c, "M0 6Q2 13 0 24", "", "#81475d", 1.2);
    shape(c, "M-2 11L0 7L2 11Z", color, ink, 1);
    oval(c, 0, 0, 7.5, 9, color, ink);
    oval(c, -3, -4, 1.8, 3, "#fff6dc", "", .5);
    c.restore();
  }
  shape(c, "M-14-8H14L10 0H-10Z", "#ba7549", ink);
  shape(c, "M-15-11H15V-6H-15Z", "#ffe29b", ink);
  shape(c, "M-7-5L-6-1M6-5L5-1", "", "#f9bb69");
  c.restore();
}

function lodge(c: Ctx, t: number) {
  shape(c, "M-13 0V-17L0-24L13-17V0Z", "#ffdeaa", ink);
  shape(c, "M-4 0V-7A4 4 0 0 1 4-7V0Z", "#9f4d43", ink);
  for (const side of [-1, 1]) {
    oval(c, 9 * side, -7, 2.4, 3, cream, "#915133");
    oval(c, 5 * side, -31, 3.5, 9, "#fff4ed", ink, side * (.19 + Math.sin(t * 2) * .07));
    oval(c, 5 * side, -31, 1.6, 6.7, "#fd96ad", "", side * .19);
  }
  oval(c, 0, -24, 10.4, 7.8, "#fff8ea", ink);
  for (const side of [-1, 1]) {
    oval(c, 4 * side, -25, 1.3, 1.7, ink);
    oval(c, 6.8 * side, -23.5, 1.5, 1.1, "#ff9fbc");
  }
  oval(c, 0, -23, 1.3, 1, "#e5547d");
  // An open storybook forms the eaves.
  shape(c, "M-17-21Q-7-25 0-20Q7-25 17-21V-14Q7-17 0-12Q-7-17-17-14Z", cream, "#965544");
  shape(c, "M-18-14Q-7-17 0-12Q7-17 18-14M0-13V-18", "", "#b03d68", 2.3);
  shape(c, "M8-17H12V-9L10-11L8-9Z", "#ef5783");
}

function bandstand(c: Ctx, t: number) {
  shape(c, "M-12-4V-20M12-4V-20", "", "#633670", 4);
  shape(c, "M-12-4V-20M12-4V-20", "", gold, 2);
  oval(c, 0, -1, 16, 4.2, "#9554b7", ink);
  oval(c, 0, -4, 16, 4, "#fed480", ink);
  shape(c, "M-17-18Q-14-26 0-31Q14-26 17-18Q12-13 7-17Q0-12-7-17Q-12-13-17-18Z",
    fade(c, -31, -15, "#e3baff", "#9a58d9"), ink);
  shape(c, "M-7-18Q-5-25 0-30Q5-25 7-18", "", "#ffec94", 1.7);
  glint(c, 0, -30, 5.6, gold, 5);
  for (let i = 0; i < 3; i++) {
    c.save();
    const center = i === 1;
    c.translate((i - 1) * 13, (center ? -7 : -31) + Math.sin(t * 3 + i) * 2);
    c.rotate(.2 * Math.cos(t * 3 + i));
    shape(c, "M0 0V-9L5-7V-4L2-5V0Q2 3-2 3C-7 3-6-1 0 0Z",
      center ? "#ff8eb8" : cream, ink, 1.2);
    c.restore();
  }
}

function portal(c: Ctx, t: number) {
  oval(c, 0, 0, 15, 3.8, "#5146c3", "#8be5ff");
  oval(c, 0, -2, 12, 2.6, "#89fffa");
  c.translate(0, -18 + Math.sin(t * 2) * 1.25);
  const halo = c.createRadialGradient(0, 0, 4, 0, 0, 21);
  halo.addColorStop(0, "#1d2379");
  halo.addColorStop(.56, "#425fff");
  halo.addColorStop(.75, "#6be6ff");
  halo.addColorStop(1, "#7de7ff00");
  oval(c, 0, 0, 21, 21, halo);
  c.save();
  c.rotate(t * 1.3);
  c.lineWidth = 1.7;
  for (let i = 0; i < 3; i++) {
    c.rotate(Math.PI * 2 / 3);
    shape(c, "M0-16C17-16 21 7 3 11C14 4 13-9 0-16Z", "#d7ffff");
    glint(c, 0, -16, 3.2, "#fff");
  }
  c.restore();
  c.translate(0, Math.sin(t * 3));
  oval(c, 0, 0, 8.1, 8.1, fade(c, -8, 8, "#88faff", "#397ec7"), "#d2faff");
  shape(c, "M-7-2L-4-6L1-7L3-4L-1-1L0 4L-3 3L-4-1Z M3 1L7-2L7 2L4 6L2 4Z", "#a6eb7c");
  shape(c, "M-8-1C-17 12 14 1 8-4", "", gold, 1.8);
}

export function drawLandmark(c: Ctx, key: LandmarkKey, p: ScreenPoint, time: number): void {
  c.save();
  c.translate(p.x, p.y);
  c.scale(.61, .61);
  c.lineCap = c.lineJoin = "round";
  oval(c, 1, 1, 17, 4.8, "#3e244b48");
  switch (key) {
    case "claw": claw(c, time); break;
    case "defense": rampart(c, time); break;
    case "balloons": balloonStall(c, time); break;
    case "friends": lodge(c, time); break;
    case "music": bandstand(c, time); break;
    case "portal": portal(c, time); break;
  }
  c.restore();
}

function wings(c: Ctx, t: number, moving: boolean) {
  const beat = Math.sin(t * (moving ? 24 : 15));
  const membrane = fade(c, -19, 9, "#f6ffff", "#63def8");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * (.82 + .22 * beat), 1);
    c.rotate(.12 * beat);
    c.globalAlpha *= .89;
    shape(c, "M4 1C4-12 23-24 23-16Q24-1 8 1C27 0 19 17 11 11Q5 7 4 1Z", membrane, "#5264b5", 1.9);
    shape(c, "M5 2Q16-6 21-16M8 3L15 8M14-6L15-12", "", "#f4ffff", 1.5);
    oval(c, 20, -9, 1.2, 1.8, "#fff");
    c.restore();
  }
}

export function fairy(c: Ctx, t: number, moving: boolean) {
  c.save();
  c.rotate(moving ? .24 : .035 * Math.sin(t * 3));
  wings(c, t, moving);
  // A small kick on each downstroke, trailing the body in flight.
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 2.6, 7);
    c.rotate((moving ? .8 : .16) + side * .31 * Math.sin(t * 5));
    shape(c, "M0 0V6", "", "#874952", 4.8);
    shape(c, "M0 0V6", "", "#ffddbd", 3);
    oval(c, .55, 6.8, 2.6, 1.9, "#ff7aa4", "#863656");
    c.restore();
  }
  shape(c, "M-3-2Q-5 4-9 8Q-8 12-4 10Q0 14 4 10Q8 12 9 8Q5 4 3-2Z", fade(c, -3, 11, "#ffc6df", "#ff5798"), "#803566");
  shape(c, "M-3 4L-5 9M2 4L4 9M-4 3H4", "", "#fff094", 1.5);
  shape(c, "M-4 0L-9 3M4 0L10-2", "", "#a64b60", 4.8);
  shape(c, "M-4 0L-9 3M4 0L10-2", "", "#ffdbc3", 3.2);
  // Ponytail and two loose curls sit behind the pointed ears.
  c.save();
  c.translate(-7, -15);
  c.rotate(Math.sin(t * 4) * .22 + (moving ? .64 : 0));
  shape(c, "M0-3C-11-7-5 8-14 7Q-2 15 2 2Z", "#b072e2", "#653778");
  c.restore();
  oval(c, -1, -10, 11, 10.5, "#ab65de", "#6d3f96");
  shape(c, "M-5-8Q-10-6-13-12Q-9-12-5-10M7-10L13-12Q12-7 7-8", "#ffdbc1", "#a85b62", 1.1);
  oval(c, .8, -9.7, 8.9, 8.7, "#ffe0c0", "#924c64");
  shape(c, "M-9-7C-14-21 3-26 9-16L10-10Q6-11 4-16Q1-10-7-11L-8-6Z",
    fade(c, -21, -9, "#f2c0ff", "#a672ed"), "#77458f", 1.3);
  shape(c, "M-6-14Q-4-17 0-18", "", "#fee6ff", 1.5);
  for (const x of [-1.9, 5.3]) {
    if (Math.sin(t * 2.2) > .993) shape(c, x < 0 ? "M-3-8H0" : "M4-8H7", "", ink);
    else {
      oval(c, x, -8.5, 1.46, 2.1, "#3d2456");
      oval(c, x + .32, -9.3, .62, .7, "#fff");
    }
    oval(c, 1.5 * x, -6.1, 1.6, .86, "#f88e98");
  }
  shape(c, "M1-5Q2-3.4 3.5-5", "", "#9f4267", 1.2);
  shape(c, "M-5-19L-7-24L-2-22L0-27L3-22L7-24L5-19Z", gold, "#ae5b39", 1.2);
  oval(c, 0, -21, 1.6, 1.9, "#ff64a4");
  glint(c, -7, -14, 4.2, cream, 5);
  oval(c, -7, -14, 1.6, 1.6, "#ff9e4b");
  c.translate(10, -2);
  c.rotate(.1 * Math.sin(t * 5) + (moving ? .35 : 0));
  shape(c, "M-1 2L5-9", "", "#885b31", 3.8);
  shape(c, "M-1 2L5-9", "", gold, 2);
  glint(c, 5, -9, 6, "#b37233", 5);
  glint(c, 5, -9, 4.8, "#ffed69", 5);
  glint(c, 5, -9, 2.9 + Math.sin(t * 5), "#fff");
  c.restore();
}

// Ground positions come from the camera. The offset doesn't mirror when
// facing changes, so a quick turn won't jerk the player across the tile.
export function drawFlyingFairy(
  c: Ctx, p: ScreenPoint, time: number, facing: 1 | -1, moving: boolean, trail: readonly ScreenPoint[],
): void {
  c.save();
  c.lineCap = c.lineJoin = "round";
  const dx = 12, dy = -24;
  for (let i = 0; i < trail.length; i++) {
    const point = trail[i]!;
    const life = (i + 1) / trail.length;
    const phase = time * 5 + i * 2.4;
    const x = point.x + dx + Math.sin(phase) * 3;
    const y = point.y + dy + (1 - life) * 12 + Math.cos(phase) * 3;
    c.save();
    c.globalAlpha *= life * .86;
    glint(c, x, y, .8 + life * (2.1 + .85 * Math.sin(phase)), i % 2 ? "#e0feff" : "#ffec84");
    c.restore();
  }
  c.translate(p.x, p.y);
  oval(c, 0, 1, 6.5, 2.6, "#49205b3d");
  glint(c, 1, -1, 2.4 + Math.sin(time * 4) * .6);
  c.translate(dx, dy + Math.sin(time * 4) * (moving ? .95 : 1.7));
  const halo = c.createRadialGradient(0, -3, 2, 0, -3, 18);
  halo.addColorStop(0, "#fff8b7b0");
  halo.addColorStop(1, "#f7ffb700");
  oval(c, 0, -3, 18, 18, halo);
  c.scale(facing * .61, .61);
  fairy(c, time, moving);
  glint(c, -17, -18 + Math.sin(time * 2.6) * 3, 2.5 + Math.cos(time * 5), "#fff");
  glint(c, 18, 6 + Math.cos(time * 3) * 2, 2.4 + Math.sin(time * 5), "#fff7b0");
  c.restore();
}
