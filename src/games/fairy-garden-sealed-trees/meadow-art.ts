import { drawGem, drawSpyShades, ellipse, star } from "./draw";
import type { Building, Pos } from "./world";

type Ctx = CanvasRenderingContext2D;
const bark = "#6c3d48", moss = "#34664a", pink = "#ffb7c2", cream = "#fff2cc";
const paths = new Map<string, Path2D>();

// Reuse the fixed silhouettes. Animation changes the placement of their parts.
function shape(c: Ctx, d: string, color: string, edge = "", width = 1.2) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  if (color) {
    c.fillStyle = color;
    c.fill(path);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(path);
  }
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string, edge = "", tilt = 0) {
  ellipse(c, x, y, rx, ry, tilt);
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = 1;
    c.stroke();
  }
}

function fleck(c: Ctx, x: number, y: number, r: number) {
  oval(c, x, y, r, .92 * r, "#b26138", "#773b2a");
  oval(c, x - .26 * r, y - .42 * r, .46 * r, .22 * r, "#ffcf90", "", -.32);
}

function splash(c: Ctx, t: number, radius: number) {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < 8; i++) {
    const p = t * (1 + (i % 3) * .18);
    if (p >= 1) continue;
    const x = (i % 2 ? -1 : 1) * (4 + radius * (.5 + i * .08) * p);
    const y = -4 * p * (1 - p) * (5 + (i * 7) % 12);
    fleck(c, x, y, (1 + (i % 3) * .55) * Math.sin(Math.PI * p));
  }
}

// The hooves tuck in during the turn. The head follows a fraction later,
// and the puddle stays on the ground when the piglet bounces back up.
export function drawMudRoll(c: Ctx, p: Pos, progress: number, shades = false): void {
  const t = Math.max(0, Math.min(1, progress));
  const roll = Math.max(0, Math.min(1, (t - .12) / .69));
  const twist = Math.PI * 2 * roll * roll * (3 - 2 * roll);
  const spring = Math.sin(Math.PI * roll);
  const jump = Math.sin(Math.PI * Math.max(0, (t - .81) / .19));
  c.save();
  c.translate(p.x, p.y);
  c.lineCap = c.lineJoin = "round";
  oval(c, 0, 0, 12, 3.9, "#945139", "#773a29");
  oval(c, 0, -.35, 10, 2.7, "#ca7842");
  oval(c, -7, -.8, 2, .6, "#ffca8c");
  splash(c, t / .48, 16);

  c.save();
  c.translate(-2.6 * Math.sin(twist), -6.8 - spring - 2.4 * jump);
  c.rotate(twist - .33 * Math.sin(t * 4 * Math.PI));
  const squash = .13 * Math.sin(4 * Math.PI * t);
  c.scale(1 + squash, 1 - squash);
  shape(c, "M-5 2C-12 1-9-4-7-2Q-6 0-8 0", "", "#df6384", 1.6);
  oval(c, -1, 2.4, 6.2, 5.1, pink, "#a94763");
  oval(c, .3, 3, 3.8, 3.2, "#ffe2d5");
  for (const side of [-1, 1]) {
    oval(c, side * (3.5 - spring), 6.6 - spring, 1.9, 1.4, "#e47d95", bark, side * -.25);
    oval(c, side * 5, 2.7 - spring, 1.6, 2, pink, "#ad576d", side * .52);
  }
  c.translate(1.3, -3.25 + spring);
  c.rotate(-.28 * Math.sin(twist));
  oval(c, 0, 0, 6.95, 5.9, pink, "#a94763");
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(4.2, -4.1);
    c.rotate(.33 * Math.cos(2 * twist));
    shape(c, "M-2 0Q3-4 4 2Q5 6 0 2Z", "#f68da3", "#ad526d", .9);
    c.restore();
    const x = side * 3;
    if (spring > .1) {
      c.beginPath();
      c.arc(x, .4, 1, Math.PI + .3, Math.PI * 2 - .3);
      c.lineWidth = 1.2;
      c.strokeStyle = "#4f2940";
      c.stroke();
    } else {
      oval(c, x, -.55, .9, 1.25, "#442440");
      oval(c, x - .2, -.94, .32, .34, "#fff");
    }
    oval(c, side * 4.4, 1.35, 1.3, .7, "#ff799a");
  }
  oval(c, .15, 1.9, 3, 2.1, "#f7899c", "#b45670");
  oval(c, -.7, 1.9, .46, .75, "#9a4159");
  oval(c, 1, 1.9, .46, .75, "#9a4159");
  if (shades) drawSpyShades(c, 0, -.55, 6.5, 3);
  oval(c, -1.6, -3.9, 1.3, .65, "#fff7e5", "", -.4);
  oval(c, 3, -3.7, 1.6, 1.1, "#af704b");
  oval(c, 1.2, -2.7, .65, .55, "#af704b");
  c.restore();
  oval(c, 4, 1.25, 4.5, 1.45, "#b76938");
  oval(c, 5, 1, 2, .45, "#ffca8c");
  splash(c, (t - .55) / .45, 18);
  c.restore();
}

export function drawMudBasket(c: Ctx, p: Pos, time: number): void {
  c.save();
  c.translate(p.x, p.y - 25 + Math.sin(time * 9));
  c.lineJoin = c.lineCap = "round";
  shape(c, "M-8 -4L-6 5Q0 7 6 5L8 -4Z", "#e99946", bark);
  shape(c, "M-6 1Q0 3 6 1M-3 -2L-2 5M3 -2L2 5", "", "#ae592c");
  oval(c, 0, -4, 8, 2.7, "#ffdd7d", bark);
  oval(c, 0, -4.5, 6.3, 2, "#97402b");
  fleck(c, 1, -6, 3.6);
  fleck(c, -3, -5.5, 2.4);
  c.restore();
}

// The upper crags rise behind the door. The rock fringe itself occupies
// playable map cells, so the silhouette and the ground both grow.
export function drawSummit(c: Ctx, p: Pos, depth: number): void {
  if (depth < 2) return;
  const growth = Math.min(Math.log2(depth), 5);
  c.save();
  c.translate(p.x, p.y - 3);
  c.scale(1 + .11 * growth, 1 + .17 * growth);
  c.lineJoin = "round";
  shape(c, "M-27 0L-22-17L-17-21L-14-29L-9-28L-2-40L2-41L12-25L16-31L24-18L28 0Z", "#8d85b8", "#453968", 1.4);
  shape(c, "M-24-5L-14-29L-13-13L-1-40L1-7Z", "#c8c4e8");
  shape(c, "M1-40L8-22L12-25L20-9L7-9Z", "#645892");
  shape(c, "M-10-26L-2-40L2-41L11-26L5-29L2-25L-1-31L-5-29Z", "#fffaff");
  shape(c, "M12-25L16-31L21-22L17-24L15-21Z", "#d1f7ff");
  oval(c, -6, -26, 1.1, 1.5, "#fff");
  c.restore();
}

export function drawMudArc(c: Ctx, from: Pos, to: Pos, progress: number): void {
  const t = Math.min(1, Math.max(0, progress));
  c.save();
  const dx = to.x - from.x, dy = to.y - from.y;
  const lift = Math.min(68, 12 + Math.hypot(dx, dy) * .28);
  if (t < .82) {
    for (let i = 3; i >= 0; i--) {
      const f = t / .82 - .036 * i;
      if (f < 0) continue;
      fleck(c, from.x + dx * f, from.y + dy * f - (7 + lift * 4 * f) * (1 - f), 4.5 - i * 1.22);
    }
  } else {
    const landing = (t - .82) / .18;
    c.translate(to.x, to.y);
    c.globalAlpha *= Math.min(1, 2.5 * (1 - landing));
    oval(c, 0, 0, 4 + 9 * landing, 3 + 2 * landing, "#b76938", "#7e432a");
    oval(c, -2, -.7, 2.5, .65, "#fbc78a");
    splash(c, landing, 15);
  }
  c.restore();
}

function door(c: Ctx) {
  shape(c, "M-5 0V-8A5 5 0 0 1 5-8V0Z", "#994e40", bark, 1.7);
  shape(c, "M-2-10V-1M1-11V-1", "", "#c2744d", 1);
  oval(c, 2.5, -5, 1.2, 1.2, "#ffdc6f");
  oval(c, 0, .3, 6, 1.3, "#f3c683", bark);
}

function carrot(c: Ctx, time: number) {
  c.save();
  c.translate(2, -17);
  c.rotate(.41 + Math.sin(time * 2) * .06);
  shape(c, "M-2-9Q-11-16-6-17L-2-14Q-3-22 1-20Q4-20 2-14Q9-20 7-14L2-9Z", "#88d643", moss);
  shape(c, "M-6-7Q-6-14 3-12Q10-9 0 4Q-2 6-6-7Z", "#ff9335", "#a44b31");
  shape(c, "M-5-7L-1-6M3-4H1M-2-1H0", "", "#bf5326");
  oval(c, -2.3, -9, 2, 1, "#ffe1a4", "", -.3);
  c.restore();
}

function fountain(c: Ctx, time: number) {
  for (let i = 0; i < 3; i++) {
    const p = (time * .48 + i / 3) % 1;
    oval(c, 0, 0, 15 + 9 * p, 7 + 6 * p, "#77edff33", `rgba(230,255,255,${1 - p})`);
  }
  oval(c, 0, -2, 16.5, 7, "#62dfdb", "#54559e");
  oval(c, 0, -3, 13, 5, "#5675d8", "#c9ffff");
  for (const side of [-1, 1]) {
    oval(c, side * 9, -10, 4, 10, "#ffbee5", "#ab568f", side * .93);
    oval(c, side * 5, -12, 3.8, 10, "#ffe9ef", "#d080ae", side * .34);
    oval(c, side * 8.5, -4, 8, 3, "#69dfa4", moss, -side * .25);
  }
  for (let i = 0; i < 7; i++) {
    const angle = time * .67 + i * Math.PI * 2 / 7;
    drawGem(c, i, 19 * Math.cos(angle), 9 * Math.sin(angle), 2.3, time);
  }
  drawGem(c, 6, 0, -20 + Math.sin(time * 2) * 1.8, 8.3, time);
  star(c, 8, -27, 3 + 1.2 * Math.sin(time * 3), 4, .34);
  c.fillStyle = "#fff";
  c.fill();
}

// Each destination keeps a different silhouette even when labels are hidden.
export function drawCottage(c: Ctx, building: Building, p: Pos, time: number): void {
  c.save();
  c.translate(p.x, p.y);
  c.lineCap = c.lineJoin = "round";
  oval(c, 1, 1, 16, 5.2, "#49305f43");
  switch (building) {
    case "pit":
      fountain(c, time);
      break;
    case "mine":
      shape(c, "M-16 0L-17-12L-10-22L6-25L15-18L18-5L15 0Z", "#8d7ba5", "#584467");
      shape(c, "M-10 0V-8C-10-21 10-21 10-8V0Z", "#39233e", "#dbc7b7", 2.6);
      shape(c, "M-17-13Q-13-28 1-26Q18-26 16-14L9-16L5-22L-5-19L-10-15Z", "#8aba57", moss);
      shape(c, "M-4-21L-6-29L-2-35L4-30L3-22Z", "#83f4ff", "#4b68a6");
      shape(c, "M-2-34L1-29L0-23L-4-29Z", cream);
      drawGem(c, 5, 9, -3, 4, time);
      drawGem(c, 4, 14, -2, 3, time);
      break;
    case "workshop":
      shape(c, "M-15 0L-11-20H12L15 0Z", "#d99152", bark, 1.6);
      shape(c, "M-18-17L-11-28L0-31L11-27L18-17Q12-13 6-16Q0-12-6-16Q-14-13-18-17Z", "#48a962", moss);
      shape(c, "M-13-24Q-3-38 11-33L6-30L15-24L3-21L-2-25L-6-21Z", "#9ed95d", moss);
      oval(c, 0, -20, 3.7, 3.7, "#ffe695", moss);
      for (const side of [-1, 1]) oval(c, 9.5 * side, -8, 2, 3, "#fff398", bark);
      door(c);
      break;
    case "garage":
      shape(c, "M-15-2Q-17-22 0-21Q16-22 15-2Q5 3-15-2Z", "#ffddac", bark);
      shape(c, "M-18-13Q-13-25-2-25Q16-24 18-12L10-15L7-12L2-16Q-7-14-9-11L-12-15Z", "#89ce48", moss);
      carrot(c, time);
      door(c);
      for (const side of [-1, 1]) oval(c, 10 * side, -4, 3, 3.8, "#ff882c", "#af5b35", side * .5);
      break;
    case "shed":
      shape(c, "M-12-2Q-8-9-11-17H11Q8-8 12-2Q2 4-12-2Z", cream, bark);
      shape(c, "M-18-17C-15-38 14-39 18-17C20-9-20-9-18-17Z", "#f74f66", "#91334d", 1.5);
      oval(c, -7, -25, 4.6, 3, cream, "", -.61);
      oval(c, 9, -21, 3.6, 4, cream);
      oval(c, -1, -16, 2.5, 2.5, cream);
      door(c);
      oval(c, 11, -2, 4.5, 2, "#b46131", bark);
      oval(c, 10, -3, 2, .6, "#ffca92");
      break;
    case "shop":
      shape(c, "M-13 0V-19H13V0Z", "#ab6547", bark);
      shape(c, "M-11-15H11V-7H-11Z", "#5a3749");
      shape(c, "M-17-17L-11-28H11L17-17Q13-11 9-15Q4-10 0-14Q-4-10-9-15Q-14-11-17-17Z", "#f179b0", bark, 1.5);
      shape(c, "M-8-27L-11-16L-5-14L-3-27Z M8-27L11-16L5-14L3-27Z", cream);
      drawGem(c, 0, -5, -8, 3.5, time);
      drawGem(c, 3, 4, -9, 4.4, time);
      shape(c, "M-15-6H15V-3H-15Z", "#ffce6b", bark);
      star(c, 0, -27, 5.4, 5, .58);
      c.fillStyle = "#ffdd50";
      c.fill();
      break;
  }
  c.restore();
}
